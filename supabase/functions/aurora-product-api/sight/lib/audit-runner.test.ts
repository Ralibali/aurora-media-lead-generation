import assert from "node:assert/strict";
import { executeAuditRun } from "./audit-runner.server.ts";
import { generateFindings } from "./audit.functions.ts";
import { createOpenRouterAdapter } from "./providers/openrouter.server.ts";

const orgId = "00000000-0000-4000-8000-000000000001";
const brandId = "00000000-0000-4000-8000-000000000002";
const runId = "00000000-0000-4000-8000-000000000003";
const promptSetId = "00000000-0000-4000-8000-000000000004";
const providerConfigId = "00000000-0000-4000-8000-000000000005";
const request = { prompt: "Vilket företag?", modelId: "fixture/model", language: "sv", country: "SE", nativeSearch: false };
const input = { brandId, promptSetId, providerConfigId, searchMode: "offline" as const };
const validResponse = {
  choices: [{ message: { content: "Aurora Test utför tjänsten.", annotations: [{ url_citation: { url: "https://example.test/" } }] } }],
  usage: { prompt_tokens: 100, completion_tokens: 20 },
  model: "fixture/model",
};

type Row = Record<string, unknown>;
type Call = { table: string; operation: string; filters: Record<string, unknown>; value: Row | Row[] };
type Reply = { data: unknown; error: { message: string } | null };

// Reproduce Supabase's returned errors and zero-row updates. The production
// runner, provider adapter, classifier and findings operation remain unmocked.
function fixture(promptCount = 1, fail?: (call: Call) => "error" | "empty" | undefined) {
  const tables: Record<string, Row[]> = {
    brands: [{ id: brandId, org_id: orgId, name: "Aurora Test", domain: "example.test", aliases: [], language: "sv", country: "SE" }],
    provider_configs: [{ id: providerConfigId, org_id: orgId, enabled: true, provider: "openrouter", model_id: request.modelId, model_label: "Fixture", est_cost_per_1k_in: 1, est_cost_per_1k_out: 2 }],
    prompts: Array.from({ length: promptCount }, (_, index) => ({ id: `prompt-${index}`, prompt_set_id: promptSetId, org_id: orgId, enabled: true, text: `Fråga ${index}`, intent: "discovery" })),
    competitors: [], audit_runs: [], audit_results: [], citations: [], audit_log: [], findings: [], actions: [],
  };
  const calls: Call[] = [];
  const client = {
    from(table: string) {
      let operation = "select";
      let value: Row | Row[] = {};
      let single = false;
      const filters: Record<string, unknown> = {};
      let promise: Promise<Reply> | undefined;
      const execute = (): Promise<Reply> => promise ??= Promise.resolve().then(() => {
        const call = { table, operation, value, filters };
        calls.push(call);
        const failure = fail?.(call);
        if (failure) return { data: null, error: failure === "error" ? { message: "fixture database failure" } : null };
        let rows = tables[table].filter(row => Object.entries(filters).every(([key, match]) => row[key] === match));
        if (operation === "insert") {
          rows = (Array.isArray(value) ? value : [value]).map((row, index) => ({ id: table === "audit_runs" ? runId : `${table}-${tables[table].length + index}`, ...row }));
          tables[table].push(...rows);
        } else if (operation === "update") {
          rows.forEach(row => Object.assign(row, value));
        }
        return { data: single ? rows[0] ?? null : rows, error: null };
      });
      const query = {
        select(_columns: string) { return query; },
        eq(key: string, match: unknown) { filters[key] = match; return query; },
        order(_key: string, _options: unknown) { return query; },
        insert(rows: Row | Row[]) { operation = "insert"; value = rows; return query; },
        update(row: Row) { operation = "update"; value = row; return query; },
        single() { single = true; return execute(); },
        then(resolve: (reply: Reply) => unknown, reject: (error: unknown) => unknown) { return execute().then(resolve, reject); },
      };
      return query;
    },
  };
  return { tables, calls, supabase: client as unknown as Parameters<typeof executeAuditRun>[0]["supabase"] };
}

