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

/** Opens the "..." action menu for the first row (that is NOT the current user).
 *  The current logged-in user does not have a Delete option, so we look for
 *  a row whose menu includes Delete. */
async function openDeletableRowMenu(page: Page) {
  const rows = userRows(page);
  const count = await rows.count();

  for (let i = 0; i < count; i++) {
    const row = rows.nth(i);
    await row.hover();
    await page.waitForTimeout(200);
    await row.getByRole("button").last().click({ force: true });
    await page.waitForTimeout(300);

    const deleteItem = page
      .getByRole("menuitem", { name: /^delete$/i })
      .first();
    const visible = await deleteItem
      .isVisible({ timeout: 1000 })
      .catch(() => false);
    if (visible && !(await deleteItem.isDisabled())) return; // menu is open with Delete enabled

    // This row is the current user — close and try next
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
  }
  throw new Error("No deletable user row found in the table");
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test.describe("User Management — Delete", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToUserManagement(page);
  });

  test('UM-D-01[CC] Validate that the "..." menu shows a Delete option for other users', async ({
    page,
  }) => {
    await openDeletableRowMenu(page);

    await expect(
      page.getByRole("menuitem", { name: /^delete$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    await page.keyboard.press("Escape");
  });

  test("UM-D-02[CC] Validate that clicking Delete opens a confirmation dialog", async ({
    page,
  }) => {
    await openDeletableRowMenu(page);
    await page
      .getByRole("menuitem", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    await expect(page.getByRole("dialog")).toBeVisible({ timeout: 10000 });
  });

  test("UM-D-03[CC] Validate that the delete confirmation dialog has the correct title", async ({
    page,
  }) => {
    await openDeletableRowMenu(page);
    await page
      .getByRole("menuitem", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10000 });

    // Title should reference "Delete User" or similar
    await expect(dialog.getByText(/delete user/i).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("UM-D-04[CC] Validate that the delete confirmation dialog shows the user's name", async ({
    page,
  }) => {
    // Capture the name from the first deletable row before opening menu
    const rows = userRows(page);
    const count = await rows.count();
    let userName = "";

    for (let i = 0; i < count; i++) {
      const row = rows.nth(i);
      await row.hover();
      await page.waitForTimeout(200);
      await row.getByRole("button").last().click({ force: true });
      await page.waitForTimeout(300);

      const deleteItem = page
        .getByRole("menuitem", { name: /^delete$/i })
        .first();
      if (
        (await deleteItem.isVisible({ timeout: 1000 }).catch(() => false)) &&
        !(await deleteItem.isDisabled())
      ) {
        // Read the Name cell (index 2) before the dialog opens
        await page.keyboard.press("Escape");
        await page.waitForTimeout(200);
        userName = (await row.getByRole("gridcell").nth(2).innerText()).trim();

        // Reopen the menu and click delete
        await row.hover();
        await page.waitForTimeout(200);
        await row.getByRole("button").last().click({ force: true });
        await page.waitForTimeout(300);
        await deleteItem.click();
        break;
      }
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);
    }

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10000 });

    if (userName) {
      await expect(dialog).toContainText(userName, { timeout: 5000 });
    }
  });

  test("UM-D-05[CC] Validate that the delete confirmation dialog has a CANCEL button that closes the dialog", async ({
    page,
  }) => {
    await openDeletableRowMenu(page);
    await page
      .getByRole("menuitem", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10000 });

    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test("UM-D-06[CC] Validate that the delete confirmation dialog has a DELETE button", async ({
    page,
  }) => {
    await openDeletableRowMenu(page);
    await page
      .getByRole("menuitem", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10000 });

    await expect(
      dialog.getByRole("button", { name: /^delete$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // Close without deleting
    await page.keyboard.press("Escape");
  });

  test("UM-D-07[CC] Validate that the current logged-in user does NOT have a Delete option in their row menu", async ({
    page,
  }) => {
    // Use the search box to locate the current user regardless of pagination
    const currentUserEmail = "marcin1@gmail.com";
    const searchInput = page
      .locator(
        'input[type="search"], input[placeholder*="search" i], input[placeholder*="filter" i]',
      )
      .first();
    await searchInput.fill(currentUserEmail);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    const rows = userRows(page);
    const count = await rows.count();

    if (count === 0) {
      test.skip(true, "Current user row not found in table after search");
      return;
    }

    const row = rows.first();
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button").last().click({ force: true });
    await page.waitForTimeout(300);

    const deleteItem = page
      .getByRole("menuitem", { name: /^delete$/i })
      .first();
    // Delete is either not rendered or rendered disabled for the current user
    if (await deleteItem.isVisible({ timeout: 3000 }).catch(() => false)) {
      await expect(deleteItem).toBeDisabled();
    }

    await page.keyboard.press("Escape");
  });

  test("UM-D-08[CC] Validate that selecting multiple rows shows the Bulk Actions menu", async ({
    page,
  }) => {
    const rows = userRows(page);
    const count = await rows.count();

    if (count < 2) {
      test.skip(true, "Need at least 2 users for bulk selection test");
    }

    // Select first two rows via their checkboxes
    for (let i = 0; i < 2; i++) {
      const checkbox = rows.nth(i).locator('input[name="select_row"]').first();
      await checkbox.click();
      await page.waitForTimeout(200);
    }

    // A bulk actions toolbar should appear
    await expect(page.getByText(/selected/i).first()).toBeVisible({
      timeout: 5000,
    });
  });
});
