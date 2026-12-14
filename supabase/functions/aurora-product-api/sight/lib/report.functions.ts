import { createServerFn } from "../../runtime.ts";
import { z } from "npm:zod@3.25.76";
import { computeMetrics } from "./geo.ts";

const textOrNull = z.string().nullable();
const Report = z.object({
  found: z.literal(true),
  evidence_version: z.literal(2),
  evidence: z.object({
    valid_results: z.number().int().positive(),
    excluded_results: z.number().int().nonnegative(),
    total_prompts: z.number().int().nonnegative(),
    complete: z.boolean(),
  }),
  report: z.object({ id: z.string().uuid(), title: z.string(), summary: textOrNull, created_at: z.string() }),
  brand: z.object({ name: z.string(), domain: textOrNull, country: z.string(), language: z.string(), description: textOrNull, is_demo: z.boolean() }),
  run: z.object({
    id: z.string().uuid(), label: textOrNull, model_label: z.string(), provider: z.string(),
    search_mode: z.enum(["offline", "native_search"]), mode: z.enum(["demo", "live"]),
    status: z.enum(["completed", "partial"]), started_at: z.string(), completed_at: textOrNull,
    total_prompts: z.number().int().nonnegative(),
  }),
  results: z.array(z.object({
    id: z.string().uuid(), prompt_text: z.string(), intent: z.string(),
    classification: z.enum(["RECOMMENDED", "CITED", "MENTIONED", "ABSENT"]),
    classification_reason: textOrNull,
    competitor_mentions: z.array(z.object({ name: z.string(), count: z.number().int().nonnegative() })).nullable(),
  })).nonempty(),
  actions: z.array(z.object({ id: z.string().uuid(), title: z.string(), category: z.string(), rationale: textOrNull, priority: z.number().int(), status: z.string() })),
  citations: z.array(z.object({ id: z.string().uuid(), url: z.string(), domain: textOrNull, is_brand_domain: z.boolean(), result_id: z.string().uuid() })),
});

/** Only the original Sight database resolves tokens and validates private evidence. */
export const getSharedReport = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ token: z.string().min(8).max(120) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: payload, error } = await context.supabase.rpc("aurora_shared_report", { _token: data.token });
    if (error) throw new Error("Den delade rapporten kunde inte läsas.");
    if (payload?.found === false) return { found: false };
    // Fail closed until the original database has the versioned evidence filter.
    // Zod also strips unknown/private fields and all stored historical metrics.
    const parsed = Report.safeParse(payload);
    if (!parsed.success) throw new Error("Rapporten saknar verifierat analysunderlag.");
    const report = parsed.data;
    const ids = new Set(report.results.map((row) => row.id));
    if (ids.size !== report.results.length || report.evidence.valid_results !== ids.size ||
      report.evidence.total_prompts !== report.run.total_prompts ||
      report.evidence.total_prompts < ids.size + report.evidence.excluded_results ||
      report.citations.some((citation) => !ids.has(citation.result_id))) {
      throw new Error("Rapportens analysunderlag stämmer inte.");
    }
    const complete = report.evidence.complete && report.run.status === "completed" &&
      report.evidence.excluded_results === 0 && report.run.total_prompts === ids.size;
    return {
      ...report,
      evidence: { ...report.evidence, complete },
      report: { ...report.report, summary: complete ? report.report.summary : null },
      actions: complete ? report.actions : [],
      run: { ...report.run, metrics: computeMetrics(report.results) },
    };
  });