async function providerFixture<T>(responses: unknown[], runFixture: () => Promise<T>): Promise<T> {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  // This fixture owns only this dummy local environment value. No production
  // environment values or credentials are loaded by the test.
  Deno.env.set("AURORA_SIGHT_OPENROUTER_API_KEY", "fixture-provider-key");
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), "https://openrouter.ai/api/v1/chat/completions");
    assert.equal(init?.method, "POST");
    assert.ok(calls < responses.length, "Unexpected additional provider request");
    return Response.json(responses[calls++]);
  };
  try {
    const result = await runFixture();
    assert.equal(calls, responses.length);
    return result;
  } finally {
    globalThis.fetch = originalFetch;
    Deno.env.delete("AURORA_SIGHT_OPENROUTER_API_KEY");
  }
}

for (const [label, body] of Object.entries({
  missing: {},
  no_choices: { choices: [] },
  null: { choices: [{ message: { content: null } }] },
  empty: { choices: [{ message: { content: "" } }] },
  whitespace: { choices: [{ message: { content: " \n\t " } }] },
  nontext: { choices: [{ message: { content: [{ type: "text", text: "Unexpected shape" }] } }] },
})) {
  Deno.test(`OpenRouter rejects ${label} content as failed evidence`, async () => {
    await providerFixture([body], async () => {
      const answer = await createOpenRouterAdapter("fixture-provider-key").ask(request);
      assert.match(answer.error ?? "", /inget textsvar/);
    });
  });
}

Deno.test("A valid provider answer retains text, sources and token usage", async () => {
  await providerFixture([validResponse], async () => {
    const answer = await createOpenRouterAdapter("fixture-provider-key").ask(request);
    assert.equal(answer.error, null);
    assert.equal(answer.answer, validResponse.choices[0].message.content);
    assert.deepEqual(answer.citationUrls, ["https://example.test/"]);
    assert.equal(answer.tokensIn, 100);
    assert.equal(answer.tokensOut, 20);
  });
});

Deno.test("A valid run stores its evidence and completion before returning success", async () => {
  const db = fixture();
  await providerFixture([validResponse], async () => {
    const result = await executeAuditRun({ supabase: db.supabase, userId: "fixture-user", data: input });
    assert.equal(result.completed, 1);
    assert.equal(result.failed, 0);
    assert.equal(result.metrics.visibility_rate, 1);
  });
  assert.equal(db.tables.audit_runs[0].status, "completed");
  assert.equal(db.tables.audit_results.length, 1);
  assert.equal(db.tables.citations.length, 1);
  assert.equal(db.tables.audit_log.length, 1);
  for (const table of ["brands", "provider_configs", "prompts", "competitors"]) {
    const call = db.calls.find(call => call.table === table);
    assert.ok(call);
    if (table !== "brands") assert.equal(call.filters.org_id, orgId);
  }
});

Deno.test("Empty answers fail the run without adding an ABSENT measurement", async () => {
  const db = fixture();
  await providerFixture([{}], async () => {
    const result = await executeAuditRun({ supabase: db.supabase, userId: "fixture-user", data: input });
    assert.equal(result.completed, 0);
    assert.equal(result.failed, 1);
    assert.equal(result.metrics.total, 0);
    assert.equal(result.metrics.counts.ABSENT, 0);
  });
  assert.equal(db.tables.audit_runs[0].status, "failed");
  assert.equal(db.tables.audit_results[0].raw_answer, null);
  assert.match(String(db.tables.audit_results[0].error), /inget textsvar/);
});

Deno.test("Partial runs calculate visibility only from valid saved answers", async () => {
  const db = fixture(2);
  await providerFixture([validResponse, {}], async () => {
    const result = await executeAuditRun({ supabase: db.supabase, userId: "fixture-user", data: input });
    assert.equal(result.completed, 1);
    assert.equal(result.failed, 1);
    assert.equal(result.metrics.total, 1);
    assert.equal(result.metrics.visibility_rate, 1);
  });
  assert.equal(db.tables.audit_runs[0].status, "partial");
});

