# Copilot Instructions — GroupBy Command Center Automation Suite

## Project Overview

This is a **Playwright + TypeScript** end-to-end test suite for the **GroupBy Command Center** application (S4R).
The app under test is a merchandising configuration tool at `https://cc.gbiqa-lo.groupbycloud.com` (lower) and `https://cc.gbiqa.groupbycloud.com` (upper).
Source code of the app being tested is available in `project-source/` for reference and analysis only — do not modify it.

---

## Environments

| Name  | `TEST_ENV` value | Base URL                               |
| ----- | ---------------- | -------------------------------------- |
| Lower | `lower`          | `https://cc.gbiqa-lo.groupbycloud.com` |
| Upper | `upper`          | `https://cc.gbiqa.groupbycloud.com`    |

- Default environment is `lower` when `TEST_ENV` is not set.
- Run tests with: `npm run test:lower` or `npm run test:upper`.
- Environment config lives in `config/environments.ts`. Use `getTestTarget()` to get `{ collection, area }` in tests.
- Default collection: `productsClothing`. Default area: `marcinautomation`.
- **Exception**: Linguistic Controls tests use `area: "Production"` (hardcoded, not from `getTestTarget()`).

---

## Auth & Fixtures

- Authentication is handled by `playwright/auth-setup.ts`. It saves session state to `playwright/.auth/auth-lower.json` or `auth-upper.json`.
- All tests import `test` and `expect` from `tests/fixtures/auth.ts` — **not** from `@playwright/test` directly.
- The `auth` fixture automatically:
  - Handles the cookie consent banner via `addLocatorHandler`.
  - Navigates to `/merchandising` before each test.

```ts
// Always use this import in tests:
import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";
```

---

## Test Structure

```
tests/
  fixtures/auth.ts              ← custom test fixture (always import from here)
  smoke.spec.ts
  area-management/              ← feature folder
  collection-and-areas/
  facets/
  filter-sets/
  home-page/
  linguistic-controls/
  redirects/
  rules/
  site-management/
  tag-management/
  user/
  zones/
```

- One spec file per feature/behaviour (e.g. `facet-create.spec.ts`, `facet-delete.spec.ts`).
- There are no shared page objects or helper classes — navigation and action helpers are local async functions defined at the top of each spec file.

---

## Conventions & Patterns

### Test naming

Test names carry an ID prefix matching Jira/test-case IDs:

```ts
test("59[CC] Validate that the user is able to click on CREATE button", ...)
```

### Navigation helpers

Each spec defines a local `goTo<Feature>` function:

```ts
async function goToFacets(page: Page) {
  const { collection, area } = getTestTarget();
  await page.goto(`/merchandising/navigations/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  // ... area dropdown selection logic if needed
}
```

### URL patterns for features

| Feature             | URL pattern                                             |
| ------------------- | ------------------------------------------------------- |
| Facets              | `/merchandising/navigations/{collection}/{area}`        |
| Rules               | `/merchandising/rules/{collection}/{area}`              |
| Area Management     | `/merchandising/areas/{collection}`                     |
| Linguistic Controls | `/merchandising/linguisticControls/{collection}/{area}` |
| Zones               | `/merchandising/zones/{collection}/{area}`              |
| Filter Sets         | `/merchandising/filterSets/{collection}/{area}`         |
| Redirects           | `/merchandising/redirects/{collection}/{area}`          |

### Timeouts

- Default Playwright timeout: `45000ms`
- Long-running tests override with: `test.setTimeout(90000);`
- Always use `await page.waitForLoadState("networkidle").catch(() => {})` (swallowed errors are intentional for flaky network states)
- Short waits between UI actions: `await page.waitForTimeout(500)` or `1000`

### Area dropdown selection pattern

When navigating to a feature page, always verify the correct area is selected. If not:

```ts
const areaDropdown = page
  .locator('[data-testid="area-select"], [aria-label*="area" i]')
  .first();
await areaDropdown.click();
const searchInput = page.locator('input[placeholder="Search"]').last();
await searchInput.fill(area);
await page.getByRole("option", { name: new RegExp(area, "i") }).click();
await page.locator('button:has-text("APPLY"):not([disabled])').first().click();
```

### Locator preference order

1. `data-testid` attributes (most stable)
2. `getByRole()` with accessible name
3. CSS selectors with `:has-text()`
4. Last resort: XPath

---

## Playwright Config (`playwright.config.ts`)

- `testDir`: `./tests`
- `fullyParallel`: true (but `workers: 1`, so effectively sequential)
- `retries`: 0 locally, 2 on CI
- `reporter`: `html` — reports go to `playwright-report/`
- Single browser: Chromium (Desktop Chrome)
- `storageState` is loaded from the auth file if it exists

---

## What to Avoid

- Never import `test`/`expect` from `@playwright/test` directly in spec files.
- Never hardcode environment URLs in tests — use `getTestTarget()` or `getEnvironmentConfig()`.
- Do not create page objects or shared utility files unless explicitly asked.
- Do not add retries inside test bodies — rely on Playwright's built-in retry mechanism.
- The `project-source/` directory is read-only reference material — do not write tests that import from it.
