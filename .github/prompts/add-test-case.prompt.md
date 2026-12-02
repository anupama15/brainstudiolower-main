---
mode: "agent"
description: "Add a new test case to an existing spec file following project conventions"
---

Add one or more new `test()` blocks to an existing spec file as described by the user.

## Rules

- Read the target spec file first to understand its existing structure, helpers, and describe block
- Place the new test inside the existing `test.describe(...)` block
- Test name must start with a numeric ID prefix: `"123[CC] Validate that ..."`
- Reuse the existing local navigation helper (e.g. `goToFacets`, `goToRules`) — do not create new ones
- Use locators in this priority order: `data-testid` → `getByRole()` → `:has-text()` → XPath
- Use `await page.waitForTimeout(500)` or `1000` for short waits between UI actions
- Use `await page.waitForLoadState("networkidle").catch(() => {})` after navigation or heavy UI operations
- Do NOT import anything new unless strictly necessary
- Do NOT add retries inside the test body
- Do NOT modify existing tests

## Structure of a test case

```ts
test("123[CC] Validate that the user is able to ...", async ({ page }) => {
  // Step 1: Navigate
  await goTo<Feature>(page);

  // Step 2: Perform action
  // ...

  // Step 3: Assert
  await expect(...).toBeVisible({ timeout: 40000 });
});
```

Ask the user for the test ID number, the feature/behaviour to test, and the expected outcome if not already provided.
