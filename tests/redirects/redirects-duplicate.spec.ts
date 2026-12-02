import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

const CC_DUPLICATE_REDIRECT = "cc-duplicate-redirect";

/** Opens the Redirects list page for the env's collection/area. */
async function goToRedirects(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/redirects/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Ensures a redirect with the given name exists; creates it if missing.
 *  Uses the search box to find it across paginated results. */
async function ensureRedirectExists(page: Page, name: string) {
  await page.waitForLoadState("networkidle").catch(() => {});

  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const found = page.getByRole("row").filter({ hasText: name });
  const alreadyExists = await found
    .first()
    .waitFor({ state: "visible", timeout: 4000 })
    .then(() => true)
    .catch(() => false);
  await searchBox.fill("");
  await page.waitForTimeout(500);
  if (alreadyExists) return;

  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});

  await page.locator('input[name="name"]').fill(name);
  await page.waitForTimeout(200);

  const allInputs = await page.locator("input").all();
  const triggerInput = allInputs[2];
  await triggerInput.click();
  await triggerInput.fill(name);
  await triggerInput.press("Enter");
  await page.waitForTimeout(300);

  await page.locator('input[name="url"]').fill(`/${name}.html`);
  await page.waitForTimeout(200);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL((u) => !/_create/.test(u.toString()), {
    timeout: 20000,
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Deletes a redirect by name if it exists (via "..." → Delete in the context menu). */
async function deleteRedirectByName(page: Page, name: string) {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const row = page.getByRole("row").filter({ hasText: name }).first();
  if ((await row.count()) === 0) {
    await searchBox.fill("");
    await page.waitForTimeout(300);
    return;
  }
  await row.hover();
  await row.locator("button").last().click();
  await page.getByRole("menuitem", { name: /^delete$/i }).click();
  await page.getByRole("button", { name: /^delete$/i }).click();
  await page
    .getByText(/Task "Remove redirects?.*" completed!/)
    .first()
    .waitFor({ state: "visible", timeout: 15000 })
    .catch(() => {});
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);
  await searchBox.fill("");
  await page.waitForTimeout(300);
}

/** Opens the "..." context menu for a redirect found by name (uses search). */
async function openRedirectContextMenu(page: Page, name: string) {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const row = page.getByRole("row").filter({ hasText: name }).first();
  await row.waitFor({ state: "visible", timeout: 10000 });
  await row.hover();
  await page.waitForTimeout(300);
  const dotsButton = row.locator("button").last();
  await dotsButton.waitFor({ state: "visible", timeout: 5000 });
  await dotsButton.click();
}

test.describe("Redirects — Duplicate", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await goToRedirects(page);
    await ensureRedirectExists(page, CC_DUPLICATE_REDIRECT);
  });

  test('26 Validate that the user can duplicate Redirect via clicking on "..." -> Duplicate btn', async ({
    page,
  }) => {
    await openRedirectContextMenu(page, CC_DUPLICATE_REDIRECT);

    const duplicateItem = page.getByRole("menuitem", { name: /duplicate/i });
    await expect(duplicateItem).toBeVisible({ timeout: 5000 });
    await duplicateItem.click();

    // The create form should open in a duplicated state
    await page.waitForURL((u) => /_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});

    const nameInput = page.locator('input[name="name"]').first();
    await expect(nameInput).toBeVisible({ timeout: 10000 });
    // Name is pre-filled with the original name + a _COPY suffix
    const copyName = await nameInput.inputValue();
    expect(copyName).toMatch(/_COPY\d*$/i);

    // Save the duplicate to land back on the list
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForURL((u) => !/_create/.test(u.toString()), {
      timeout: 20000,
    });

    // Cleanup
    await deleteRedirectByName(page, copyName);
  });

  test("28 Validate that the user has same pre-filled fields at opened Redirect create window after clicking on Duplicate button", async ({
    page,
  }) => {
    // Read the original redirect's fields before duplicating
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(CC_DUPLICATE_REDIRECT);
    await page.waitForTimeout(800);
    const originalRow = page
      .getByRole("row")
      .filter({ hasText: CC_DUPLICATE_REDIRECT })
      .first();
    await originalRow.waitFor({ state: "visible", timeout: 10000 });

    // Values set by ensureRedirectExists; confirm the row shows them
    const originalTrigger = CC_DUPLICATE_REDIRECT;
    const originalUrl = `/${CC_DUPLICATE_REDIRECT}.html`;
    await expect(originalRow).toContainText(originalUrl);

    // Open context menu and click Duplicate
    await originalRow.hover();
    await page.waitForTimeout(300);
    await originalRow.locator("button").last().click();
    await page.getByRole("menuitem", { name: /duplicate/i }).click();
    await page.waitForURL((u) => /_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});

    // Name is pre-filled with _COPY suffix
    const nameInput = page.locator('input[name="name"]').first();
    await expect(nameInput).toBeVisible({ timeout: 10000 });
    const copyName = await nameInput.inputValue();
    expect(copyName).toMatch(/_COPY\d*$/i);
    // Base name matches the original
    expect(copyName.replace(/_COPY\d*$/i, "")).toBe(CC_DUPLICATE_REDIRECT);

    // Trigger term is pre-filled (chip / tag visible in the form)
    const triggerChip = page.getByText(originalTrigger, { exact: true });
    await expect(triggerChip).toBeVisible({ timeout: 5000 });

    // URL is pre-filled
    const urlInput = page.locator('input[name="url"]').first();
    await expect(urlInput).toHaveValue(originalUrl, { timeout: 5000 });

    // Save the duplicate so the page navigates away cleanly
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForURL((u) => !/_create/.test(u.toString()), {
      timeout: 20000,
    });

    // Cleanup
    await deleteRedirectByName(page, copyName);
  });

  test('29 Validate that the user is able to see Task "Create redirect" completed! message after successful duplicate', async ({
    page,
  }) => {
    await openRedirectContextMenu(page, CC_DUPLICATE_REDIRECT);

    await page.getByRole("menuitem", { name: /duplicate/i }).click();
    await page.waitForURL((u) => /_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});

    const nameInput = page.locator('input[name="name"]').first();
    await expect(nameInput).toBeVisible({ timeout: 10000 });
    const copyName = await nameInput.inputValue();

    // Submit the duplicate
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForURL((u) => !/_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});

    // Success toast
    await expect(
      page.getByText(/Task "Create redirect" completed!/i),
    ).toBeVisible({ timeout: 10000 });

    // Cleanup
    await deleteRedirectByName(page, copyName);
  });
});
