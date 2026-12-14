# Sight: evidence before an internal pilot

## Work packet

- Company: Aurora Media AB.
- Objective: prevent failed provider calls or missing saved evidence from becoming successful AI visibility measurements.
- Why now: the owner asked to fix reusable portfolio functions; the integrated Sight module already provides the audit flow.
- Evidence: `supabase/functions/aurora-product-api/sight/lib/providers/openrouter.server.ts`, `audit-runner.server.ts` and `audit.functions.ts` accepted empty text, ignored saved-result errors and used failed results in findings.
- Owner: Aurora Media CEO.
- Skill/version: existing repository `site-revenue-experiment` 1.0; bounded code correction, not a new product or pricing experiment.
- Authority: PREPARE; implementation and draft PR. No production deployment, migration, provider calls, spending, accounts or messages.
- Usage: existing Aurora Media repository, separate branch from main `58a91b2eab482cf85975bd943643b84ef8321e4a`, retaining the newly tracked shop migration 0002.
- Definition of done: actual provider adapter, runner and findings operation pass network-denied regression tests; full repository CI remains required; remaining live-pilot limits are stated.
- Artifact: this record and the server changes. No business or revenue result is claimed.

## Verified code changes

**VERIFIED FACT:** OpenRouter HTTP 200 responses with missing, null, empty, whitespace or non-text content now return a provider error. They do not enter the runner's visibility denominator. The stored failed-result row keeps the existing schema's `ABSENT` placeholder and an explicit error; it is not a measured absence.

**VERIFIED FACT:** the runner checks competitor reads, result inserts, citation inserts, its final status update and its completion log. A zero-row status update also fails. Persistence errors reject the operation and attempt to mark the run failed. A database outage can prevent that final failure marker too; this is not an atomic transaction or a background recovery worker.

**VERIFIED FACT:** findings require a completed or partial run, scope rows to its organization, and exclude provider errors and legacy empty answers. A partial run can produce findings from its valid saved answers only. A failed or still-running run cannot create new claims.

**VERIFIED FACT:** 21 Deno tests exercise the production adapter, runner, classifier and findings operation with mocked HTTP and database replies. They include successful evidence, missing provider content, mixed success/failure, five persistence failures, zero-row completion, failed prerequisite reads, invalid legacy answers and organization scoping. Tests run with `--deny-net` and a dummy local provider setting. These tests do not establish production RLS, provider availability or deployment status.

No schema, accounts, catalog, customer content, provider settings, report-sharing settings or production data is changed by this patch. The original source repositories are preserved; the maintained implementation is the native Aurora module documented in `docs/aurora-consolidation-2026-10-05.md`.

## What a real internal Sight pilot still needs

**VERIFIED FACT:** the gateway authenticates the user's token against Sight's original project `xsrjgnqhkfjmmhywxnsn`, keeps that token for RLS, and calls the existing audit runner. An Aurora Media administrator session is not a Sight customer session. The pilot needs an authorized staff account and organization in that existing product; there is no need to build another support hub or merge accounts.

**UNKNOWN:** a real provider response and complete integrated customer session have not been tested in this work. Provider-secret values were not read or changed. The `getProviderStatus` operation checks configuration presence, not successful provider access.

The integrated server prefixes original setting names. Its exact names are:

| Purpose | Integrated setting |
| --- | --- |
| OpenRouter key | `AURORA_SIGHT_OPENROUTER_API_KEY` |
| Surface endpoint | `AURORA_SIGHT_AURORA_SURFACE_PROVIDER_URL` |
| Surface token, if required | `AURORA_SIGHT_AURORA_SURFACE_PROVIDER_TOKEN` |
| Original Sight service-role key, for a separately verified worker | `AURORA_SIGHT_SUPABASE_SERVICE_ROLE_KEY` |
| Original monitoring secret | `AURORA_SIGHT_AURORA_MONITOR_CRON_SECRET` |

The double `AURORA` prefix for Surface and monitoring follows `sight/env.ts`; shortened standalone names do not reach those reads. Host database credentials must never be substituted for product credentials.

**INFERENCE:** the smallest useful live check is one authorized staff organization, one owned brand and one to three approved prompts, with a stated provider budget and no public report sharing. Verify a new `mode=live` run, saved text, citations when returned, token usage, terminal status and the valid-result denominator. `searchMode=offline` disables provider web search; it still makes a live model call and can incur cost. This work does not run that check or grant approval to spend.

**VERIFIED FACT:** `getMonitorWorkerStatus` checks only two setting lengths. The gateway registers audit operations but no scheduler worker. The consolidation record already requires a separately verified scheduler. Its existence, trigger, tenant scope and execution are **UNKNOWN** here. A green configuration badge is not worker evidence.

**VERIFIED FACT:** provider fetches have no explicit timeout, and the runner processes up to 25 prompts in batches of four. **INFERENCE:** larger or slow runs can exceed the hosting request budget and leave `running` rows. The internal pilot should stay small; recurring customer delivery needs a bounded worker, failure recovery and measured limits before activation.

## External reports remain a separate gate

**VERIFIED FACT:** the existing original-database function in `company/imports/sight/aurora-shared-report.sql` includes result classifications but does not expose or filter their error fields. Its public frontend groups `ABSENT` rows as weak results. A failed result can therefore appear as measured absence in a shared partial report. This patch does not change that RPC, its existing data or report sharing.

Keep the internal pilot unshared. Before offering customer reports from partial or failed runs, filter failed evidence in the original Sight database's report function and verify the token/organization boundary with its existing SQL regression. Install any future change through that original project's tracked migration flow, never Aurora Media's database. Existing demo reports and historical metrics are not rewritten here.

## Care reuse boundary

**VERIFIED FACT:** Care is already native at `/portal/care` with its original accounts and database `tsijqcjxoddkytcaabbw`. `src/modules/care/lib/site-audit/data.ts` invokes that project's existing `run-site-audit` function directly; the lack of another copied function in Aurora Media is not an integration gap.

**VERIFIED FACT:** the imported WPMgr contract still declares `WPMGR_UNVERIFIED_CONTRACT=true`. Its server selects HTTP mode when URL and token exist; presence alone does not verify its assumed health, backup, update or incident endpoints. Those settings are prefixed `AURORA_CARE_` by the integrated environment adapter.

**UNKNOWN:** this work has not run a real Care site audit or verified the WPMgr contract, backup recovery, billing or provider access. A bounded Care pilot should first use an authorized staff account and a site the owner controls, then verify the existing audit record. Treat WPMgr health, backup and maintenance claims as unverified until its actual contract and responses are checked. Do not copy support or account systems to work around that boundary.
