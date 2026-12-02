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

function userRows(page: Page) {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test.describe("User Management — Table", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToUserManagement(page);
  });

  test("UM-T-01[CC] Validate that the User Management page loads and shows the page heading", async ({
    page,
  }) => {
    await expect(page.getByText(/^users$/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("UM-T-02[CC] Validate that the User Management table has Email and Name column headers", async ({
    page,
  }) => {
    // Column header: Email
    await expect(
      page.getByRole("columnheader", { name: /email/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // Column header: Name
    await expect(
      page.getByRole("columnheader", { name: /^name$/i }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("UM-T-03[CC] Validate that the User Management table displays at least one user row", async ({
    page,
  }) => {
    const firstRow = userRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
  });

  test("UM-T-04[CC] Validate that the Search input is visible on the User Management page", async ({
    page,
  }) => {
    await expect(
      page.getByRole("textbox", { name: /search/i }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("UM-T-05[CC] Validate that the Search input filters users by name", async ({
    page,
  }) => {
    // Get the email from the first row to use as search term
    const firstRow = userRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    const emailCell = firstRow.getByRole("gridcell").nth(1);
    const email = (await emailCell.innerText()).trim().split("@")[0];

    const searchInput = page.getByRole("textbox", { name: /search/i }).first();
    await searchInput.fill(email);
    await page.waitForTimeout(1000);

    // After filtering, the first row should still match
    await expect(
      userRows(page).first().getByRole("gridcell").nth(1),
    ).toContainText(email, { timeout: 5000 });
  });

  test("UM-T-06[CC] Validate that the Search input clears and restores all rows", async ({
    page,
  }) => {
    const searchInput = page.getByRole("textbox", { name: /search/i }).first();

    // Get the initial row count
    const initialCount = await userRows(page).count();

    // Filter by something specific
    await searchInput.fill("zzzzzzzzz_no_match");
    await page.waitForTimeout(1000);

    // Clear via keyboard and check rows are restored
    await searchInput.fill("");
    await page.waitForTimeout(1000);
    const restoredCount = await userRows(page).count();
    expect(restoredCount).toBeGreaterThanOrEqual(initialCount);
  });

  test("UM-T-07[CC] Validate that the CREATE button is visible on the User Management page", async ({
    page,
  }) => {
    await expect(
      page.getByRole("link", { name: /create/i }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("UM-T-08[CC] Validate that clicking CREATE navigates to the Create User page", async ({
    page,
  }) => {
    await page
      .getByRole("link", { name: /create/i })
      .first()
      .click();
    await page.waitForURL(/_create/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});

    await expect(page.getByText(/create user/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test('UM-T-09[CC] Validate that hovering a row reveals the "..." action button', async ({
    page,
  }) => {
    const firstRow = userRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    await firstRow.hover();
    await page.waitForTimeout(300);

    // The "..." (more options) button should become visible
    await expect(firstRow.getByRole("button").last()).toBeVisible({
      timeout: 5000,
    });
  });

  test('UM-T-10[CC] Validate that the "..." menu contains Edit and View Audit Logs options', async ({
    page,
  }) => {
    const firstRow = userRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    await firstRow.hover();
    await page.waitForTimeout(300);
    await firstRow.getByRole("button").last().click({ force: true });
    await page.waitForTimeout(300);

    await expect(
      page.getByRole("menuitem", { name: /^edit$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("menuitem", { name: /audit log/i }).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("menuitem", { name: /delete/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // Close the menu
    await page.keyboard.press("Escape");
  });

  test("UM-T-11[CC] Validate that row checkboxes are present and selectable", async ({
    page,
  }) => {
    const firstRow = userRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    // Checkbox is the first cell in the row
    const checkbox = firstRow.locator('input[name="select_row"]').first();
    await expect(checkbox).toBeVisible({ timeout: 5000 });
    await checkbox.click();
    await page.waitForTimeout(300);

    // After clicking, the checkbox or row should reflect a selected state
    const isChecked =
      (await checkbox.isChecked().catch(() => false)) ||
      (await firstRow
        .getAttribute("class")
        .then((c) => c?.includes("selected") ?? false)
        .catch(() => false));
    expect(isChecked).toBe(true);
  });

  test("UM-T-12[CC] Validate that clicking on a user row navigates to the Edit User page", async ({
    page,
  }) => {
    const firstRow = userRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    const urlBefore = page.url();
    // Email cell (1st data cell) is clickable
    await firstRow.getByRole("gridcell").nth(1).click();

    await page.waitForFunction(
      (before) => window.location.href !== before,
      urlBefore,
      { timeout: 15000 },
    );
    await page.waitForLoadState("networkidle").catch(() => {});

    await expect(page).toHaveURL(/[?&]id=/, { timeout: 10000 });
  });

  test("UM-T-13[CC] Validate that the Users count indicator is visible", async ({
    page,
  }) => {
    // The tab bar shows an "ALL (N)" counter
    await expect(page.getByText(/^all\s*\(\d+\)$/i).first()).toBeVisible({
      timeout: 10000,
    });
  });
});
