---
mode: "agent"
description: "Pull the latest source code from https://github.com/groupby/command-center-s4r.git into project-source/"
---

Update the `project-source/` folder with the latest code from the GroupBy Command Center repository.

**Repository:** `https://github.com/groupby/command-center-s4r.git`
**Local path:** `e:\brainstudiolower\project-source`

Steps:

1. Check that the folder exists and is a git repo:
   ```
   cd e:\brainstudiolower\project-source && git remote -v
   ```
2. If the remote is not set to the correct URL, fix it:
   ```
   git remote set-url origin https://github.com/groupby/command-center-s4r.git
   ```
3. Pull the latest changes:
   ```
   git pull origin
   ```
4. Report the result — current branch, how many files changed, and whether it was already up to date.
5. If there are any conflicts or errors, report them clearly and suggest how to resolve them.

Do not modify any files in `project-source/`. It is read-only reference material for test analysis only.
