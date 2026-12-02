import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

const CC_DELETE_CHECKBOX_REDIRECT = "cc-delete-checkbox-redirect";
const CC_DELETE_MULTI_1 = "cc-delete-multi-redirect-1";
const CC_DELETE_MULTI_2 = "cc-delete-multi-redirect-2";

/** Opens the Redirects list page for the env's collection/area. */
async function goToRedirects(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/redirects/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Ensures a redirect with the given name exists; creates it if missing. */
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

// ─── Delete via checkbox tests ────────────────────────────────────────────────

test.describe("Redirects — Delete via Checkbox", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await goToRedirects(page);
    await ensureRedirectExists(page, CC_DELETE_CHECKBOX_REDIRECT);
    await goToRedirects(page);
  });

  test("69 Validate that the Delete redirect pop-up window appears after clicking on DELETE button which appears after clicking on the one checkbox", async ({
    page,
  }) => {
    // Search for the redirect so it's the only visible row
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(CC_DELETE_CHECKBOX_REDIRECT);
    await page.waitForTimeout(800);

    const row = page
      .getByRole("row")
      .filter({ hasText: CC_DELETE_CHECKBOX_REDIRECT })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });

    // Click the row's checkbox to select it — the toolbar DELETE button should appear
    const rowCheckbox = row.getByRole("checkbox");
    await rowCheckbox.click();
    await page.waitForTimeout(300);

    const deleteBtn = page.getByRole("button", { name: /delete/i }).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });

    // Click the toolbar DELETE button to open the confirmation dialog
    await deleteBtn.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Close the dialog before cleanup
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Deselect the checkbox
    await rowCheckbox.click();
    await page.waitForTimeout(300);

    // Cleanup
    await deleteRedirectByName(page, CC_DELETE_CHECKBOX_REDIRECT);
  });

  test("70 Validate that the user is able to click on DELETE btn and this redirect will be deleted (after doing that via checkboxes selection)", async ({
    page,
  }) => {
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(CC_DELETE_CHECKBOX_REDIRECT);
    await page.waitForTimeout(800);

    const row = page
      .getByRole("row")
      .filter({ hasText: CC_DELETE_CHECKBOX_REDIRECT })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });

    // Select the row checkbox, click toolbar DELETE, confirm in dialog
    await row.getByRole("checkbox").click();
    await page.waitForTimeout(300);

    const deleteBtn = page.getByRole("button", { name: /delete/i }).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });
    await dialog.getByRole("button", { name: /^delete$/i }).click();
    await expect(
      page.getByText(/Task "Remove redirects?.*" completed!/).first(),
    ).toBeVisible({ timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // The redirect row should be gone from the table
    await expect(
      page.getByRole("row").filter({ hasText: CC_DELETE_CHECKBOX_REDIRECT }),
    ).toHaveCount(0, { timeout: 10000 });
  });

  test('71 Validate that the user is able to see Task "Remove redirect [redirectName]" completed! text after successful deletion', async ({
    page,
  }) => {
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(CC_DELETE_CHECKBOX_REDIRECT);
    await page.waitForTimeout(800);

    const row = page
      .getByRole("row")
      .filter({ hasText: CC_DELETE_CHECKBOX_REDIRECT })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });

    const redirectName = CC_DELETE_CHECKBOX_REDIRECT;

    // Select the row checkbox, click toolbar DELETE, confirm in dialog
    await row.getByRole("checkbox").click();
    await page.waitForTimeout(300);

    const deleteBtn = page.getByRole("button", { name: /delete/i }).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });
    await dialog.getByRole("button", { name: /^delete$/i }).click();

    // Checkbox deletion goes through bulk remove, so the app shows the plural toast
    await expect(
      page
        .getByText(
          new RegExp(
            `Task "Remove (redirects|redirect ${redirectName})" completed!`,
          ),
        )
        .first(),
    ).toBeVisible({ timeout: 15000 });
  });

  test("72 Validate that the user is NOT able to see Deleted Redirect in the table after deleting that Redirect via one checkbox deletion", async ({
    page,
  }) => {
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(CC_DELETE_CHECKBOX_REDIRECT);
    await page.waitForTimeout(800);

    const row = page
      .getByRole("row")
      .filter({ hasText: CC_DELETE_CHECKBOX_REDIRECT })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });

    // Select the row checkbox, click toolbar DELETE, confirm in dialog
    await row.getByRole("checkbox").click();
    await page.waitForTimeout(300);

    const deleteBtn = page.getByRole("button", { name: /delete/i }).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });
    await dialog.getByRole("button", { name: /^delete$/i }).click();
    await expect(
      page.getByText(/Task "Remove redirects?.*" completed!/).first(),
    ).toBeVisible({ timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Search for the deleted redirect — it should not appear in the table
    await searchBox.fill(CC_DELETE_CHECKBOX_REDIRECT);
    await page.waitForTimeout(800);

    await expect(
      page.getByRole("row").filter({ hasText: CC_DELETE_CHECKBOX_REDIRECT }),
    ).toHaveCount(0, { timeout: 10000 });
  });
});

// ─── Delete via multiple checkboxes tests ─────────────────────────────────────

