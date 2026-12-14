# Sight public report evidence correction

Company: Aurora Media AB. Objective: prevent a failed AI request from becoming a public claim that a brand was absent.

Authority: the owner asked to fix the portfolio findings; root assigned this active report defect for implementation and review. This branch prepares the existing API/frontend correction and original-project SQL. Root owns production installation. No provider call, report creation, sharing change or business-row update belongs to this work.

## Active scope

**VERIFIED FACT:** the path is in `Ralibali/aurora-media-lead-generation`: `/portal/sight/rapport/:token` → `getSharedReport` in `supabase/functions/aurora-product-api/sight/lib/report.functions.ts` → `public.aurora_shared_report(text)` in the original Sight database `xsrjgnqhkfjmmhywxnsn`. The previous function and public policy were present in current main `a1e122a0243589cb009d9a14258141f54de085fc`; root confirmed the same function in the live source database. This is not a revival of the standalone website.

**VERIFIED FACT:** the API runner stores failed attempts with `classification=ABSENT`, `error` and no raw answer for diagnostics. Its metrics and findings already exclude those rows. The old report RPC did not. Stored metrics, historical summaries and actions could also retain old claims.

## Change

- The original SQL requires a shared token, matching organization/brand/run, terminal `completed` or `partial` status, and at least one valid answer. A single CTE supplies only same-organization rows with no error and nonblank raw text. The whitespace set matches JavaScript `String.trim()`.
- Citation IDs must come from that valid set. Public results never include raw answers, private errors or organization IDs.
- Version 2 omits historical metrics. The existing API schema rejects older responses and uses the existing `computeMetrics` implementation without merging stored metric keys.
- A partial/reduced report hides historical summaries and all actions. Even on a complete report, actions require a same-run/organization/brand finding with a nonempty evidence list whose every ID is valid. This also blocks truncated old findings from endorsing false aggregate claims after rows were excluded.
- The page says “Giltiga svar”, shows partial coverage, and keeps the existing demo disclosure. Zero valid evidence is unavailable, never “present in every prompt”. Existing report/audit rows remain unchanged.
- The planned count stays equal to `audit_runs.total_prompts`. More same-organization result rows than planned makes the report unavailable; the API also rejects differing SQL/run denominators.

## Regression checks

`node scripts/test-sight-report-db.mjs` loads the actual imported original schema and the actual candidate SQL in a disposable PostgreSQL fixture. It installs the function twice in runner-owned transactions, then tests anonymous/authenticated access, status/token/tenant boundaries, real ABSENT evidence, failed/null/empty/tab/newline/Unicode-only answers, whitespace errors, citations, complete/incomplete summaries, all-ID action provenance, permissions and fixture rollback. No duplicate function implementation lives in the regression file.

The same assertions support native PostgreSQL via an explicitly named `sight_report_test_*` loopback database; the script refuses a remote or nonempty database. The public API tests execute the actual handler and metric function with a mocked RPC under Deno `--deny-net`. The React tests render the actual report page with fixture query data. No external service is called.

**VERIFIED FACT:** local final checks passed: the SQL fixture on PGlite and native PostgreSQL 17; 17 report-handler tests plus the 21 existing runner/provider tests under `--deny-net`; four real report-page render tests; app TypeScript checks; the consolidated API Deno check; focused ESLint and Deno lint (excluding the existing inline `npm:` import convention). Independent SQL and frontend/API review found no remaining blocker after planned-count and partial-wording corrections. Normal repository CI remains the merge gate.

## Installation order (root)

1. Review/merge this branch and deploy only the existing `aurora-product-api`. Confirm a legacy report response is unavailable; an unknown token stays `{found:false}`. Paid providers remain disabled. This short fail-closed interval prevents publication through the old RPC while SQL changes.
2. In existing Lovable Sight project `6ab955f8-87dd-41a6-a730-f7f231c63933`, confirm DB `xsrjgnqhkfjmmhywxnsn`. Install the exact `company/imports/sight/aurora-shared-report.sql` through its **existing `supabase_migrations` history**, as the next tracked migration. The SQL has no outer BEGIN/COMMIT; the runner owns the transaction. Do not apply it to Aurora Media's database or create Drizzle history in Sight.
3. Read back function definition/hash, fixed search path and existing anon/authenticated/service-role privileges. Check aggregate counts unchanged. Confirm the existing shared completed 8/8 demo still returns version 2 and eight valid rows without exposing its token. Unknown/disabled token cases remain unavailable. No synthetic rows or real reports need be written in production.
4. Publish the existing Aurora frontend and verify its report unavailable/demo/partial presentation through an approved report without exposing a share token. No pilot, scheduler, provider key or sharing flag is enabled.

## Rollback

Keep the fail-closed API version deployed if SQL installation fails. Restoring the previous unfiltered SQL is not a safe customer-facing rollback. If the new function itself must be withdrawn, replace it through the same original-project migration history with a function of the same signature that returns only `jsonb_build_object('found',false)`; retain its fixed search path and explicit role grants. No table rollback or business-data change is needed. Restore the reviewed version 2 function after correction, then verify before reports become available again.

**UNKNOWN:** no real customer report exposure or paid pilot is claimed. Root's read-only pre-installation inventory found three completed demo runs, three reports and one shared report. The correction addresses the reachable path before real measurement is activated.
