---
name: qa-checklist
description: "Produces a scoped QA checklist for exploratory or regression sessions based on a Jira ticket and test plan. Use when: creating a test checklist, planning what to test for a ticket, generating a regression checklist, preparing for exploratory testing, scoping manual QA for a feature or bug fix."
argument-hint: "Jira ticket key (e.g. S4R-11016) or paste ticket description"
---

# QA Checklist Skill

## When to Use

- Before starting testing on a ticket — generate a checklist of what to verify
- For regression sessions — scope what areas to re-test after a change
- For exploratory testing — structure your exploration around acceptance criteria
- To ensure no edge cases are missed

## Procedure

### Step 1 — Gather ticket context

You need:

- **Ticket key or description** — from Jira or `jira-export/tickets.json`
- **Type of session** — exploratory, regression, or smoke
- **Environment** — lower or upper

If tickets.json is available, read the relevant ticket:

```bash
node -e "const t=require('./jira-export/tickets.json');const k=process.argv[1];const ticket=t.find(x=>x.key===k);console.log(JSON.stringify(ticket,null,2));" S4R-XXXX
```

### Step 2 — Generate the checklist

Use the ticket's summary, description, and acceptance criteria to produce a checklist in this format:

---

## QA Checklist — [TICKET KEY]: [SUMMARY]

**Type:** Exploratory / Regression / Smoke  
**Environment:** lower / upper  
**Date:** YYYY-MM-DD  
**Tester:** [name]

### Pre-conditions

- [ ] Environment is accessible: `https://cc.gbiqa-lo.groupbycloud.com`
- [ ] Logged in with correct user role
- [ ] Test data / area is set up (specify what)
- [ ] Related tickets are deployed / feature flag is enabled

### Functional Checks

Based on the acceptance criteria, list each item:

- [ ] [AC item 1]
- [ ] [AC item 2]
- [ ] ...

### Edge Cases & Negative Scenarios

- [ ] Empty state / no data
- [ ] Invalid input / boundary values
- [ ] Permission check (wrong role)
- [ ] Concurrent actions (if applicable)

### UI/UX Checks

- [ ] Page loads without errors in console
- [ ] Correct error messages shown on invalid input
- [ ] Loading states visible during async operations
- [ ] Actions are reversible where expected

### Regression Areas

List related features that could be affected:

- [ ] [Related feature 1] — still works as before
- [ ] [Related feature 2] — still works as before

### Automation Coverage

- [ ] Existing automated tests still pass: `npm run test:lower`
- [ ] Note any new scenarios that should be added to automation

### Sign-off

- [ ] All checklist items passed
- [ ] Bugs filed for any failures (link Jira tickets)
- [ ] Ticket status updated

---

### Step 3 — Save the checklist to file

After generating the checklist, save it to `qa-output/`:

```
qa-output/[TICKET-KEY]-qa-checklist.md
```

Example: `qa-output/S4R-11016-qa-checklist.md`

The file uses the same markdown format as the checklist above so you can tick off items directly in VS Code.

### Step 4 — Adapt to ticket type

**For bugs:** Focus on reproduction steps, fix verification, and regression of related paths.

**For new features:** Focus on acceptance criteria coverage and edge cases.

**For refactors (NoQA):** Focus on regression only — confirm existing behaviour unchanged.

## Output File

`qa-output/[TICKET-KEY]-qa-checklist.md` — saved per ticket, git-ignored, stays local.

Example path: `qa-output/S4R-11016-qa-checklist.md`

## Notes

- Tickets labelled `NoQA` — only regression check needed
- Tickets labelled `Automation` — include a section on what Playwright tests to write
- For `In QA` tickets, the checklist is the primary deliverable before moving to Done
- Cross-reference with existing tests in `tests/` to avoid duplicating manual checks
