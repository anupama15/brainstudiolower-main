import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Navigates to the Area Management page. */
async function goToAreaManagement(page: Page) {
  await page.goto("/merchandising/areas");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Wait for the table to be ready
  await page
    .getByText(/^loading$/i)
    .first()
    .waitFor({ state: "hidden", timeout: 20000 })
    .catch(() => {});
  await page.waitForTimeout(500);
}

/** Searches for the given area, opens its "..." menu, and clicks Duplicate.
 *  Returns the open dialog locator. */
async function openDuplicateDialog(page: Page, area: string) {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(area);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);

  const areaRow = page
    .locator("table tbody tr")
    .filter({ hasText: area })
    .first();
  await expect(areaRow).toBeVisible({ timeout: 10000 });

  const moreBtn = areaRow.locator(
    ".MuiTableCell-alignRight .MuiBox-root .MuiButtonBase-root",
  );
  await expect(moreBtn).toBeVisible({ timeout: 5000 });
  await moreBtn.click();
  await page.waitForTimeout(400);

  const menu = page.getByRole("menu").first();
  await expect(menu).toBeVisible({ timeout: 5000 });

  const duplicateItem = menu.getByRole("menuitem", { name: /duplicate/i });
  await expect(duplicateItem).toBeVisible({ timeout: 5000 });
  await duplicateItem.click();
  await page.waitForTimeout(500);

  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible({ timeout: 10000 });
  return dialog;
}

test.describe("Area Management — Duplicate", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToAreaManagement(page);
  });

  test("34 Validate that Duplicate [areaName] pop-up appears when user clicks on '...' -> Duplicate btn", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    const dialog = await openDuplicateDialog(page, area);
    await expect(dialog).toContainText(new RegExp(`duplicate.*${area}`, "i"));
  });

  test("35 Validate that the Duplicate [areaName] pop-up has: header, Area Name input, helper text, CANCEL and CREATE btns", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    const dialog = await openDuplicateDialog(page, area);

    // 1. Duplicate [areaName] header
    await expect(dialog).toContainText(new RegExp(`duplicate.*${area}`, "i"));

    // 2. Area Name (required) label / placeholder
    await expect(dialog).toContainText(/area name/i);

    // 3. Helper text under the input field
    await expect(dialog).toContainText(
      /must contain only letters.*minimal length.*4/i,
    );

    // 4. CANCEL button
    const cancelBtn = dialog.getByRole("button", { name: /cancel/i });
    await expect(cancelBtn).toBeVisible({ timeout: 5000 });

    // 5. CREATE button
    const createBtn = dialog.getByRole("button", { name: /create/i });
    await expect(createBtn).toBeVisible({ timeout: 5000 });
  });

  test("36 Validate that the user can click on Cancel btn and Duplicate [areaName] pop-up will be closed (no Area created)", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    const dialog = await openDuplicateDialog(page, area);

    // Click Cancel
    const cancelBtn = dialog.getByRole("button", { name: /cancel/i });
    await expect(cancelBtn).toBeVisible({ timeout: 5000 });
    await cancelBtn.click();
    await page.waitForTimeout(500);

    // Dialog must be gone
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test("37 Validate that Create btn is disabled if Name field validation fails", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    const dialog = await openDuplicateDialog(page, area);

    const nameInput = dialog.getByRole("textbox").first();
    const createBtn = dialog.getByRole("button", { name: /create/i });

    // Empty field — CREATE should be disabled
    await nameInput.fill("");
    await page.waitForTimeout(300);
    await expect(createBtn).toBeDisabled({ timeout: 5000 });

    // Too short (< 4 chars) — still disabled
    await nameInput.fill("ab");
    await page.waitForTimeout(300);
    await expect(createBtn).toBeDisabled({ timeout: 5000 });

    // Contains digits — still disabled
    await nameInput.fill("area123");
    await page.waitForTimeout(300);
    await expect(createBtn).toBeDisabled({ timeout: 5000 });
  });

  test("38 Validate that Area is NOT created after trying to duplicate an area with existing Area Name (in current Area)", async ({
    page,
  }) => {
    const { area } = getTestTarget();

    // Record total count from the ALL tab (unaffected by search filters)
    const allTabText =
      (await page.getByRole("tab", { name: /all/i }).first().textContent()) ??
      "";
    const countBefore = Number(allTabText.match(/(\d+)/)?.[1] ?? 0);

    const dialog = await openDuplicateDialog(page, area);

    // Type the already-existing area name
    const nameInput = dialog.getByRole("textbox").first();
    await nameInput.fill(area);
    await page.waitForTimeout(300);

    const createBtn = dialog.getByRole("button", { name: /create/i });

    if (await createBtn.isDisabled()) {
      // Validation blocked submission — pass
    } else {
      await createBtn.click();
      await page.waitForTimeout(1000);

      // Expect a toast / snackbar error on the page
      const toast = page
        .locator(
          ".MuiSnackbar-root, .MuiAlert-root, [role='alert'], [role='status']",
        )
        .first();
      await expect(toast).toBeVisible({ timeout: 5000 });
    }

    // Close dialog if still open
    const cancelBtn = dialog.getByRole("button", { name: /cancel/i });
    if (await cancelBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await cancelBtn.click();
      await page.waitForTimeout(500);
    }

    // Clear search so the ALL tab reflects the real total
    const clearBtn = page
      .locator(".MuiInputBase-root")
      .locator(".icon-wrapper-class:not(.search-icon)")
      .first();
    if (await clearBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await clearBtn.click();
      await page.waitForTimeout(500);
    }

    // Total area count must not have increased
    const allTabTextAfter =
      (await page.getByRole("tab", { name: /all/i }).first().textContent()) ??
      "";
    const countAfter = Number(allTabTextAfter.match(/(\d+)/)?.[1] ?? 0);
    expect(countAfter).toBe(countBefore);
  });
});
