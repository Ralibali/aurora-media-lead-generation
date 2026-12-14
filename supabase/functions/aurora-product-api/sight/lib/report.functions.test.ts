import assert from "node:assert/strict";
import { getSharedReport } from "./report.functions.ts";
import { computeMetrics, type RunMetrics } from "./geo.ts";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
function fixture() {
  return {
    found: true, evidence_version: 2,
    evidence: { valid_results: 4, excluded_results: 0, total_prompts: 4, complete: true },
    report: { id: id(1), title: "Fixture report", summary: "Complete summary", created_at: "2026-12-14T12:00:00Z" },
    brand: { name: "Fixture", domain: "example.invalid", country: "SE", language: "sv", description: null, is_demo: true },
    run: { id: id(2), label: null, model_label: "Fixture", provider: "fixture", search_mode: "offline", mode: "demo", status: "completed", started_at: "2026-12-14T12:00:00Z", completed_at: null, total_prompts: 4, metrics: { total: 999, visibility_rate: 0, PRIVATE_OLD_METRIC: 1 } },
    results: ["RECOMMENDED", "CITED", "MENTIONED", "ABSENT"].map((classification, index) => ({ id: id(10 + index), prompt_text: `Prompt ${index}`, intent: "discovery", classification, classification_reason: null, competitor_mentions: [{ name: "Other brand", count: 1 }] })),
    actions: [{ id: id(20), title: "Valid action", category: "content_gap", rationale: "Valid evidence", priority: 1, status: "open" }],
    citations: [{ id: id(30), url: "https://example.invalid/", domain: "example.invalid", is_brand_domain: true, result_id: id(11) }],
  };
}
async function invoke(payload: unknown, error: unknown = null, token = "fixture-report-token") {
  let calls = 0;
  const supabase = { rpc(name: string, args: unknown) {
    calls++;
    assert.equal(name, "aurora_shared_report");
    assert.deepEqual(args, { _token: token });
    return Promise.resolve({ data: payload, error });
  } } as unknown as Parameters<typeof getSharedReport>[0]["context"]["supabase"];
  const result = await getSharedReport({ data: { token }, context: { supabase, userId: "" } });
  assert.equal(calls, 1);
  return result as ReturnType<typeof fixture> & { run: { metrics: RunMetrics } };
}

Deno.test("Shared report replaces every historical metric with the existing evidence formula", async () => {
  const input = fixture();
  const report = await invoke(input);
  assert.equal(getSharedReport.requiresAuth, false);
  assert.deepEqual(report.run.metrics, computeMetrics(report.results as Parameters<typeof computeMetrics>[0]));
  assert.equal(report.run.metrics.total, 4);
  assert.equal(report.run.metrics.visibility_rate, 0.75);
  assert.equal(report.run.metrics.citation_rate, 0.25);
  assert.equal(report.run.metrics.recommendation_rate, 0.25);
  assert.equal(report.run.metrics.counts.ABSENT, 1, "A real absence remains measured");
  assert.equal(report.run.mode, "demo", "Demo labelling survives");
  assert.equal(report.actions.length, 1);
  assert.ok(!JSON.stringify(report).includes("PRIVATE_OLD_METRIC"));
});

Deno.test("Shared report fails closed before the original database migration", async () => {
  const { evidence_version: _version, ...legacy } = fixture();
  await assert.rejects(() => invoke(legacy), /saknar verifierat/);
});

for (const status of ["pending", "running", "failed"]) {
  Deno.test(`Shared report rejects ${status} RPC responses`, async () => {
    const input = fixture(); input.run.status = status;
    await assert.rejects(() => invoke(input), /saknar verifierat/);
  });
}

Deno.test("Partial evidence cannot retain old actions or prose even if the RPC marks it complete", async () => {
  const input = fixture();
  input.run.status = "partial";
  input.evidence.excluded_results = 2;
  input.evidence.total_prompts = 6;
  input.run.total_prompts = 6;
  input.report.summary = "PRIVATE_OLD_TOTALS";
  input.actions[0].rationale = "PRIVATE_OLD_TOTALS";
  const report = await invoke(input);
  assert.equal(report.evidence.complete, false);
  assert.equal(report.report.summary, null);
  assert.deepEqual(report.actions, []);
  assert.equal(report.run.metrics.total, 4);
  assert.ok(!JSON.stringify(report).includes("PRIVATE_OLD_TOTALS"));
});

Deno.test("Missing answers make the summary incomplete without treating them as absence", async () => {
  const input = fixture(); input.evidence.total_prompts = 5; input.run.total_prompts = 5;
  const report = await invoke(input);
  assert.equal(report.evidence.complete, false);
  assert.equal(report.report.summary, null);
  assert.deepEqual(report.actions, []);
  assert.equal(report.run.metrics.counts.ABSENT, 1);
});

for (const [name, change] of Object.entries({
  empty: (x: ReturnType<typeof fixture>) => { x.results = []; x.evidence.valid_results = 0; },
  duplicate: (x: ReturnType<typeof fixture>) => { x.results[1] = x.results[0]; },
  wrong_count: (x: ReturnType<typeof fixture>) => { x.evidence.valid_results = 9; },
  bad_coverage: (x: ReturnType<typeof fixture>) => { x.evidence.excluded_results = 3; },
  surplus_answer: (x: ReturnType<typeof fixture>) => { x.run.total_prompts = 3; x.evidence.total_prompts = 3; },
  altered_planned_total: (x: ReturnType<typeof fixture>) => { x.evidence.total_prompts = 5; },
  unrelated_citation: (x: ReturnType<typeof fixture>) => { x.citations[0].result_id = id(999); },
  unknown_class: (x: ReturnType<typeof fixture>) => { x.results[0].classification = "FAILED"; },
})) {
  Deno.test(`Shared report rejects ${name} evidence contract`, async () => {
    const input = fixture(); change(input);
    await assert.rejects(() => invoke(input), /underlag/);
  });
}

Deno.test("Shared report response strips all private/unexpected fields", async () => {
  const input = fixture();
  const report = await invoke({ ...input, secret: "PRIVATE_SECRET", report: { ...input.report, share_token: "PRIVATE_TOKEN" }, results: input.results.map(row => ({ ...row, raw_answer: "PRIVATE_RAW", error: "PRIVATE_ERROR", org_id: "PRIVATE_ORG" })) });
  assert.ok(!JSON.stringify(report).includes("PRIVATE_"));
});

Deno.test("Missing reports and database errors never become an empty success report", async () => {
  assert.deepEqual(await invoke({ found: false, secret: "PRIVATE" }), { found: false });
  await assert.rejects(() => invoke(null), /saknar verifierat/);
  await assert.rejects(() => invoke(fixture(), { message: "PRIVATE_DATABASE_ERROR" }), /Den delade rapporten kunde inte läsas/);
});
