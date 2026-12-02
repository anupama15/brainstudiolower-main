---
name: update-project-source
description: "Pull the latest source code from the GroupBy Command Center repo into project-source/. Use when: refreshing project-source/ with the latest app code, syncing reference source before writing or analyzing tests, updating project-source after a new release."
argument-hint: "Optional branch name — defaults to the current tracked branch"
---

# Update Project Source Skill

## When to Use

- You need the latest app source code before writing or reviewing tests
- `project-source/` is stale and component/selector analysis may be outdated
- A new release or feature branch has been deployed and you want to reference it

## Important

`project-source/` is **read-only reference material** — never modify files inside it.
It exists solely so tests can be cross-referenced against the real app implementation.

## Procedure

### Step 1 — Verify the repo

```bash
cd e:\brainstudiolower\project-source && git remote -v
```

Confirm the remote points to `https://github.com/groupby/command-center-s4r.git`.
If not, fix it:

```bash
git remote set-url origin https://github.com/groupby/command-center-s4r.git
```

### Step 2 — Pull latest

```bash
git pull origin
```

If a specific branch was requested:

```bash
git fetch origin && git checkout <branch> && git pull origin <branch>
```

### Step 3 — Report result

After pulling, show:

- Current branch name
- Number of files changed (from git output)
- Whether it was already up to date or new commits were pulled
- Any merge conflicts or errors — describe them clearly and suggest resolution

### Step 4 — Suggest next steps

If new commits were pulled, suggest:

- Re-reading relevant component files if writing new tests (e.g. check for selector/class name changes)
- Re-running any failing tests that may have been fixed by upstream changes

## Error Handling

| Error                         | Action                                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `fatal: not a git repository` | Run `git init && git remote add origin <url> && git pull origin main`                                        |
| Merge conflict                | Show conflicting files, recommend `git checkout -- .` to discard local changes (project-source is read-only) |
| Authentication failure        | Ask the user to check their GitHub credentials / SSH key                                                     |
| `Permission denied`           | The folder may be locked — ask the user to close any open files from project-source                          |
