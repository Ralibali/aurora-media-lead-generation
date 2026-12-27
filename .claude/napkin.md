# Napkin Runbook

## Curation Rules
- Re-prioritize on every read.
- Keep recurring, high-value notes only.
- Max 10 items per category.
- Each item includes date + "Do instead".

## Execution & Validation (Highest Priority)
1. **[2026-12-27] Hälsa: the function reads tables that a migration must have created**
   Do instead: install the migration, deploy the function `halsa`, then publish the page. Ask the owner before the first step.
2. **[2026-12-27] Publishing takes everything on `main`, not one pull request**
   Do instead: list what has been merged since the last publish and tell the owner before you publish.
3. **[2026-12-27] `npm run check` rewrites the sitemaps**
   Do instead: run `git checkout -- public/sitemap*.xml` afterwards, unless you changed which pages exist.

## Shell & Command Reliability
1. **[2026-12-27] The shell in a cloud session cannot reach auroramedia.se**
   Do instead: build locally, note the hash in the name of the script file, and read that file on the live site with the web reader.

## Domain Behavior Guardrails
1. **[2026-12-27] The repository is public**
   Do instead: use made-up numbers in tests, pictures, commits and pull requests for Hälsa. Never the owner's values, shifts or words.
2. **[2026-12-27] Two agents have worked on `/halsa` at the same time**
   Do instead: fetch `main` and read the open and newly merged pull requests before you start and again before you merge.

## User Directives
1. **[2026-12-24] Hälsa has one field for everything**
   Do instead: teach `src/halsa/activities.ts` new words. Do not add another form.
