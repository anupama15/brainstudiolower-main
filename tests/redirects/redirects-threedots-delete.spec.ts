import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

const CC_DELETE_REDIRECT = "cc-delete-redirect";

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
  await row.getByRole("button", { name: "More options" }).click();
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

// ─── Delete tests ─────────────────────────────────────────────────────────────

test.describe("Redirects — Three Dots Delete", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await goToRedirects(page);
    await ensureRedirectExists(page, CC_DELETE_REDIRECT);
    await goToRedirects(page);
  });

  test("62 Validate that the user is able to see Delete btn after clicking on '...'", async ({
    page,
  }) => {
    // Search for the redirect so it's visible in the table
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(CC_DELETE_REDIRECT);
    await page.waitForTimeout(800);

    const row = page
      .getByRole("row")
      .filter({ hasText: CC_DELETE_REDIRECT })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });

    // Hover the row and click "..." button to open the context menu
    await row.hover();
    await page.waitForTimeout(300);
    const dotsButton = row.getByRole("button", { name: "More options" });
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // The "Delete" menu item should be visible in the context menu
    const deleteMenuItem = page.getByRole("menuitem", { name: /^delete$/i });
    await expect(deleteMenuItem).toBeVisible({ timeout: 5000 });

    // Close the context menu before cleanup
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Cleanup
    await deleteRedirectByName(page, CC_DELETE_REDIRECT);
  });

  test("63 Validate that the Delete Redirect pop-up window appears after clicking on Delete btn", async ({
    page,
  }) => {
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(CC_DELETE_REDIRECT);
    await page.waitForTimeout(800);

    const row = page
      .getByRole("row")
      .filter({ hasText: CC_DELETE_REDIRECT })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button", { name: "More options" }).click();
    await page.getByRole("menuitem", { name: /^delete$/i }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Close dialog before cleanup
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Cleanup
    await deleteRedirectByName(page, CC_DELETE_REDIRECT);
  });

  test("64 Validate that the Delete Redirect pop-up window has all components", async ({
    page,
  }) => {
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(CC_DELETE_REDIRECT);
    await page.waitForTimeout(800);

    const row = page
      .getByRole("row")
      .filter({ hasText: CC_DELETE_REDIRECT })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });

    // Read the redirect name from the row before opening dialog
    const redirectName = (
      await row.locator('[data-field="name"]').innerText()
    ).trim();

    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button", { name: "More options" }).click();
    await page.getByRole("menuitem", { name: /^delete$/i }).click();

    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });

    // 1. "Delete Redirect" header
    await expect(
      dialog.getByRole("heading", { name: /delete redirect/i }),
    ).toBeVisible({ timeout: 5000 });

    // 2. "Are you sure you want to delete [redirectName]?" text
    await expect(
      dialog.getByText(`Are you sure you want to delete ${redirectName}?`),
    ).toBeVisible({ timeout: 5000 });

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

    // Cleanup
    await deleteRedirectByName(page, CC_DELETE_REDIRECT);
  });

  test("66 Validate that the user is able to click on DELETE btn and this redirect will be deleted", async ({
    page,
  }) => {
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(CC_DELETE_REDIRECT);
    await page.waitForTimeout(800);

    const row = page
      .getByRole("row")
      .filter({ hasText: CC_DELETE_REDIRECT })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button", { name: "More options" }).click();
    await page.getByRole("menuitem", { name: /^delete$/i }).click();

    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });
    await dialog.getByRole("button", { name: /^delete$/i }).click();
    await expect(
      page
        .getByText(`Task "Remove redirect ${CC_DELETE_REDIRECT}" completed!`)
        .first(),
    ).toBeVisible({ timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // The redirect row should be gone from the table
    await expect(
      page.getByRole("row").filter({ hasText: CC_DELETE_REDIRECT }),
    ).toHaveCount(0, { timeout: 10000 });
  });

  test('67 Validate that the user is able to see Task "Remove redirect [redirectName]" completed! text after successful deletion', async ({
    page,
  }) => {
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(CC_DELETE_REDIRECT);
    await page.waitForTimeout(800);

    const row = page
      .getByRole("row")
      .filter({ hasText: CC_DELETE_REDIRECT })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });

    // Read the redirect name from the row for the toast assertion
    const redirectName = (
      await row.locator('[data-field="name"]').innerText()
    ).trim();

    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button", { name: "More options" }).click();
    await page.getByRole("menuitem", { name: /^delete$/i }).click();

    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });
    await dialog.getByRole("button", { name: /^delete$/i }).click();

    // Success toast
    await expect(
      page
        .getByText(`Task "Remove redirect ${redirectName}" completed!`)
        .first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("68 Validate that the user is NOT able to see Deleted Redirect in the table", async ({
    page,
  }) => {
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(CC_DELETE_REDIRECT);
    await page.waitForTimeout(800);

    const row = page
      .getByRole("row")
      .filter({ hasText: CC_DELETE_REDIRECT })
      .first();
    await row.waitFor({ state: "visible", timeout: 10000 });
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button", { name: "More options" }).click();
    await page.getByRole("menuitem", { name: /^delete$/i }).click();

    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });
    await dialog.getByRole("button", { name: /^delete$/i }).click();
    await expect(
      page
        .getByText(`Task "Remove redirect ${CC_DELETE_REDIRECT}" completed!`)
        .first(),
    ).toBeVisible({ timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Search for the deleted redirect — it should not appear in the table
    await searchBox.fill(CC_DELETE_REDIRECT);
    await page.waitForTimeout(800);

    await expect(
      page.getByRole("row").filter({ hasText: CC_DELETE_REDIRECT }),
    ).toHaveCount(0, { timeout: 10000 });
  });
});
