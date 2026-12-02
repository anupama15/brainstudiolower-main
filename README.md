# Playwright E2E Test Suite – Setup Guide

End-to-end tests for the GroupBy Commerce Console, supporting **lower** and **upper** environments with GitHub Actions integration.

---

## Recent updates (2026-07-02)

- **Per-folder GitHub Actions workflows** — dedicated `workflow_dispatch` workflows added
  for every test folder: `area-management`, `collection-and-areas`, `facets`, `filter-sets`,
  `redirects`, `site-management`, `tag-management`, and `zones`. Each supports `lower`,
  `upper`, or `both` environment options.
- **Cookie banner conflict fix** — removed manual cookie-banner dismissal code from all
  `tests/site-management/` and `tests/area-management/` spec files. The fixture's
  `addLocatorHandler` in `tests/fixtures/auth.ts` already handles the banner globally;
  duplicating the handler caused a timeout deadlock in `beforeEach`.
- **New `tests/area-management/` suite** — 14 spec files covering the Area Management page:
  table, create (name/collection, metadata, default site), edit, delete (single & checkboxes),
  duplicate, copy-all-to-area, switch-to-this-area, and audit log.
- **New `tests/zones/` suite** — 9 spec files covering the Zones page:
  table, create, edit, delete, duplicate, copy-to-area, checkboxes, connection-to-other-tabs,
  and audit log.
- **New `tests/site-management/` suite** — 4 spec files covering the Site Management page:
  table, create, edit, and delete.
- **New `tests/redirects/` suite** — 8 spec files covering the Redirects page:
  table, create, delete, duplicate, row checkboxes, copy-to-area, and the "…" row menu.
- **New `tests/tag-management/` suite** — 6 spec files covering the Tag Management page:
  table, create, create-other, edit, delete, and audit log.
- **`tests/filter-sets/` suite** — 5 spec files covering the Filter Sets page:
  table, row checkboxes, edit, delete, and view audit log.
- **Facets suite** — 9 spec files covering create, read, update, delete, table,
  reorder, copy-to-area, cross-area copy, and audit log.
- **`config/environments.ts`** — Upper environment defaults to collection
  `productsClothing` (matching Lower); env-var overrides
  (`UPPER_COLLECTION`, `UPPER_AREA`, …) still apply.
- **Verified** — `tests/rules/rule-create.spec.ts` passes on both **lower** and **upper**
  against `productsClothing` / `marcinautomation`.

> Heads-up: if a user is granted access to a new area/collection in the app, the cached
> Playwright session must be deleted to pick up the new permissions:
> `rm playwright/.auth/auth-upper.json` (or `auth-lower.json`).

---

## Table of Contents

