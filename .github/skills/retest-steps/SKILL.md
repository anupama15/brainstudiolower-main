---
name: retest-steps
description: "Analyzes a Jira ticket (fix, migration, or refactor) and produces a numbered, click-by-click retest walkthrough for the GroupBy Command Center app. Use when: asked for retest steps, 'how do I retest this ticket', verifying a fix before moving a ticket out of In QA, turning a QA checklist into an actionable walkthrough, or converting a developer's QA notes/comments into steps to execute."
argument-hint: "Jira ticket key (e.g. S4R-11233) or paste ticket description"
---

# Retest Steps Skill

## When to Use

- User asks "how can I retest this ticket" / "give me retest steps" / "walk me through verifying this fix"
- A ticket is **In QA** and needs a concrete walkthrough before sign-off
- A developer left QA notes/comments on the ticket (e.g. "please review part B...") that need turning into executable steps
- An existing [qa-checklist](../qa-checklist/SKILL.md) checkbox list exists and needs to become a sequential walkthrough

This skill produces **ordered, numbered actions** ("click X", "confirm Y") rather than a scoped checkbox list — use [qa-checklist](../qa-checklist/SKILL.md) instead when the goal is a checklist to scope a whole test session.

## Procedure

### Step 1 — Identify the ticket

- If given a ticket key, read it from `jira-export/tickets.json`:
  ```bash
  node -e "const t=require('./jira-export/tickets.json');const k=process.argv[1];const ticket=t.find(x=>x.key===k);console.log(JSON.stringify(ticket,null,2));" S4R-XXXX
  ```
  If the key isn't in the export, run the [jira-tickets](../jira-tickets/SKILL.md) fetch first.
- If given a pasted description instead, work from that directly.
- Check whether `qa-output/[KEY]-qa-checklist.md` already exists — if so, reuse its scoping (AC items, regression areas) instead of re-deriving it.

### Step 2 — Extract what actually changed

From the ticket's description, acceptance criteria, and **comments**, identify:

1. **What changed** — new UI (filters, buttons, fields) vs. "no behavior change" refactors.
2. **What must stay the same** — explicit parity statements ("behavior parity", "location change, not a redesign").
3. **Developer QA notes in comments** — devs on this project often leave a structured pass/fail table and an explicit "still not covered" list (see S4R-10913 / S4R-10906 style comments). Treat "still not covered" items as **must-test** steps — they are gaps the dev's own pass didn't verify.
4. **Linked bugs** found in comments (e.g. "S4R-11412: ... To Do") — call these out as known issues to confirm are still open or fixed.

### Step 3 — Map to app navigation

Use [copilot-instructions.md](../../copilot-instructions.md) URL patterns and `getTestTarget()` collection/area to write concrete navigation:

| Feature             | URL pattern                                             |
| ------------------- | ------------------------------------------------------- |
| Facets              | `/merchandising/navigations/{collection}/{area}`        |
| Rules               | `/merchandising/rules/{collection}/{area}`              |
| Area Management     | `/merchandising/areas/{collection}`                     |
| Linguistic Controls | `/merchandising/linguisticControls/{collection}/{area}` |
| Zones               | `/merchandising/zones/{collection}/{area}`              |
| Filter Sets         | `/merchandising/filterSets/{collection}/{area}`         |
| Redirects           | `/merchandising/redirects/{collection}/{area}`          |

For tables/attributes/categories/model-management not listed above, grep `tests/` for the feature's `goTo<Feature>` helper to confirm its real route before writing steps.

### Step 4 — Write the numbered steps

Group into sections, each a flat numbered list (continue numbering across sections, don't restart):

1. **Setup** — env, login state, feature flags, fix version deployed, test data needed.
2. **Walkthrough of changed behavior** — one step per UI action + one step per expected confirmation, derived from Step 2.1 ("new UI").
3. **Parity checks** — steps confirming Step 2.2 items are unchanged.
4. **Gap coverage** — steps explicitly covering Step 2.3's "still not covered" items and Step 2.4's linked bugs.
5. **Automation** — the exact `npm run test:lower -- <path>` (or `test:upper`) command for existing specs that cover this area, found via `grep_search` in `tests/`.

Link every referenced spec file with a relative markdown link.

### Step 5 — Save the output

Save to `qa-output/[TICKET-KEY]-retest-steps.md` as a plain numbered markdown list (no checkboxes — this is a walkthrough to execute once, not a tracked checklist). If a `qa-checklist` for the same ticket exists, cross-link it instead of duplicating its content.

## Output File

`qa-output/[TICKET-KEY]-retest-steps.md` — git-ignored, stays local.

## Notes

- For pure refactors with no comments, keep this short: setup + parity checks + automation run — there's no new UI to walk through.
- For migration tickets (e.g. AdvancedDataGrid moves), always check the linked migration/automation-update ticket pair (`Relates` links in `linkedIssues`) — the migration ticket has the AC, the automation ticket is where new Playwright coverage belongs.
- Prefer reusing an existing [qa-checklist](../qa-checklist/SKILL.md) output over re-reading the full ticket if one already exists for the same key.
