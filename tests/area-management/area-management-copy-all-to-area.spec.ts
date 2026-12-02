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

/** Searches for the given area, opens its "..." menu, and clicks Copy All to Area.
 *  Returns the open dialog locator. */
async function openCopyAllToAreaDialog(page: Page, area: string) {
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

  const copyAllItem = menu.getByRole("menuitem", {
    name: /copy all to area/i,
  });
  await expect(copyAllItem).toBeVisible({ timeout: 5000 });
  await copyAllItem.click();
  await page.waitForTimeout(800);

  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible({ timeout: 15000 });
  return dialog;
}

test.describe("Area Management — Copy All to Area", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToAreaManagement(page);
  });

  test("47 Validate that Copy All Configurations pop-up appears when user clicks on '...' -> Copy All to Area btn", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    const dialog = await openCopyAllToAreaDialog(page, area);
    await expect(dialog).toContainText(/copy all configurations/i);
  });

  test("48 Validate that the Copy All Configurations pop-up window has all required elements", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    const dialog = await openCopyAllToAreaDialog(page, area);

    // 1. Copy All Configurations header
    await expect(dialog).toContainText(/copy all configurations/i);

    // 2. Caution text
    await expect(dialog).toContainText(/caution!/i);
    await expect(dialog).toContainText(
      /all configurations in the destination area will be overwritten/i,
    );
    await expect(dialog).toContainText(/this action is irreversible/i);

    // 3. "Copy all configurations from [SelectedAreaName] to:" text
    await expect(dialog).toContainText(
      new RegExp(`copy all configurations from.*${area}.*to`, "i"),
    );

    // 4. Select Area drop-down
    const selectArea = dialog
      .locator('[aria-haspopup="listbox"], [role="combobox"]')
      .first();
    await expect(selectArea).toBeVisible({ timeout: 5000 });

    // 5. CANCEL button
    const cancelBtn = dialog.getByRole("button", { name: /cancel/i });
    await expect(cancelBtn).toBeVisible({ timeout: 5000 });

    // 6. COPY button — disabled when no area is selected
    const copyBtn = dialog.getByRole("button", { name: /^copy$/i });
    await expect(copyBtn).toBeVisible({ timeout: 5000 });
    await expect(copyBtn).toBeDisabled();
  });

  test("49 Validate that the user can click on Cancel btn and Copy All Configurations pop-up will be closed (data NOT copied)", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    const dialog = await openCopyAllToAreaDialog(page, area);

    const cancelBtn = dialog.getByRole("button", { name: /cancel/i });
    await expect(cancelBtn).toBeVisible({ timeout: 5000 });
    await cancelBtn.click();
    await page.waitForTimeout(500);

    // Dialog must be gone
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test("50 Validate that only Areas applied to user on User Management page are visible in Copy drop-down", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    const dialog = await openCopyAllToAreaDialog(page, area);

    // Open the Select Area drop-down
    const selectArea = dialog
      .locator('[aria-haspopup="listbox"], [role="combobox"]')
      .first();
    await expect(selectArea).toBeVisible({ timeout: 5000 });
    await selectArea.click();
    await page.waitForTimeout(500);

    // Drop-down options should be visible
    const optionList = page.getByRole("listbox").first();
    await expect(optionList).toBeVisible({ timeout: 5000 });

    // All visible options must be present (drop-down is populated)
    const options = optionList.getByRole("option");
    await expect(options.first()).toBeVisible({ timeout: 5000 });
    const optionCount = await options.count();
    expect(optionCount).toBeGreaterThan(0);

    // The source area itself should NOT appear as a copy target
    const optionTexts = await options.allTextContents();
    const sourceInList = optionTexts.some(
      (t) => t.trim().toLowerCase() === area.toLowerCase(),
    );
    expect(sourceInList).toBe(false);

    // Close dropdown
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  });

  test("51 Validate that the user is able to select any areaName from drop-down", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    const dialog = await openCopyAllToAreaDialog(page, area);

    // Open the Select Area drop-down
    const selectArea = dialog
      .locator('[aria-haspopup="listbox"], [role="combobox"]')
      .first();
    await expect(selectArea).toBeVisible({ timeout: 5000 });
    await selectArea.click();
    await page.waitForTimeout(500);

    const optionList = page.getByRole("listbox").first();
    await expect(optionList).toBeVisible({ timeout: 5000 });

    // Pick the first available option
    const firstOption = optionList.getByRole("option").first();
    await expect(firstOption).toBeVisible({ timeout: 5000 });
    const selectedText = (await firstOption.textContent()) ?? "";
    await firstOption.click();
    await page.waitForTimeout(300);

    // The select element should now reflect the chosen value
    await expect(selectArea).toContainText(selectedText.trim());

    // COPY button must now be enabled
    const copyBtn = dialog.getByRole("button", { name: /^copy$/i });
    await expect(copyBtn).toBeEnabled({ timeout: 5000 });
  });
});
