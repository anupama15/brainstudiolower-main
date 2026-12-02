import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function goToUserManagement(page: Page) {
  await page.goto("/merchandising/users");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

async function goToCreatePage(page: Page) {
  await goToUserManagement(page);
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test.describe("User Management — Create", () => {
  test.setTimeout(90000);

  test("UM-C-01[CC] Validate that the CREATE button navigates to the Create User page", async ({
    page,
  }) => {
    await goToUserManagement(page);

    const createBtn = page.getByRole("link", { name: /create/i }).first();
    await expect(createBtn).toBeVisible({ timeout: 10000 });
    await createBtn.click();

    await page.waitForURL(/_create/, { timeout: 15000 });
    await expect(page).toHaveURL(/_create/);
  });

  test("UM-C-02[CC] Validate that the Create User page shows the correct heading", async ({
    page,
  }) => {
    await goToCreatePage(page);

    await expect(page.getByText(/^create user$/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("UM-C-03[CC] Validate that the Create User page contains all required form fields", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Name field
    await expect(page.locator('input[name="name"]').first()).toBeVisible({
      timeout: 10000,
    });

    // Email field
    await expect(page.locator('input[name="email"]').first()).toBeVisible({
      timeout: 10000,
    });

    // Connection dropdown (only on create, not on edit)
    await expect(
      page
        .locator('[id="user-connection"], [name="connection"], select')
        .first(),
    ).toBeVisible({ timeout: 10000 });

    // Areas section
    await expect(page.getByText(/^areas$/i).first()).toBeVisible({
      timeout: 10000,
    });

    // CANCEL button
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // CREATE button
    await expect(
      page.getByRole("button", { name: /^create$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("UM-C-04[CC] Validate that the CANCEL button on Create User page returns to the user list", async ({
    page,
  }) => {
    await goToCreatePage(page);

    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    await expect(page).toHaveURL(/\/merchandising\/users(?!\/)/, {
      timeout: 10000,
    });
  });

  test("UM-C-05[CC] Validate that the CREATE button is visible and enabled on the Create User page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // On a fresh create page the CREATE button should be visible and enabled
    const createBtn = page.getByRole("button", { name: /^create$/i }).first();
    await expect(createBtn).toBeVisible({ timeout: 10000 });
    await expect(createBtn).toBeEnabled();
  });

  test("UM-C-06[CC] Validate that the Name field shows a validation error when left blank and form is submitted", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Fill email only, leave name empty, attempt to trigger validation
    await page.locator('input[name="email"]').first().fill("test@example.com");
    await page.locator('input[name="name"]').first().click();
    await page.locator('input[name="email"]').first().click(); // blur name
    await page.waitForTimeout(500);

    // A helper text / error message should appear below the Name field
    const nameField = page.locator('input[name="name"]').first();
    const nameWrapper = nameField.locator("..").locator("..");
    const hasError = await nameWrapper
      .locator('[class*="error" i], p[class*="helper"]')
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    // Also accept: CREATE button stays disabled
    const isDisabled = await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .isDisabled()
      .catch(() => false);

    expect(hasError || isDisabled).toBe(true);
  });

  test("UM-C-07[CC] Validate that the Email field shows a validation error for an invalid email format", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const emailInput = page.locator('input[name="email"]').first();
    await emailInput.fill("not-an-email");
    await emailInput.blur();
    await page.waitForTimeout(500);

    // An error or the CREATE button should stay disabled
    const emailWrapper = emailInput.locator("..").locator("..");
    const hasError = await emailWrapper
      .locator('[class*="error" i], p[class*="helper"]')
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    const isDisabled = await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .isDisabled()
      .catch(() => false);

    expect(hasError || isDisabled).toBe(true);
  });

  test("UM-C-08[CC] Validate that the Name field accepts and retains typed text", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const nameInput = page.locator('input[name="name"]').first();
    await nameInput.fill("Test User Name");
    await page.waitForTimeout(200);

    await expect(nameInput).toHaveValue("Test User Name");
  });

  test("UM-C-09[CC] Validate that the Email field accepts and retains typed text", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const emailInput = page.locator('input[name="email"]').first();
    await emailInput.fill("testuser@example.com");
    await page.waitForTimeout(200);

    await expect(emailInput).toHaveValue("testuser@example.com");
  });

  test("UM-C-10[CC] Validate that the Role / Admin toggle section is present on the Create User page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // The admin toggle or role section should be visible
    await expect(page.getByText(/admin|role/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("UM-C-11[CC] Validate that a user can be created, appears in the table, and is cleaned up by deletion", async ({
    page,
  }) => {
    test.setTimeout(120000);

    const timestamp = Date.now();
    const testEmail = `automation-cleanup-${timestamp}@example.com`;
    const testName = `Automation Cleanup ${timestamp}`;

    // ── Step 1: Navigate to the create form ───────────────────────────────
    await goToCreatePage(page);

    // ── Step 2: Select the first available connection ─────────────────────
    const connectionDropdown = page.locator("#user-connection");
    await connectionDropdown.click();
    await page.waitForTimeout(500);
    await page.getByRole("option").first().click();
    await page.waitForTimeout(300);

    // ── Step 3: Fill Name and Email ────────────────────────────────────────
    await page.locator('input[name="name"]').first().fill(testName);
    await page.locator('input[name="email"]').first().fill(testEmail);

    // ── Step 4: Fill password only if the field is visible ────────────────
    const passwordField = page.locator('input[name="password"]').first();
    if (await passwordField.isVisible({ timeout: 2000 }).catch(() => false)) {
      await passwordField.fill("TestPass123!");
    }

    // ── Step 5: Submit the form ────────────────────────────────────────────
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(2000);

    // Should navigate back to the user list
    await expect(page).toHaveURL(/\/merchandising\/users(?!\/)/, {
      timeout: 15000,
    });

    // ── Step 6: Search for the newly created user ──────────────────────────
    const searchInput = page
      .locator(
        'input[type="search"], input[placeholder*="search" i], input[placeholder*="filter" i]',
      )
      .first();
    await searchInput.fill(testEmail);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // ── Step 7: Verify the user row is present ────────────────────────────
    const rows = page.getByRole("grid").getByRole("rowgroup").getByRole("row");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(testEmail).first()).toBeVisible({
      timeout: 5000,
    });

    // ── Step 8: Open the row action menu and click Delete ─────────────────
    const row = rows.first();
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button").last().click({ force: true });
    await page.waitForTimeout(300);

    const deleteMenuItem = page
      .getByRole("menuitem", { name: /^delete$/i })
      .first();
    await expect(deleteMenuItem).toBeVisible({ timeout: 5000 });
    await deleteMenuItem.click();
    await page.waitForTimeout(500);

    // ── Step 9: Confirm the deletion dialog ───────────────────────────────
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // ── Step 10: Verify the user is no longer in the table ────────────────
    await expect(page.getByText(testEmail)).not.toBeVisible({
      timeout: 5000,
    });
  });
});
