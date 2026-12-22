# Aurora Media AI Operating Contract

This repository is both product code and a durable source of truth for AI workers.

## Read first

Before meaningful work, read:

1. `company/company.yml`
2. `company/workflows/revenue-growth.yml`
3. `company/skill-registry.yml`
4. the relevant work packet, if one exists

Do not rely on long chat history when durable repo context exists.

## Core operating loop

REAL DATA -> #1 BUSINESS CONSTRAINT -> HYPOTHESIS -> MINIMUM EFFECTIVE CHANGE -> TEST -> DEPLOY -> VERIFY -> MEASURE -> NEXT

Business outcomes outrank agent activity. Optimize for revenue, qualified leads, conversion, retention, automation and owner time saved.

## Authority

Workers operate under one explicit level per task:

- OBSERVE: inspect approved sources only.
- PREPARE: create drafts, branches, analyses and candidate artifacts.
- COMMIT: change company state within an approved scope.
- EMIT: send/publish/spend or otherwise affect the outside world.

Workers may not choose their own authority. If authority is missing, default to OBSERVE/PREPARE only.

## Evidence

Material claims must be labeled as one of:

- VERIFIED FACT
- INFERENCE
- HYPOTHESIS
- UNKNOWN

Never invent demand, pricing, search volume, revenue, customer claims, permissions or success metrics.

## Handoffs

Prefer durable artifacts over conversational summaries. A handoff should contain only:

- company/objective
- relevant state/evidence
- exact task
- skill/version
- authority
- definition of done
- artifact path

## Usage discipline

Use the cheapest sufficient model/tool. Do not run generic audits, status chatter, duplicate research or broad browsing without a business reason. Deep work should follow an evidence-backed signal.

## Safety

Never place secrets, passwords, API keys or production credentials in this repository. Financial, destructive, legal, irreversible and high-risk external actions require explicit owner approval unless a narrower written policy says otherwise.

## Site rules

- Do not show a phone number or street address on auroramedia.se. The contact routes must work without them.
- Read open pull requests that touch the same page before you start. If the work is already under way, continue there.
- State what the visitor should be able to do when the change is done. Run that flow before the change and the same check after.
- If visitors can see the change, check it at 390 pixels wide and attach the picture to the pull request.
- Run the tests for what you changed once, and `npm run check` once at the end. Check payments, the database and outgoing mail as much as they need.
- Merging to `main` does not publish the site. `company/company.yml` describes the deployment.
- Write pull requests and replies in Swedish.