test.describe("Redirects — Delete via Multiple Checkboxes", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await goToRedirects(page);
    await ensureRedirectExists(page, CC_DELETE_MULTI_1);
    await goToRedirects(page);
    await ensureRedirectExists(page, CC_DELETE_MULTI_2);
    await goToRedirects(page);
  });

  /** Searches for "cc-delete-multi-redirect" to filter to only the 2 test rows,
   *  then selects all visible rows via the header checkbox.
   *  Returns the number of rows selected. */
  async function selectAllMultiRows(page: Parameters<typeof goToRedirects>[0]) {
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill("cc-delete-multi-redirect");
    await page.waitForTimeout(800);

    const rows = page.getByRole("row").filter({
      hasText: /cc-delete-multi-redirect/,
    });
    await rows.first().waitFor({ state: "visible", timeout: 10000 });
    const count = await rows.count();

    // Click header checkbox to select all visible rows
    const headerCheckbox = page
      .getByRole("checkbox", { name: /select all rows/i })
      .first();
    await headerCheckbox.click();
    await page.waitForTimeout(300);

    return count;
  }

  test("73 Validate that the Delete Redirect pop-up window appears after clicking on DELETE button which appears after clicking on the checkboxes (all/ >1)", async ({
    page,
  }) => {
    const selectedCount = await selectAllMultiRows(page);
    expect(selectedCount).toBeGreaterThanOrEqual(2);

    const deleteBtn = page.getByRole("button", { name: /delete/i }).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Close dialog before cleanup
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Deselect all via header checkbox
    const headerCheckbox = page
      .getByRole("checkbox", { name: /select all rows/i })
      .first();
    await headerCheckbox.click();
    await page.waitForTimeout(300);

    // Cleanup
    await deleteRedirectByName(page, CC_DELETE_MULTI_1);
    await deleteRedirectByName(page, CC_DELETE_MULTI_2);
  });

  test("74 Validate that the Delete Redirect pop-up window has all components (multi-select)", async ({
    page,
  }) => {
    const selectedCount = await selectAllMultiRows(page);
    expect(selectedCount).toBeGreaterThanOrEqual(2);

    const deleteBtn = page.getByRole("button", { name: /delete/i }).first();
    await deleteBtn.click();

    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });

    // 1. "Delete Redirect" header
    await expect(
      dialog.getByRole("heading", { name: /delete redirect/i }),
    ).toBeVisible({ timeout: 5000 });

    // 2. "Are you sure you want to delete <name1>, <name2>?" text
    const confirmText = dialog.getByText(/Are you sure you want to delete/i);
    await expect(confirmText).toBeVisible({ timeout: 5000 });
    await expect(dialog).toContainText(CC_DELETE_MULTI_1);
    await expect(dialog).toContainText(CC_DELETE_MULTI_2);

    // 3. CANCEL button
    await expect(dialog.getByRole("button", { name: /^cancel$/i })).toBeVisible(
      { timeout: 5000 },
    );

    // 4. DELETE button
    await expect(dialog.getByRole("button", { name: /^delete$/i })).toBeVisible(
      { timeout: 5000 },
    );

    // Close dialog before cleanup
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    const headerCheckbox = page
      .getByRole("checkbox", { name: /select all rows/i })
      .first();
    await headerCheckbox.click();
    await page.waitForTimeout(300);

    // Cleanup
    await deleteRedirectByName(page, CC_DELETE_MULTI_1);
    await deleteRedirectByName(page, CC_DELETE_MULTI_2);
  });

  test("76 Validate that the user is able to click on DELETE btn and ALL selected Redirects will be deleted", async ({
    page,
  }) => {
    const selectedCount = await selectAllMultiRows(page);
    expect(selectedCount).toBeGreaterThanOrEqual(2);

    const deleteBtn = page.getByRole("button", { name: /delete/i }).first();
    await deleteBtn.click();

    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });
    await dialog.getByRole("button", { name: /^delete$/i }).click();
    await expect(
      page.getByText(/Task "Remove redirects" completed!/i).first(),
    ).toBeVisible({ timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Both test redirects should be gone
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill("cc-delete-multi-redirect");
    await page.waitForTimeout(800);

    await expect(
      page.getByRole("row").filter({ hasText: /cc-delete-multi-redirect/ }),
    ).toHaveCount(0, { timeout: 10000 });
  });

  test('77 Validate that the user is able to see Task "Remove redirects" completed! text after successful deletion', async ({
    page,
  }) => {
    const selectedCount = await selectAllMultiRows(page);
    expect(selectedCount).toBeGreaterThanOrEqual(2);

    const deleteBtn = page.getByRole("button", { name: /delete/i }).first();
    await deleteBtn.click();

    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });
    await dialog.getByRole("button", { name: /^delete$/i }).click();

    // Success toast for bulk deletion
    await expect(
      page.getByText(/Task "Remove redirects" completed!/i).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("78 Validate that the user is NOT able to see all Deleted Redirects in the table after deleting that Redirect via several checkbox deletion", async ({
    page,
  }) => {
    const selectedCount = await selectAllMultiRows(page);
    expect(selectedCount).toBeGreaterThanOrEqual(2);

    const deleteBtn = page.getByRole("button", { name: /delete/i }).first();
    await deleteBtn.click();

    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });
    await dialog.getByRole("button", { name: /^delete$/i }).click();
    await expect(
      page.getByText(/Task "Remove redirects" completed!/i).first(),
    ).toBeVisible({ timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Search for both deleted redirects — neither should appear in the table
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();

    await searchBox.fill(CC_DELETE_MULTI_1);
    await page.waitForTimeout(800);
    await expect(
      page.getByRole("row").filter({ hasText: CC_DELETE_MULTI_1 }),
    ).toHaveCount(0, { timeout: 10000 });

    await searchBox.fill(CC_DELETE_MULTI_2);
    await page.waitForTimeout(800);
    await expect(
      page.getByRole("row").filter({ hasText: CC_DELETE_MULTI_2 }),
    ).toHaveCount(0, { timeout: 10000 });
  });
});
