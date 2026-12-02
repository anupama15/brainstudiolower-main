---
mode: "agent"
description: "Scaffold a new Playwright spec file following project conventions"
---

Create a new spec file for the feature described by the user.

## Rules

- Place the file in the correct feature folder under `tests/` (e.g. `tests/zones/zone-delete.spec.ts`)
- Use this exact import block at the top:
  ```ts
  import { test, expect } from "../fixtures/auth";
  import { Page } from "@playwright/test";
  import { getTestTarget } from "../../config/environments";
  ```
- Define a local `goTo<Feature>(page: Page)` navigation helper at the top of the file — do NOT create shared helpers
- The navigation helper must:
  - Call `getTestTarget()` to get `{ collection, area }`
  - Use the correct URL pattern for the feature (see copilot-instructions.md for the full list)
  - Call `await page.waitForLoadState("networkidle").catch(() => {})` after navigation
  - Call `await page.reload()` then `waitForLoadState` again
  - Include the area dropdown selection pattern if the feature uses an area in its URL
- Wrap tests in `test.describe("<Feature> <Action>", () => { ... })`
- Add `test.setTimeout(90000)` inside the describe block
- Each test name must start with a numeric ID prefix: `"123[CC] Validate that ..."`
- Use locators in this priority order: `data-testid` → `getByRole()` → `:has-text()` → XPath
- Use `await page.waitForTimeout(500)` or `1000` for short waits between UI actions
- Do NOT import from `@playwright/test` for `test`/`expect`
- Do NOT hardcode environment URLs
- Do NOT create page objects or shared utilities

## Area dropdown selection pattern (include when feature URL contains an area)

```ts
const pageContent = await page.content();
if (!pageContent.includes(area)) {
  const areaDropdown = page
    .locator(
      '[data-testid="area-select"], [aria-label*="area" i], [aria-label*="Area" i]',
    )
    .first();
  await areaDropdown.click();
  await page.waitForTimeout(500);
  const searchInput = page.locator('input[placeholder="Search"]').last();
  await searchInput.fill(area);
  await page.waitForTimeout(500);
  await page.getByRole("option", { name: new RegExp(area, "i") }).click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page
    .locator('button:has-text("APPLY"):not([disabled])')
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
}
```

## Exception — Linguistic Controls

Use `area: "Production"` hardcoded instead of `getTestTarget().area`.