0. [Quick Start (Never Automated Before? Start Here)](#0-quick-start-never-automated-before-start-here)
1. [Prerequisites](#1-prerequisites)
2. [VS Code Setup](#2-vs-code-setup)
3. [Project Setup (Local)](#3-project-setup-local)
4. [Credentials & Environment Variables](#4-credentials--environment-variables)
5. [Running Tests Locally](#5-running-tests-locally)
6. [GitHub Repository Setup](#6-github-repository-setup)
7. [GitHub Actions Setup](#7-github-actions-setup)
8. [Project Structure](#8-project-structure)
9. [Environment Details](#9-environment-details)
10. [Troubleshooting](#10-troubleshooting)

---

## 0. Quick Start (Never Automated Before? Start Here)

This is a step-by-step walkthrough for someone who has never run automated tests before.
Follow each step in order. You only need to do this **once** per machine.

> Tip: open a terminal in VS Code with `Ctrl + ` ` (backtick) and paste each command there.

### Step 1 — Install the required tools

Download and install each of these (just click "Next" through the installers, defaults are fine):

1. **Node.js 20 or newer** — https://nodejs.org (pick the **LTS** version)
2. **Git** — https://git-scm.com
3. **VS Code** — https://code.visualstudio.com

After installing, **close and reopen VS Code** so it sees the new tools.

Open a terminal and verify everything is installed:

```bash
node --version   # should print v20.x.x or higher
npm --version
git --version
```

If any command says "not recognized", reinstall that tool and reopen the terminal.

### Step 2 — Clone the repository

In your terminal, navigate to where you want the project (for example your Desktop) and run:

```bash
git clone https://github.com/marcinrezolve1/brainstudiolower.git
cd brainstudiolower
```

Then open the folder in VS Code:

```bash
code .
```

### Step 3 — Install project dependencies

Inside the project folder, in the terminal, run:

```bash
npm install
npx playwright install chromium
```

The first command installs all the JavaScript libraries the tests need.
The second downloads the Chromium browser that Playwright drives during tests.

### Step 4 — Install the Playwright VS Code extension (optional but recommended)

1. In VS Code, click the Extensions icon on the left sidebar (or press `Ctrl+Shift+X`)
2. Search for **Playwright Test for VS Code**
3. Click **Install**

You'll now see a flask-shaped **Testing** icon in the sidebar — that's where you run individual tests with one click.

### Step 5 — Create your local credentials file

Tests need a username and password to log in. We **never** put these in code — they go in a file
called `.env.local` that stays only on your computer (it's automatically ignored by Git).

1. In VS Code, in the project root (the `brainstudiolower` folder), create a new file named exactly:

   ```
   .env.local
   ```

2. Paste the following inside, then replace the example values with your real credentials:

   ```bash
   # Lower environment login
   LOWER_USERNAME=your_email@example.com
   LOWER_PASSWORD=your_password

   # Upper environment login (can be the same account)
   UPPER_USERNAME=your_email@example.com
   UPPER_PASSWORD=your_password
   ```

3. Save the file (`Ctrl+S`).

> **Important:** the file must be named `.env.local` (with the leading dot) and live in the
> project root, **not** inside a subfolder.

### Step 6 — (Optional) Set your own collection and area

By default the tests use these values:

| Environment | Collection         | Area               |
| ----------- | ------------------ | ------------------ |
| `lower`     | `productsClothing` | `marcinautomation` |
| `upper`     | `productsClothing` | `marcinautomation` |

If **your** account uses a different collection or area, add overrides at the bottom of the same
`.env.local` file — pick the variable that matches the environment you'll run:

```bash
# Use these only if you need different values from the defaults above:
LOWER_COLLECTION=myCollection
LOWER_AREA=myArea
UPPER_COLLECTION=myUpperCollection
UPPER_AREA=myUpperArea
```

You can set just one, both, or none. Anything you don't set falls back to the default.

> Pre-requisite in the app: the area must already exist in the collection you chose, and your
> account must have access to it. The tests do **not** create the collection or area for you.

A complete `.env.local` for someone running only the lower env with a custom area looks like:

```bash
LOWER_USERNAME=jane.doe@example.com
LOWER_PASSWORD=mySecretPassword123
UPPER_USERNAME=jane.doe@example.com
UPPER_PASSWORD=mySecretPassword123

LOWER_COLLECTION=productsClothing
LOWER_AREA=jane-test-area
```

### Step 7 — Run your first test

To run **all tests on the lower environment**:

```bash
npm run test:lower
```

To run **all tests on the upper environment**:

```bash
npm run test:upper
```

The first run takes longer because Playwright logs in and saves the session. Subsequent runs reuse
that session and start much faster.

### Step 8 — View the test report

After the tests finish, open the HTML report:

```bash
npx playwright show-report
```

Your browser opens with a green/red summary of every test. Click any failing test to see
screenshots, video, and a step-by-step trace.

### Step 9 — Run a single test from VS Code (easy mode)

1. Open any spec file under `tests/` (e.g. `tests/rules/rule-create.spec.ts`)
2. Click the green **▶ play button** that appears next to a test name
3. The test runs, and the result shows in the Test Explorer panel

To switch the Test Explorer between lower and upper, edit `.vscode/settings.json` and change
`"TEST_ENV"` to `"lower"` or `"upper"` (see [section 2](#2-vs-code-setup)).

### Common first-run issues

| Problem                                   | Fix                                                                                                       |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `Authentication credentials not provided` | Check `.env.local` exists in the project root and the four `*_USERNAME`/`*_PASSWORD` values are filled in |
| `No Area Available` or area not found     | Verify the area/collection exists in the app, then delete `playwright/.auth/auth-<env>.json` and re-run   |
| Tests use the wrong collection/area       | Set `LOWER_COLLECTION` / `LOWER_AREA` (or `UPPER_*`) in `.env.local`                                      |
| `command not found: npm` / `node`         | Reinstall Node.js and reopen the terminal/VS Code                                                         |
| `playwright: command not found`           | Run `npm install` again from the project root                                                             |

That's it — you're set up. The rest of this README explains each piece in more detail and how CI on GitHub Actions works.

---

## 1. Prerequisites

Install the following before anything else:

| Tool    | Version | Download                      |
| ------- | ------- | ----------------------------- |
| Node.js | 20+     | https://nodejs.org            |
| Git     | latest  | https://git-scm.com           |
| VS Code | latest  | https://code.visualstudio.com |

Verify installations:

```bash
node --version   # should be v20+
npm --version
git --version
```

---

## 2. VS Code Setup

### Install recommended extensions

Open VS Code and install:

- **Playwright Test for VS Code** (`ms-playwright.playwright`) — run/debug tests from the UI
- **GitHub Copilot** (optional) — AI assistant
- **GitLens** (optional) — enhanced Git history

### Install Playwright extension

1. Open Extensions panel (`Ctrl+Shift+X`)
2. Search for `Playwright Test for VS Code`
3. Click **Install**
4. A **Testing** icon will appear in the sidebar — use it to run individual tests

### Switching environments in the Test Explorer

The Test Explorer always uses the environment set in `.vscode/settings.json` (defaults to `lower`).
To run tests against **upper** from the Test Explorer, open `.vscode/settings.json` and change:

```json
{
  "playwright.env": {
    "TEST_ENV": "upper"
  }
}
```

Save the file — VS Code picks it up immediately, no restart needed. Change back to `"lower"` to switch back.

> `.vscode/` is listed in `.gitignore` so this setting stays local and never affects CI.

---

## 3. Project Setup (Local)

### Clone the repository

```bash
git clone https://github.com/marcinrezolve1/brainstudiolower.git
cd brainstudiolower
```

### Install dependencies

```bash
npm install
```

### Install Playwright browsers

```bash
npx playwright install chromium
```

---

## 4. Credentials & Environment Variables

Credentials are **never stored in code or package.json**. Use a local `.env.local` file instead.

### Create `.env.local` in the project root

```
LOWER_USERNAME=your_email@example.com
LOWER_PASSWORD=your_password
UPPER_USERNAME=your_email@example.com
UPPER_PASSWORD=your_password
```

> ⚠️ `.env.local` is listed in `.gitignore` and will never be committed to GitHub.

The `global-setup.ts` file loads this file automatically via `dotenv` when running locally.

### Auth state caching

On first run for each environment, Playwright logs in and saves the session to:

- `playwright/.auth/auth-lower.json`
- `playwright/.auth/auth-upper.json`

These files are also in `.gitignore`. On subsequent local runs, the saved session is reused (no re-login needed).

> **Important**: If you create new areas/collections in the app, delete the corresponding auth file so it re-authenticates with a fresh session:
>
> ```bash
> rm playwright/.auth/auth-upper.json
> ```

---

## 5. Running Tests Locally

### Run all tests (lower environment)

```bash
npm run test:lower
```

### Run all tests (upper environment)

```bash
npm run test:upper
```

### Run a specific test file

```bash
npm run test:lower -- tests/rules/rule-create.spec.ts
npm run test:upper -- tests/rules/rule-create.spec.ts
```

### View HTML test report

```bash
npx playwright show-report
```

### Available npm scripts

| Script                      | Description                             |
| --------------------------- | --------------------------------------- |
| `npm test`                  | Run all tests (uses current `TEST_ENV`) |
| `npm run test:lower`        | Run all tests on lower environment      |
| `npm run test:upper`        | Run all tests on upper environment      |
| `npm run test:lower:search` | Run search tests on lower               |
| `npm run test:upper:search` | Run search tests on upper               |
| `npm run test:search`       | Run search tests on lower **and** upper |

---

## 6. GitHub Repository Setup

### Push an existing project

```bash
git init
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git add .
git commit -m "Initial commit"
git push -u origin main
```

### Add repository secrets (required for GitHub Actions)

1. Go to your repository on GitHub
2. Click **Settings** → **Secrets and variables** → **Actions**
3. Click **New repository secret** and add:

| Secret name     | Value                  |
| --------------- | ---------------------- |
| `TEST_EMAIL`    | your_email@example.com |
| `TEST_PASSWORD` | your_password          |

> These secrets are injected as environment variables during CI runs and are never visible in logs.

---

## 7. GitHub Actions Setup

All workflows are in `.github/workflows/` and triggered manually via **Actions** tab.
Every workflow accepts the same environment input: `lower`, `upper`, or `both`.

### Full-suite and smoke workflows

| Workflow file    | Name             | What it runs               |
| ---------------- | ---------------- | -------------------------- |
| `playwright.yml` | Playwright Tests | All tests in `tests/`      |
| `smoke-test.yml` | Smoke Test       | `tests/smoke.spec.ts` only |

### Per-folder workflows

| Workflow file                    | Test folder                   |
| -------------------------------- | ----------------------------- |
| `area-management-tests.yml`      | `tests/area-management/`      |
| `collection-and-areas-tests.yml` | `tests/collection-and-areas/` |
| `facets-tests.yml`               | `tests/facets/`               |
| `filter-sets-tests.yml`          | `tests/filter-sets/`          |
| `redirects-tests.yml`            | `tests/redirects/`            |
| `rules-tests.yml`                | `tests/rules/`                |
| `site-management-tests.yml`      | `tests/site-management/`      |
| `tag-management-tests.yml`       | `tests/tag-management/`       |
| `user-tests.yml`                 | `tests/user/`                 |
| `zones-tests.yml`                | `tests/zones/`                |

### How to trigger a workflow

1. Go to your repository on GitHub
2. Click the **Actions** tab
3. Select the workflow from the left sidebar
4. Click **Run workflow**
5. Choose the environment (`lower`, `upper`, or `both`)
6. Click **Run workflow**

### Test reports

After each run, HTML reports are uploaded as artifacts named
`<folder>-test-report-<env>` (e.g. `site-management-test-report-upper`).
Download them from the **Summary** page of each workflow run (available for 7 days).

---

## 8. Project Structure

```
brainstudiolower/
├── .env.local                              # Local credentials (NOT committed)
├── .vscode/
│   └── settings.json                       # VS Code local settings (NOT committed)
├── .github/
│   └── workflows/
│       ├── playwright.yml                      # Full test suite workflow
│       ├── smoke-test.yml                      # Smoke test workflow
│       ├── area-management-tests.yml           # Area Management tests
│       ├── collection-and-areas-tests.yml      # Collection & Areas tests
│       ├── facets-tests.yml                    # Facets tests
│       ├── filter-sets-tests.yml               # Filter Sets tests
│       ├── redirects-tests.yml                 # Redirects tests
│       ├── rules-tests.yml                     # Rules tests
│       ├── site-management-tests.yml           # Site Management tests
│       ├── tag-management-tests.yml            # Tag Management tests
│       ├── user-tests.yml                      # User tests
│       └── zones-tests.yml                     # Zones tests
├── config/
│   └── environments.ts                     # Environment URLs and tenant config
├── playwright/
│   └── .auth/
│       ├── auth-lower.json                 # Cached lower session (NOT committed)
│       └── auth-upper.json                 # Cached upper session (NOT committed)
├── playwright.config.ts                    # Playwright configuration
├── tests/
│   ├── global-setup.ts                     # Authentication setup (runs before all tests)
│   ├── smoke.spec.ts                       # Smoke tests
│   ├── fixtures/
│   │   └── auth.ts                         # Auth fixture (handles cookie banner globally)
│   ├── area-management/
│   │   ├── area-management-table.spec.ts               # Table tests
│   │   ├── area-management-table2.spec.ts              # Table tests (cont.)
│   │   ├── area-management-create.spec.ts              # Create area tests
│   │   ├── area-management-create-name-collection.spec.ts  # Name & collection step
│   │   ├── area-management-create-metadata.spec.ts    # Metadata step
│   │   ├── area-management-create-default-site.spec.ts # Default site step
│   │   ├── area-management-edit.spec.ts               # Edit area tests
│   │   ├── area-management-delete.spec.ts             # Delete area tests
│   │   ├── area-management-delete-checkbox.spec.ts    # Delete via checkbox tests
│   │   ├── area-management-delete-checkboxes.spec.ts  # Bulk delete tests
│   │   ├── area-management-duplicate.spec.ts          # Duplicate area tests
│   │   ├── area-management-copy-all-to-area.spec.ts   # Copy-all-to-area tests
│   │   ├── area-management-switch-to-this-area.spec.ts # Switch-to-this-area tests
│   │   └── area-management-view-audit-log.spec.ts     # Audit log tests
│   ├── collection-and-areas/
│   │   ├── collections-and-areas.spec.ts                  # Collection/Area selector tests
│   │   ├── collections-and-areas-apply-button.spec.ts     # APPLY / Set As Default button tests
│   │   └── collections-areas-visibility-across-pages.spec.ts  # Selector visibility across nav
│   ├── rules/
│   │   ├── _discover.spec.ts               # Discovery / exploratory tests
│   │   ├── rule-create.spec.ts             # Rule creation tests
│   │   ├── rule-create-content.spec.ts     # Rule creation – Content tab
│   │   ├── rule-create-rulepreview.spec.ts   # Rule creation – Rule Preview
│   │   ├── rule-create-rulepreview2.spec.ts  # Rule creation – Rule Preview (cont.)
│   │   ├── rule-edit.spec.ts               # Rule editing tests
│   │   ├── rule-delete.spec.ts             # Rule deletion tests (37–42[CC])
│   │   ├── rule-duplicate.spec.ts          # Rule duplication tests (7[CC])
│   │   ├── rule-checkboxes.spec.ts         # Row checkbox / bulk-select tests
│   │   ├── rule-copy-to-area.spec.ts       # Copy rule to area tests
│   │   ├── rule-copyable-to-other-areas.spec.ts  # Cross-area copy tests
│   │   ├── rule-move-above-below.spec.ts   # Rule reordering tests
│   │   ├── rule-view-audit-log.spec.ts     # Audit log tests
│   │   ├── rule-pagination.spec.ts         # Rule table pagination
│   │   ├── rule-pagination2.spec.ts        # Rule table pagination (cont.)
│   │   ├── rule-table.spec.ts              # Rule table tests (44–53[CC])
│   │   ├── rule-table2.spec.ts             # Rule table tests (54–66[CC])
│   │   ├── rule-table-column-filter.spec.ts        # Status filter (67–81[CC])
│   │   ├── rule-table-column-filter2.spec.ts       # Priority filter (82–89[CC])
│   │   ├── rule-table-column-filter3.spec.ts       # Name/Tag filter (90–105[CC])
│   │   ├── rule-table-column-filter4.spec.ts       # Created By / A-B Test filter (106–118[CC])
│   │   ├── rule-table-column-filter5.spec.ts       # Content filter (119–123[CC])
│   │   ├── rule-table-column-filter-date.spec.ts   # Created date & Last Modified filter (124–141[CC])
│   │   └── rule-customize-view.spec.ts             # Customize View drawer (154–165[CC])
│   ├── facets/
│   │   ├── facet-create.spec.ts                    # Facet creation tests
│   │   ├── facet-read.spec.ts                      # Facet read/listing tests
│   │   ├── facet-update.spec.ts                    # Facet update tests
│   │   ├── facet-delete.spec.ts                    # Facet deletion tests
│   │   ├── facet-table.spec.ts                     # Facet table tests
│   │   ├── facet-move-above-below.spec.ts          # Facet reordering tests
│   │   ├── facet-copy-to-area.spec.ts              # Copy facet to area tests
│   │   ├── facet-copyable-to-other-areas.spec.ts   # Cross-area facet copy tests
│   │   └── facet-view-audit-log.spec.ts            # Facet audit log tests
│   ├── filter-sets/
│   │   ├── filter-sets-table.spec.ts               # Filter Sets table tests
│   │   ├── filter-sets-checkboxes.spec.ts          # Row checkbox / bulk-select tests
│   │   ├── filter-sets-edit.spec.ts                # Filter Set edit tests
│   │   ├── filter-sets-delete.spec.ts              # Filter Set deletion tests
│   │   └── filter-sets-view-audit-log.spec.ts      # Filter Set audit log tests
│   ├── site-management/
│   │   ├── site-management-table.spec.ts           # Site Management table tests
│   │   ├── site-management-create.spec.ts          # Create Site tests
│   │   ├── site-management-edit.spec.ts            # Edit Site tests
│   │   └── site-management-delete.spec.ts          # Delete Site tests
│   ├── redirects/
│   │   ├── redirects-table.spec.ts                 # Redirects table tests
│   │   ├── redirects-create.spec.ts                # Redirect creation tests
│   │   ├── redirects-delete.spec.ts                # Redirect deletion tests
│   │   ├── redirects-duplicate.spec.ts             # Redirect duplication tests
│   │   ├── redirects-table-checkboxes.spec.ts      # Row checkbox / bulk-select tests
│   │   ├── redirects-table-copy-to-area.spec.ts    # Copy redirect to area tests
│   │   ├── redirects-threedots.spec.ts             # "..." row menu tests
│   │   └── redirects-threedots-delete.spec.ts      # "..." row menu delete tests
│   ├── tag-management/
│   │   ├── tag-management-table.spec.ts            # Tag Management table tests
│   │   ├── tag-management-create.spec.ts           # Create Tag tests
│   │   ├── tag-management-create-other.spec.ts     # Create Tag tests (cont.)
│   │   ├── tag-management-edit.spec.ts             # Edit Tag tests
│   │   ├── tag-management-delete.spec.ts           # Tag deletion tests
│   │   └── tag-management-audit-log.spec.ts        # Tag audit log tests
│   ├── zones/
│   │   ├── zones-table.spec.ts                     # Zones table tests
│   │   ├── zones-create.spec.ts                    # Zone creation tests
│   │   ├── zones-edit.spec.ts                      # Zone edit tests
│   │   ├── zones-delete.spec.ts                    # Zone deletion tests
│   │   ├── zones-duplicate.spec.ts                 # Zone duplication tests
│   │   ├── zones-copy-to-area.spec.ts              # Copy zone to area tests
│   │   ├── zones-checkboxes.spec.ts                # Row checkbox / bulk-select tests
│   │   ├── zones-connection-to-other-tabs.spec.ts  # Cross-tab connection tests
│   │   └── zones-view-audit-log.spec.ts            # Audit log tests
│   └── user/
│       ├── user.spec.ts                            # User icon / popup behavior (2–5)
│       ├── user-language.spec.ts                   # Language switching tests
│       ├── user-audit-log.spec.ts                  # User audit log tests (16–20)
│       ├── user-release-notes.spec.ts              # Release notes tests (21–24)
│       └── user-logout.spec.ts                     # Logout flow tests
├── package.json
└── tsconfig.json
```

### Test ID reference

| File                                    | Tests                               | IDs         |
| --------------------------------------- | ----------------------------------- | ----------- |
| `rule-duplicate.spec.ts`                | Rule duplication                    | 7[CC]       |
| `rule-delete.spec.ts`                   | Rule deletion                       | 37–42[CC]   |
| `rule-table.spec.ts`                    | Rule table                          | 44–53[CC]   |
| `rule-table2.spec.ts`                   | Rule table (cont.)                  | 54–66[CC]   |
| `rule-table-column-filter.spec.ts`      | Status column filter                | 67–81[CC]   |
| `rule-table-column-filter2.spec.ts`     | Priority column filter              | 82–89[CC]   |
| `rule-table-column-filter3.spec.ts`     | Name / Tag column filter            | 90–105[CC]  |
| `rule-table-column-filter4.spec.ts`     | Created By / A-B Test filter        | 106–118[CC] |
| `rule-table-column-filter5.spec.ts`     | Content column filter               | 119–123[CC] |
| `rule-table-column-filter-date.spec.ts` | Created date & Last Modified filter | 124–141[CC] |
| `rule-customize-view.spec.ts`           | Customize View drawer               | 154–165[CC] |

---

## 9. Environment Details

|                    | Lower                                | Upper                             |
| ------------------ | ------------------------------------ | --------------------------------- |
| **URL**            | https://cc.gbiqa-lo.groupbycloud.com | https://cc.gbiqa.groupbycloud.com |
| **TEST_ENV value** | `lower`                              | `upper`                           |
| **Collection**     | `productsClothing` (default)         | `productsClothing` (default)      |
| **Area**           | `marcinautomation` (default)         | `marcinautomation` (default)      |
| **Tenant**         | `gbiqa`                              | `gbiqa`                           |

### Overriding collection / area locally

Collection and area names are read from `config/environments.ts` via the `getTestTarget()`
helper. They can be overridden per machine via environment variables — useful when a teammate
clones the repo and wants to run the suite against a different collection/area without
editing the code.

Set any of these in `.env.local` (or your shell) before running tests:

| Variable           | Effect                                                 |
| ------------------ | ------------------------------------------------------ |
| `TEST_COLLECTION`  | Override collection for the active env (lower & upper) |
| `TEST_AREA`        | Override area for the active env (lower & upper)       |
| `LOWER_COLLECTION` | Override collection only when `TEST_ENV=lower`         |
| `LOWER_AREA`       | Override area only when `TEST_ENV=lower`               |
| `UPPER_COLLECTION` | Override collection only when `TEST_ENV=upper`         |
| `UPPER_AREA`       | Override area only when `TEST_ENV=upper`               |

Env-specific variables (`LOWER_*` / `UPPER_*`) take precedence over the generic `TEST_*` ones.
If nothing is set, the defaults shown in the table above are used.

Example `.env.local` for a contributor running the lower env against their own collection:

```
LOWER_USERNAME=your_email@example.com
LOWER_PASSWORD=your_password
LOWER_COLLECTION=myCollection
LOWER_AREA=myArea
```

> After changing collection/area, delete the cached auth file so Playwright re-authenticates:
> `rm playwright/.auth/auth-lower.json`

---

## 10. Troubleshooting

### ❌ `Authentication credentials not provided`

- Make sure `.env.local` exists in the project root with correct credentials
- Verify `LOWER_USERNAME`, `LOWER_PASSWORD`, `UPPER_USERNAME`, `UPPER_PASSWORD` are all set

### ❌ Area not found / `No Area Available`

- The area may not be linked to the collection in the app
- The user account may not have permission for that area (verify by logging into the app
  manually as the same user used by tests)
- Or the auth cache is stale — delete the auth file and re-run:
  ```bash
  rm playwright/.auth/auth-upper.json
  npm run test:upper -- tests/rules/rule-create.spec.ts
  ```

> If you've **just** granted the user permission to a new area/collection, the cached
> session still has the old permissions. Always delete the auth file after permission
> changes so the next run logs in fresh.

### ❌ `Select a collection and area to start` (page empty)

- The auth session has no collection/area pre-applied
- Delete the auth file to force a fresh login (see above)

### ❌ GitHub Actions fails with missing credentials

- Check that `TEST_EMAIL` and `TEST_PASSWORD` secrets are set in **Settings → Secrets → Actions**

### ❌ Test passes locally but fails in CI

- CI always re-authenticates (ignores cached auth files) — ensure secrets are correct
- Check the uploaded HTML report artifact for screenshots of the failure
