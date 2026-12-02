---
name: bug-report
description: "Drafts a structured bug report from reproduction steps, ticket context, and environment info. Use when: writing a bug report, filing a defect, documenting a regression, reporting an issue found during testing, creating a Jira bug ticket from test findings."
argument-hint: "Ticket key or describe the bug (what happened, where, expected vs actual)"
---

# Bug Report Skill

## When to Use

- You found a defect during testing and need to write it up
- You want to create a structured bug report for a Jira ticket
- You need to document a regression found during automated or manual testing
- You want to convert raw reproduction steps into a proper defect report

## Procedure

### Step 1 — Collect information

Gather as much as possible before generating:

| Field                  | Example                                             |
| ---------------------- | --------------------------------------------------- |
| **Environment**        | `https://cc.gbiqa-lo.groupbycloud.com` (lower)      |
| **Feature area**       | Rules, Facets, Linguistic Controls, Home Page, etc. |
| **Steps to reproduce** | Numbered steps                                      |
| **Expected result**    | What should happen                                  |
| **Actual result**      | What actually happened                              |
| **Severity**           | P1-Blocker / P2-Critical / P3-Major / P4-Normal     |
| **Browser/OS**         | Chrome 149, Windows 10                              |
| **Logs/errors**        | Console errors, network response, screenshots       |

### Step 2 — Generate the bug report

Produce the report in this format:

---

## Bug Report

**Title:** [Feature Area] Short description of the bug

**Environment:** lower / upper  
`https://cc.gbiqa-lo.groupbycloud.com` or `https://cc.gbiqa.groupbycloud.com`

**Severity:** P2 - Critical / P3 - Major / P4 - Normal  
**Reported by:** [name]  
**Date:** YYYY-MM-DD  
**Related ticket:** [S4R-XXXXX if applicable]

---

### Steps to Reproduce

1. Log in to `[URL]` with `[user role]`
2. Navigate to `[section]`
3. [Action]
4. [Action]
5. Observe result

### Expected Result

[Clear description of what should happen]

### Actual Result

[Clear description of what actually happens]

### Evidence

- **Screenshot/Video:** [attach or link]
- **Console error:** `[paste error message]`
- **Network response:** `[paste relevant API response or curl]`

### Additional Context

- **Reproducibility:** Always / Intermittent / Once
- **Affected users/roles:** Admin / Merchandiser / SEO Manager
- **Workaround:** [if any]
- **Notes:** [e.g. Not reproducible on upper, only lower]

---

### Step 3 — Validate before filing

Before creating the Jira ticket, verify:

- [ ] Can reproduce consistently (or document intermittency)
- [ ] Not already filed — search existing bugs in `jira-export/tickets.json`
- [ ] Not a known issue (check `Closed` tickets with same keywords)
- [ ] Environment is the correct one for the test
- [ ] Screenshot or video attached

### Step 4 — Check for automation opportunity

After filing, assess:

- Can this be caught by an existing Playwright test? If yes — the test is missing a check.
- Should a new test be written to prevent regression? If yes — note the spec file to update.
- Does this belong to an existing automation epic? Link to the relevant ticket.

### Step 5 — Save the bug report to file

After generating, save the report to `bug-reports/`:

```
bug-reports/[TICKET-KEY]-bug-report.md
```

Example: `bug-reports/S4R-11002-bug-report.md`

For new bugs without a key yet, use a short slug:

```
bug-reports/home-page-daily-insights-gmail-bug-report.md
```

## Output File

`bug-reports/[TICKET-KEY or slug]-bug-report.md` — saved per bug, git-ignored, stays local.

## Notes

- Use `lower` env for all QA work unless specifically testing upper
- Severity mapping: customer-facing production issue = P1/P2, UI defect = P3/P4
- Always include the URL you were on when the bug occurred
- For `gbiqa-lo` tests, user: `marcin1@gmail.com` (standard QA account)