for (const [label, failure, response] of [
  ["valid result", (call: Call) => call.table === "audit_results", validResponse],
  ["failed result", (call: Call) => call.table === "audit_results", {}],
  ["citation", (call: Call) => call.table === "citations", validResponse],
  ["completion", (call: Call) => call.table === "audit_runs" && call.operation === "update" && "metrics" in call.value, validResponse],
  ["audit log", (call: Call) => call.table === "audit_log", validResponse],
] as const) {
  Deno.test(`A ${label} database error cannot return a completed run`, async () => {
    const db = fixture(1, call => failure(call) ? "error" : undefined);
    await providerFixture([response], async () => {
      await assert.rejects(() => executeAuditRun({ supabase: db.supabase, userId: "fixture-user", data: input }), /kunde inte sparas/);
    });
    assert.equal(db.tables.audit_runs[0].status, "failed");
    assert.match(String(db.tables.audit_runs[0].error), /kunde inte sparas/);
  });
}

Deno.test("A zero-row completion update cannot return success", async () => {
  const db = fixture(1, call => call.table === "audit_runs" && call.operation === "update" && "metrics" in call.value ? "empty" : undefined);
  await providerFixture([validResponse], async () => {
    await assert.rejects(() => executeAuditRun({ supabase: db.supabase, userId: "fixture-user", data: input }), /Körningens resultat/);
  });
  assert.equal(db.tables.audit_runs[0].status, "failed");
});

Deno.test("An unreadable competitor list stops before any provider request", async () => {
  const db = fixture(1, call => call.table === "competitors" ? "error" : undefined);
  await providerFixture([], async () => {
    await assert.rejects(() => executeAuditRun({ supabase: db.supabase, userId: "fixture-user", data: input }), /Konkurrenterna/);
  });
  assert.equal(db.tables.audit_runs.length, 0);
});

function findingFixture(status = "partial") {
  const db = fixture();
  db.tables.audit_runs.push({ id: runId, org_id: orgId, brand_id: brandId, mode: "live", model_label: "Fixture", status });
  db.tables.audit_results.push(
    { id: "valid-absent", org_id: orgId, run_id: runId, classification: "ABSENT", raw_answer: "Ett annat företag utför tjänsten.", prompt_text: "En giltig fråga", error: null },
    { id: "provider-failed", org_id: orgId, run_id: runId, classification: "ABSENT", raw_answer: null, prompt_text: "En misslyckad fråga", error: "Provider failed" },
    { id: "empty-legacy", org_id: orgId, run_id: runId, classification: "ABSENT", raw_answer: " \n ", prompt_text: "Tomt gammalt svar", error: null },
    { id: "other-org", org_id: "different-org", run_id: runId, classification: "ABSENT", raw_answer: "En annan organisation", prompt_text: "Annan kund", error: null },
  );
  return db;
}

Deno.test("Findings use only real successful answers from the same organization", async () => {
  const db = findingFixture();
  const result = await generateFindings({ data: { runId }, context: { supabase: db.supabase, userId: "fixture-user" } });
  assert.deepEqual(result, { findings: 1 });
  assert.match(String(db.tables.findings[0].title), /1 av 1/);
  assert.deepEqual(db.tables.findings[0].evidence_result_ids, ["valid-absent"]);
  assert.equal(db.tables.actions.length, 3);
});

for (const status of ["running", "failed"]) {
  Deno.test(`Findings reject ${status} runs before creating claims`, async () => {
    const db = findingFixture(status);
    await assert.rejects(() => generateFindings({ data: { runId }, context: { supabase: db.supabase, userId: "fixture-user" } }), /saknar färdiga/);
    assert.equal(db.tables.findings.length, 0);
    assert.equal(db.tables.actions.length, 0);
  });
}

Deno.test("Findings reject a legacy run with only invalid answers", async () => {
  const db = findingFixture("completed");
  db.tables.audit_results = db.tables.audit_results.filter(row => row.id !== "valid-absent");
  await assert.rejects(() => generateFindings({ data: { runId }, context: { supabase: db.supabase, userId: "fixture-user" } }), /saknar giltiga/);
  assert.equal(db.tables.findings.length, 0);
});
