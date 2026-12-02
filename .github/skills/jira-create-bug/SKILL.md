---
name: jira-create-bug
description: "Creates a Jira Bug ticket from a bug-reports/ markdown file. Use when: filing a new bug in Jira from a local bug report, creating a Jira ticket from a bug-report skill output, uploading a bug report to Jira."
argument-hint: "Path to the bug report file — e.g. bug-reports/my-bug-report.md"
---

# Jira Create Bug Skill

## When to Use

- You have a finished bug report in `bug-reports/` and want to file it in Jira
- You want to create a Jira Bug ticket from a bug-report skill output
- You want to update the bug report file with the new Jira ticket key after filing

## Prerequisites

Same credentials as the `jira-tickets` skill — stored in `.env.local`:

```bash
JIRA_BASE_URL=https://yourcompany.atlassian.net
JIRA_EMAIL=you@company.com
JIRA_API_TOKEN=your_token_here
```

## Procedure

### Step 1 — Identify the bug report file

The user provides a path (relative or absolute) to a `bug-reports/*.md` file.
If not provided, ask: _"Which bug report file should I file? (e.g. bug-reports/my-bug-report.md)"_

### Step 2 — Run the create script

```bash
node .github/skills/jira-create-bug/scripts/create-jira-bug.mjs <path-to-bug-report>
```

Example:

```bash
node .github/skills/jira-create-bug/scripts/create-jira-bug.mjs bug-reports/user-management-edit-user-update-error-bug-report.md
```

The script will:

1. Parse the markdown file to extract title, severity, environment, steps, expected/actual, and evidence sections
2. Map severity to Jira priority: `P1-Blocker → Highest`, `P2-Critical → High`, `P3-Major → Medium`, `P4-Normal → Low`
3. Create a **Bug** issue in the **S4R** project via Jira REST API v3
4. Print the new ticket key and URL
5. Update the `**Related ticket:**` line in the bug report file with the new key

### Step 3 — Confirm and share

After the script runs, show the user:

- The new Jira ticket key and URL
- Confirm the bug report file was updated

### Step 4 — Verify

Check `jira-export/tickets.json` is stale and suggest re-fetching:

```bash
node .github/skills/jira-tickets/scripts/fetch-jira-tickets.mjs "project=S4R AND sprint in openSprints() AND status != Closed ORDER BY priority ASC"
```

## What the Script Parses

The script extracts these sections from the bug report markdown:

| Markdown field          | Jira field        |
| ----------------------- | ----------------- |
| `**Title:**`            | `summary`         |
| `**Severity:**`         | `priority`        |
| `**Environment:**`      | `environment`     |
| `**Reported by:**`      | `reporter` (info) |
| `## Steps to Reproduce` | description body  |
| `## Expected Result`    | description body  |
| `## Actual Result`      | description body  |
| `## Evidence`           | description body  |
| `## Additional Context` | description body  |

## Notes

- Project key is hardcoded to `S4R` — change `PROJECT_KEY` in the script if needed
- Issue type is always `Bug`
- The script will NOT create a duplicate if the bug report already has a real ticket key (i.e. `Related ticket:` is set to something other than `_(new`)
- Labels are added automatically: `qa-automation`, `bug-report-skill`
