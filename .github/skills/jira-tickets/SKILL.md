---
name: jira-tickets
description: "Fetch and analyze Jira bug tickets for the GroupBy Command Center project. Use when: importing Jira issues, uploading bug tickets from Jira, analyzing tickets for test coverage gaps, mapping Jira issues to Playwright tests, fetching tickets by JQL query, reviewing open bugs or epics from Jira."
argument-hint: "JQL query — defaults to MY open tickets in current sprint (S4R project)"
---

# Jira Tickets Skill

## When to Use

- User wants to "upload", "import", or "fetch" Jira tickets
- User wants to analyze Jira bugs for test coverage
- User wants to map existing tickets to test cases in the suite
- User wants to find untested scenarios from Jira issues

## Prerequisites

Credentials are read from `.env.local` at the workspace root and loaded automatically by the fetch script.

**Before running**, check whether `.env.local` contains all three required keys:

- `JIRA_BASE_URL` — e.g. `https://yourcompany.atlassian.net`
- `JIRA_EMAIL` — the email tied to the Atlassian account
- `JIRA_API_TOKEN` — generate at https://id.atlassian.com/manage-profile/security/api-tokens

Example `.env.local` entries:

```bash
# Jira credentials — add to .env.local (git-ignored)
JIRA_BASE_URL=https://yourcompany.atlassian.net
JIRA_EMAIL=you@company.com
JIRA_API_TOKEN=your_token_here
```

If all three keys are present, proceed directly to Step 2 without asking the user anything.

If any key is missing, ask the user only for the missing values and tell them to add them to `.env.local`. **Never ask the user to paste the API token in chat** — instruct them to add it directly to the file.

## Procedure

### Step 1 — Determine JQL query

Ask the user only for the JQL query scope if it is not clear from context. Default to **my open tickets in current sprint**.

### Step 2 — Run the fetch script

**Default — MY open tickets in current sprint:**

```bash
node .github/skills/jira-tickets/scripts/fetch-jira-tickets.mjs "project=S4R AND sprint in openSprints() AND status != Closed AND assignee = currentUser() ORDER BY priority ASC"
```

**All open tickets in current sprint:**

```bash
node .github/skills/jira-tickets/scripts/fetch-jira-tickets.mjs "project=S4R AND sprint in openSprints() AND status != Closed ORDER BY priority ASC"
```

**Custom JQL:**

```bash
node .github/skills/jira-tickets/scripts/fetch-jira-tickets.mjs "<JQL_QUERY>"
```

This saves results to `jira-export/tickets.json` in the workspace root.

### Step 3 — Analyze

Once the file is saved, **always show the current user's tickets first**, then summarize the rest:

1. **My tickets** — filter `tickets.json` for `assignee = MarcinKufel` and show them at the top with status, priority and summary
2. **Key ticket details** — for each ticket, extract and display:
   - **Description / Requirements** — summarize the purpose and scope in 2–3 sentences
   - **Acceptance Criteria** — extract and list every acceptance criterion verbatim from the description
   - **Reporter** and **sprint name + end date**
   - **Recent comments** — show the last 2 comments (author + date + text) if any exist
3. **Sprint overview** — summarize statuses, priorities, and assignees across all tickets
4. **Open bugs** — list any unresolved bugs
5. **Coverage gaps** — cross-reference with `tests/` to identify untested scenarios
6. **Suggested tests** — based on bug descriptions and acceptance criteria

## Output File

`jira-export/tickets.json` — array of issues with fields:
`key`, `url`, `summary`, `issuetype`, `status`, `resolution`, `resolutionDate`, `priority`, `assignee`, `reporter`, `created`, `updated`, `dueDate`, `labels`, `components`, `fixVersions`, `affectedVersions`, `description` _(array of lines)_, `environment`, `storyPoints`, `epicLink`, `epicName`, `timeTracking`, `parent`, `subtasks`, `linkedIssues`, `sprint`, `comments` _(body is array of lines)_

## Notes

- The `jira-export/` folder is git-ignored by convention — add it to `.gitignore` if needed
- Max results default: 100 tickets per query (configurable in the script)
- For large exports, use pagination (the script handles it automatically)
