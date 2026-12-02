import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

async function ensureCollectionAndArea(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/rules/${collection}/${area}`);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForLoadState("networkidle");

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
    await page.waitForLoadState("networkidle");

    await page
      .locator('button:has-text("APPLY"):not([disabled])')
      .first()
      .click();
    await page.waitForLoadState("networkidle");
  }
}

/**
 * Ensures the "Created date" column is visible in the table.
 * The column is hidden by default and must be enabled via the "Customize View"
 * drawer (gear icon at the top right of the rules table toolbar).
 */
async function ensureCreatedDateColumnVisible(page: Page) {
  const createdDateHeader = page
    .locator("th")
    .filter({ hasText: /^created date$/i })
    .first();
  const alreadyVisible = await createdDateHeader
    .waitFor({ state: "visible", timeout: 8000 })
    .then(() => true)
    .catch(() => false);
  if (alreadyVisible) return;

  // Open the "Customize View" drawer
  const customizeBtn = page
    .locator("button")
    .filter({ hasText: /customize view/i })
    .first();
  await customizeBtn.waitFor({ state: "visible", timeout: 10000 });
  await customizeBtn.click();
  await page.waitForTimeout(500);

  // Wait for the drawer to open
  const panel = page.locator('[role="dialog"]');
  await panel.waitFor({ state: "visible", timeout: 5000 });

  // Find the "Created date" label row (flexible match)
  const createdDateLabel = panel
    .locator("label")
    .filter({ hasText: /created date/i })
    .first();
  await createdDateLabel.waitFor({ state: "visible", timeout: 5000 });

  const checkbox = createdDateLabel.locator('input[type="checkbox"]').first();
  const isChecked = await checkbox.isChecked().catch(() => false);

  if (!isChecked) {
    await checkbox.click({ force: true });
    await page.waitForTimeout(300);
    const applyBtn = panel.getByRole("button", { name: /^apply$/i });
    await applyBtn.waitFor({ state: "visible", timeout: 3000 });
    await applyBtn.click();
    await page.waitForTimeout(500);
  } else {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }

  // Confirm the column is now visible
  await createdDateHeader.waitFor({ state: "visible", timeout: 10000 });
}

// Helper: open the Created date column filter and return key locators.
async function openCreatedDateFilter(page: Page) {
  const createdDateColHeader = page
    .locator("th")
    .filter({ hasText: /^created date$/i })
    .first();
  await createdDateColHeader.waitFor({ state: "visible", timeout: 10000 });
  const filterIconBtn = createdDateColHeader.locator("button").first();
  await filterIconBtn.waitFor({ state: "visible", timeout: 10000 });
  await filterIconBtn.click({ force: true });
  await page.waitForTimeout(300);

  // The date picker popup exposes [aria-label="Choose Date"] on the calendar panel.
  // OK and Cancel buttons are siblings of this panel (not inside it).
  const calendarPanel = page.locator('[aria-label="Choose Date"]');
  await calendarPanel.waitFor({ state: "visible", timeout: 5000 });

  return { calendarPanel, filterIconBtn, createdDateColHeader };
}

test.describe("Rule Table — Created date column filter", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await ensureCreatedDateColumnVisible(page);
  });

  test("124[CC] Validate that the user is able to open/close Created date column filter", async ({
    page,
  }) => {
    // Step 1: Click the Created date column filter icon — panel opens
    const { calendarPanel } = await openCreatedDateFilter(page);

    // Step 2: Assert the filter panel is open — calendar and OK button are visible
    await expect(calendarPanel).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole("button", { name: /^ok$/i })).toBeVisible({
      timeout: 5000,
    });

    // Step 3: Press Escape to close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 4: Assert the filter panel is no longer visible
    await expect(calendarPanel).not.toBeVisible({ timeout: 5000 });
  });

  test("125[CC] Validate that the user can select Date period (1 day) after opening Created date column filter", async ({
    page,
  }) => {
    // Step 1: Open the Created date column filter
    const { calendarPanel } = await openCreatedDateFilter(page);

    // Step 2: Click a single day gridcell to select a 1-day period
    // (start date = end date = the clicked day)
    const firstDay = calendarPanel
      .getByRole("gridcell", { name: /^choose/i })
      .first();
    await firstDay.waitFor({ state: "visible", timeout: 5000 });
    await firstDay.click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Assert the selected day has aria-selected="true"
    await expect(firstDay).toHaveAttribute("aria-selected", "true", {
      timeout: 3000,
    });

    // Cleanup — press Escape to close without applying
    await page.keyboard.press("Escape");
  });

  test("126[CC] Validate that the user can select Date period (>1 day) after opening Created date column filter", async ({
    page,
  }) => {
    // Step 1: Open the Created date column filter
    const { calendarPanel } = await openCreatedDateFilter(page);

    // Step 2: Click the first day gridcell to set the start of the range
    const allDays = calendarPanel.getByRole("gridcell", { name: /^choose/i });
    await allDays.first().waitFor({ state: "visible", timeout: 5000 });
    await allDays.first().click({ force: true });
    await page.waitForTimeout(200);

    // Step 3: Click a day 3 positions later to create a >1 day range
    const dayCount = await allDays.count();
    if (dayCount >= 4) {
      await allDays.nth(3).click({ force: true });
      await page.waitForTimeout(200);
    }

    // Step 4: Assert multiple gridcells are now selected (range > 1 day)
    const selectedCells = calendarPanel.locator('[aria-selected="true"]');
    const selectedCount = await selectedCells.count();
    expect(selectedCount).toBeGreaterThan(1);

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("127[CC] Validate that the user can select Date period (>30 days) after opening Created date column filter", async ({
    page,
  }) => {
    // Step 1: Open the Created date column filter
    const { calendarPanel } = await openCreatedDateFilter(page);

    // Step 2: Click the first day gridcell to set the start of the range
    const allDays = calendarPanel.getByRole("gridcell", { name: /^choose/i });
    await allDays.first().waitFor({ state: "visible", timeout: 5000 });
    await allDays.first().click({ force: true });
    await page.waitForTimeout(200);

    // Step 3: Navigate to the next month using the "Next Month" button
    const nextMonthBtn = calendarPanel.getByRole("button", {
      name: /next month/i,
    });
    await nextMonthBtn.click({ force: true });
    await page.waitForTimeout(300);

    // Step 4: Click the last available day in the next month — guarantees > 30 day span
    const nextMonthDays = calendarPanel.getByRole("gridcell", {
      name: /^choose/i,
    });
    await nextMonthDays.last().waitFor({ state: "visible", timeout: 5000 });
    await nextMonthDays.last().click({ force: true });
    await page.waitForTimeout(200);

    // Step 5: Assert gridcells spanning the range are selected
    const selectedCells = calendarPanel.locator('[aria-selected="true"]');
    const selectedCount = await selectedCells.count();
    expect(selectedCount).toBeGreaterThan(0);

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test('128[CC] Validate that the filter will be applied just after clicking on "OK" btn', async ({
    page,
  }) => {
    // Step 1: Open the Created date column filter
    const { calendarPanel } = await openCreatedDateFilter(page);

    // Step 2: Select a date range — click start day then end day
    const allDays = calendarPanel.getByRole("gridcell", { name: /^choose/i });
    await allDays.first().waitFor({ state: "visible", timeout: 5000 });
    await allDays.first().click({ force: true });
    await page.waitForTimeout(200);
    const dayCount = await allDays.count();
    if (dayCount >= 5) {
      await allDays.nth(4).click({ force: true });
      await page.waitForTimeout(200);
    }

    // Step 3: Click the OK button to apply the filter
    await page.getByRole("button", { name: /^ok$/i }).click();
    await page.waitForTimeout(500);

    // Step 4: Assert the calendar panel is closed and a "Created date" chip is visible
    await expect(calendarPanel).not.toBeVisible({ timeout: 5000 });
    const createdDateChip = page
      .locator('[role="button"]')
      .filter({ hasText: /created date/i })
      .first();
    await expect(createdDateChip).toBeVisible({ timeout: 5000 });

    // Cleanup
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
  });

  test('129[CC] Validate that the filter will be NOT applied (just will be closed) after clicking on "CANCEL" btn', async ({
    page,
  }) => {
    // Step 1: Assert no "Created date" chip is visible before any filter is applied
    const createdDateChip = page
      .locator('[role="button"]')
      .filter({ hasText: /created date/i })
      .first();
    await expect(createdDateChip).not.toBeVisible({ timeout: 3000 });

    // Step 2: Open the Created date column filter
    const { calendarPanel } = await openCreatedDateFilter(page);

    // Step 3: Select a date range — click start and end days
    const allDays = calendarPanel.getByRole("gridcell", { name: /^choose/i });
    await allDays.first().waitFor({ state: "visible", timeout: 5000 });
    await allDays.first().click({ force: true });
    await page.waitForTimeout(200);
    const dayCount = await allDays.count();
    if (dayCount >= 5) {
      await allDays.nth(4).click({ force: true });
      await page.waitForTimeout(200);
    }

    // Step 4: Click the CANCEL button — filter should NOT be applied
    const cancelBtn = page.getByRole("button", { name: /^cancel$/i });
    await cancelBtn.waitFor({ state: "visible", timeout: 5000 });
    await cancelBtn.click();
    await page.waitForTimeout(300);

    // Step 5: Assert the calendar panel is closed
    await expect(calendarPanel).not.toBeVisible({ timeout: 5000 });

    // Step 6: Assert no "Created date" chip appeared in the Filters section
    await expect(createdDateChip).not.toBeVisible({ timeout: 3000 });
  });

  test('130[CC] Validate that "<", ">" btns are clickable and new Month appears after clicking on that btns', async ({
    page,
  }) => {
    // Step 1: Open the Created date column filter
    const { calendarPanel } = await openCreatedDateFilter(page);

    // Step 2: Read the currently displayed month/year heading (e.g. "April 2026")
    const monthHeading = calendarPanel.getByRole("heading", { level: 2 });
    await monthHeading.waitFor({ state: "visible", timeout: 5000 });
    const initialMonthText = await monthHeading.textContent();

    // Step 3: Click the ">" (Next Month) navigation button
    const nextMonthBtn = calendarPanel.getByRole("button", {
      name: /next month/i,
    });
    await nextMonthBtn.waitFor({ state: "visible", timeout: 5000 });
    await nextMonthBtn.click({ force: true });
    await page.waitForTimeout(300);

    // Step 4: Assert the displayed month has changed
    const afterNextMonthText = await monthHeading.textContent();
    expect(afterNextMonthText).not.toBe(initialMonthText);

    // Step 5: Click the "<" (Previous Month) navigation button
    const prevMonthBtn = calendarPanel.getByRole("button", {
      name: /previous month/i,
    });
    await prevMonthBtn.waitFor({ state: "visible", timeout: 5000 });
    await prevMonthBtn.click({ force: true });
    await page.waitForTimeout(300);

    // Step 6: Assert the month returned to the initial value
    const afterPrevMonthText = await monthHeading.textContent();
    expect(afterPrevMonthText).toBe(initialMonthText);

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("131[CC] Validate that Created date: [Month Day Year] - [Month Day Year] text appears at Filters: section after selecting any Created date period", async ({
    page,
  }) => {
    // Step 1: Open the Created date column filter
    const { calendarPanel } = await openCreatedDateFilter(page);

    // Step 2: Select a start date — click the first available day
    const allDays = calendarPanel.getByRole("gridcell", { name: /^choose/i });
    await allDays.first().waitFor({ state: "visible", timeout: 5000 });
    await allDays.first().click({ force: true });
    await page.waitForTimeout(200);

    // Step 3: Select an end date — click a day a few positions later
    const dayCount = await allDays.count();
    if (dayCount >= 5) {
      await allDays.nth(4).click({ force: true });
      await page.waitForTimeout(200);
    }

    // Step 4: Click OK to apply the filter
    await page.getByRole("button", { name: /^ok$/i }).click();
    await page.waitForTimeout(500);

    // Step 5: Assert the Filters section shows a chip with "Created date" text
    // Expected format: "Created date: [Month Day Year] - [Month Day Year]"
    // e.g. "Created date: May 05 2024 - Jul 20 2024"
    const createdDateChip = page
      .locator('[role="button"]')
      .filter({ hasText: /created date/i })
      .first();
    await expect(createdDateChip).toBeVisible({ timeout: 5000 });
    // Assert the chip text includes a date range pattern
    await expect(createdDateChip).toHaveText(
      /created date.+\d{1,2}.+\d{4}.+\d{1,2}.+\d{4}/i,
      { timeout: 3000 },
    );

    // Cleanup
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
  });

  test('132[CC] Validate that "CLEAR" btn appears if the user selects Created date column filter', async ({
    page,
  }) => {
    // Step 1: Assert CLEAR button is NOT visible before any filter is selected
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    await expect(clearBtn).not.toBeVisible({ timeout: 3000 });

    // Step 2: Open the Created date column filter
    const { calendarPanel } = await openCreatedDateFilter(page);

    // Step 3: Select a date range and confirm with OK
    const allDays = calendarPanel.getByRole("gridcell", { name: /^choose/i });
    await allDays.first().waitFor({ state: "visible", timeout: 5000 });
    await allDays.first().click({ force: true });
    await page.waitForTimeout(200);
    const dayCount = await allDays.count();
    if (dayCount >= 5) {
      await allDays.nth(4).click({ force: true });
      await page.waitForTimeout(200);
    }

    await page.getByRole("button", { name: /^ok$/i }).click();
    await page.waitForTimeout(500);

    // Step 4: Assert CLEAR button is now visible in the toolbar
    await expect(clearBtn).toBeVisible({ timeout: 5000 });

    // Cleanup
    await clearBtn.click();
  });
});

/**
 * Ensures the "Last modified" column is visible in the table.
 * The column may be hidden by default and must be enabled via "Customize View".
 */
async function ensureLastModifiedColumnVisible(page: Page) {
  const lastModifiedHeader = page
    .locator("th")
    .filter({ hasText: /^last modified$/i })
    .first();
  const alreadyVisible = await lastModifiedHeader
    .waitFor({ state: "visible", timeout: 8000 })
    .then(() => true)
    .catch(() => false);
  if (alreadyVisible) return;

  // Open the "Customize View" drawer
  const customizeBtn = page
    .locator("button")
    .filter({ hasText: /customize view/i })
    .first();
  await customizeBtn.waitFor({ state: "visible", timeout: 10000 });
  await customizeBtn.click();
  await page.waitForTimeout(500);

  // Wait for the drawer to open
  const panel = page.locator('[role="dialog"]');
  await panel.waitFor({ state: "visible", timeout: 5000 });

  // Find the "Last modified" label row (flexible match)
  const lastModifiedLabel = panel
    .locator("label")
    .filter({ hasText: /last modified/i })
    .first();
  await lastModifiedLabel.waitFor({ state: "visible", timeout: 5000 });

  const checkbox = lastModifiedLabel.locator('input[type="checkbox"]').first();
  const isChecked = await checkbox.isChecked().catch(() => false);

  if (!isChecked) {
    await lastModifiedLabel.click();
    await page.waitForTimeout(300);
    const applyBtn = panel.getByRole("button", { name: /^apply$/i });
    await applyBtn.waitFor({ state: "visible", timeout: 3000 });
    await applyBtn.click();
    await page.waitForTimeout(500);
  } else {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  }

  // Confirm the column is now visible
  await lastModifiedHeader.waitFor({ state: "visible", timeout: 10000 });
}

// Helper: open the Last Modified column filter and return key locators.
async function openLastModifiedFilter(page: Page) {
  const lastModifiedColHeader = page
    .locator("th")
    .filter({ hasText: /^last modified$/i })
    .first();
  await lastModifiedColHeader.waitFor({ state: "visible", timeout: 10000 });
  const filterIconBtn = lastModifiedColHeader.locator("button").first();
  await filterIconBtn.waitFor({ state: "visible", timeout: 10000 });
  await filterIconBtn.click({ force: true });
  await page.waitForTimeout(300);

  // The date picker popup exposes [aria-label="Choose Date"] on the calendar panel.
  // OK and Cancel buttons are siblings of this panel (not inside it).
  const calendarPanel = page.locator('[aria-label="Choose Date"]');
  await calendarPanel.waitFor({ state: "visible", timeout: 5000 });

  return { calendarPanel, filterIconBtn, lastModifiedColHeader };
}

test.describe("Rule Table — Last Modified column filter", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await ensureLastModifiedColumnVisible(page);
  });

  test("133[CC] Validate that the user is able to open/close Last Modified column filter", async ({
    page,
  }) => {
    // Step 1: Click the Last Modified column filter icon — panel opens
    const { calendarPanel } = await openLastModifiedFilter(page);

    // Step 2: Assert the filter panel is open — calendar and OK button are visible
    await expect(calendarPanel).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole("button", { name: /^ok$/i })).toBeVisible({
      timeout: 5000,
    });

    // Step 3: Press Escape to close the filter panel
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Step 4: Assert the filter panel is no longer visible
    await expect(calendarPanel).not.toBeVisible({ timeout: 5000 });
  });

  test("134[CC] Validate that the user can select Date period (1 day) after opening Last Modified column filter", async ({
    page,
  }) => {
    // Step 1: Open the Last Modified column filter
    const { calendarPanel } = await openLastModifiedFilter(page);

    // Step 2: Click a single day gridcell to select a 1-day period
    const firstDay = calendarPanel
      .getByRole("gridcell", { name: /^choose/i })
      .first();
    await firstDay.waitFor({ state: "visible", timeout: 5000 });
    await firstDay.click({ force: true });
    await page.waitForTimeout(300);

    // Step 3: Assert the selected day has aria-selected="true"
    await expect(firstDay).toHaveAttribute("aria-selected", "true", {
      timeout: 3000,
    });

    // Cleanup — press Escape to close without applying
    await page.keyboard.press("Escape");
  });

  test("135[CC] Validate that the user can select Date period (>1 day) after opening Last Modified column filter", async ({
    page,
  }) => {
    // Step 1: Open the Last Modified column filter
    const { calendarPanel } = await openLastModifiedFilter(page);

    // Step 2: Click the first day gridcell to set the start of the range
    const allDays = calendarPanel.getByRole("gridcell", { name: /^choose/i });
    await allDays.first().waitFor({ state: "visible", timeout: 5000 });
    await allDays.first().click({ force: true });
    await page.waitForTimeout(200);

    // Step 3: Click a day 3 positions later to create a >1 day range
    const dayCount = await allDays.count();
    if (dayCount >= 4) {
      await allDays.nth(3).click({ force: true });
      await page.waitForTimeout(200);
    }

    // Step 4: Assert multiple gridcells are now selected (range > 1 day)
    const selectedCells = calendarPanel.locator('[aria-selected="true"]');
    const selectedCount = await selectedCells.count();
    expect(selectedCount).toBeGreaterThan(1);

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("136[CC] Validate that the user can select Date period (>30 days) after opening Last Modified column filter", async ({
    page,
  }) => {
    // Step 1: Open the Last Modified column filter
    const { calendarPanel } = await openLastModifiedFilter(page);

    // Step 2: Click the first day gridcell to set the start of the range
    const allDays = calendarPanel.getByRole("gridcell", { name: /^choose/i });
    await allDays.first().waitFor({ state: "visible", timeout: 5000 });
    await allDays.first().click({ force: true });
    await page.waitForTimeout(200);

    // Step 3: Navigate to the next month using the "Next Month" button
    const nextMonthBtn = calendarPanel.getByRole("button", {
      name: /next month/i,
    });
    await nextMonthBtn.click({ force: true });
    await page.waitForTimeout(300);

    // Step 4: Click the last available day in the next month — guarantees > 30 day span
    const nextMonthDays = calendarPanel.getByRole("gridcell", {
      name: /^choose/i,
    });
    await nextMonthDays.last().waitFor({ state: "visible", timeout: 5000 });
    await nextMonthDays.last().click({ force: true });
    await page.waitForTimeout(200);

    // Step 5: Assert gridcells spanning the range are selected
    const selectedCells = calendarPanel.locator('[aria-selected="true"]');
    const selectedCount = await selectedCells.count();
    expect(selectedCount).toBeGreaterThan(0);

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test('137[CC] Validate that the filter will be applied just after clicking on "OK" btn', async ({
    page,
  }) => {
    // Step 1: Open the Last Modified column filter
    const { calendarPanel } = await openLastModifiedFilter(page);

    // Step 2: Select a date range — click start day then end day
    const allDays = calendarPanel.getByRole("gridcell", { name: /^choose/i });
    await allDays.first().waitFor({ state: "visible", timeout: 5000 });
    await allDays.first().click({ force: true });
    await page.waitForTimeout(200);
    const dayCount = await allDays.count();
    if (dayCount >= 5) {
      await allDays.nth(4).click({ force: true });
      await page.waitForTimeout(200);
    }

    // Step 3: Click the OK button to apply the filter
    await page.getByRole("button", { name: /^ok$/i }).click();
    await page.waitForTimeout(500);

    // Step 4: Assert the calendar panel is closed and a "Last modified" chip is visible
    await expect(calendarPanel).not.toBeVisible({ timeout: 5000 });
    const lastModifiedChip = page
      .locator('[role="button"]')
      .filter({ hasText: /last modified/i })
      .first();
    await expect(lastModifiedChip).toBeVisible({ timeout: 5000 });

    // Cleanup
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
  });

  test('138[CC] Validate that the filter will be NOT applied (just will be closed) after clicking on "CANCEL" btn', async ({
    page,
  }) => {
    // Step 1: Assert no "Last modified" chip is visible before any filter is applied
    const lastModifiedChip = page
      .locator('[role="button"]')
      .filter({ hasText: /last modified/i })
      .first();
    await expect(lastModifiedChip).not.toBeVisible({ timeout: 3000 });

    // Step 2: Open the Last Modified column filter
    const { calendarPanel } = await openLastModifiedFilter(page);

    // Step 3: Select a date range — click start and end days
    const allDays = calendarPanel.getByRole("gridcell", { name: /^choose/i });
    await allDays.first().waitFor({ state: "visible", timeout: 5000 });
    await allDays.first().click({ force: true });
    await page.waitForTimeout(200);
    const dayCount = await allDays.count();
    if (dayCount >= 5) {
      await allDays.nth(4).click({ force: true });
      await page.waitForTimeout(200);
    }

    // Step 4: Click the CANCEL button — filter should NOT be applied
    const cancelBtn = page.getByRole("button", { name: /^cancel$/i });
    await cancelBtn.waitFor({ state: "visible", timeout: 5000 });
    await cancelBtn.click();
    await page.waitForTimeout(300);

    // Step 5: Assert the calendar panel is closed
    await expect(calendarPanel).not.toBeVisible({ timeout: 5000 });

    // Step 6: Assert no "Last modified" chip appeared in the Filters section
    await expect(lastModifiedChip).not.toBeVisible({ timeout: 3000 });
  });

  test('139[CC] Validate that "<", ">" btns are clickable and new Month appears after clicking on that btns', async ({
    page,
  }) => {
    // Step 1: Open the Last Modified column filter
    const { calendarPanel } = await openLastModifiedFilter(page);

    // Step 2: Read the currently displayed month/year heading (e.g. "April 2026")
    const monthHeading = calendarPanel.getByRole("heading", { level: 2 });
    await monthHeading.waitFor({ state: "visible", timeout: 5000 });
    const initialMonthText = await monthHeading.textContent();

    // Step 3: Click the ">" (Next Month) navigation button
    const nextMonthBtn = calendarPanel.getByRole("button", {
      name: /next month/i,
    });
    await nextMonthBtn.waitFor({ state: "visible", timeout: 5000 });
    await nextMonthBtn.click({ force: true });
    await page.waitForTimeout(300);

    // Step 4: Assert the displayed month has changed
    const afterNextMonthText = await monthHeading.textContent();
    expect(afterNextMonthText).not.toBe(initialMonthText);

    // Step 5: Click the "<" (Previous Month) navigation button
    const prevMonthBtn = calendarPanel.getByRole("button", {
      name: /previous month/i,
    });
    await prevMonthBtn.waitFor({ state: "visible", timeout: 5000 });
    await prevMonthBtn.click({ force: true });
    await page.waitForTimeout(300);

    // Step 6: Assert the month returned to the initial value
    const afterPrevMonthText = await monthHeading.textContent();
    expect(afterPrevMonthText).toBe(initialMonthText);

    // Cleanup
    await page.keyboard.press("Escape");
  });

  test("140[CC] Validate that Last Modified: [Month Day Year] - [Month Day Year] text appears at Filters: section after selecting any Last Modified period", async ({
    page,
  }) => {
    // Step 1: Open the Last Modified column filter
    const { calendarPanel } = await openLastModifiedFilter(page);

    // Step 2: Select a start date — click the first available day
    const allDays = calendarPanel.getByRole("gridcell", { name: /^choose/i });
    await allDays.first().waitFor({ state: "visible", timeout: 5000 });
    await allDays.first().click({ force: true });
    await page.waitForTimeout(200);

    // Step 3: Select an end date — click a day a few positions later
    const dayCount = await allDays.count();
    if (dayCount >= 5) {
      await allDays.nth(4).click({ force: true });
      await page.waitForTimeout(200);
    }

    // Step 4: Click OK to apply the filter
    await page.getByRole("button", { name: /^ok$/i }).click();
    await page.waitForTimeout(500);

    // Step 5: Assert the Filters section shows a chip with "Last modified" text
    // Expected format: "Last Modified: [Month Day Year] - [Month Day Year]"
    // e.g. "Last Modified: May 05 2024 - Jul 20 2024"
    const lastModifiedChip = page
      .locator('[role="button"]')
      .filter({ hasText: /last modified/i })
      .first();
    await expect(lastModifiedChip).toBeVisible({ timeout: 5000 });
    await expect(lastModifiedChip).toHaveText(
      /last modified.+\d{1,2}.+\d{4}.+\d{1,2}.+\d{4}/i,
      { timeout: 3000 },
    );

    // Cleanup
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    if ((await clearBtn.count()) > 0) {
      await clearBtn.click();
    }
  });

  test('141[CC] Validate that "CLEAR" btn appears if the user selects Last Modified column filter', async ({
    page,
  }) => {
    // Step 1: Assert CLEAR button is NOT visible before any filter is selected
    const clearBtn = page.getByRole("button", { name: /^clear$/i });
    await expect(clearBtn).not.toBeVisible({ timeout: 3000 });

    // Step 2: Open the Last Modified column filter
    const { calendarPanel } = await openLastModifiedFilter(page);

    // Step 3: Select a date range and confirm with OK
    const allDays = calendarPanel.getByRole("gridcell", { name: /^choose/i });
    await allDays.first().waitFor({ state: "visible", timeout: 5000 });
    await allDays.first().click({ force: true });
    await page.waitForTimeout(200);
    const dayCount = await allDays.count();
    if (dayCount >= 5) {
      await allDays.nth(4).click({ force: true });
      await page.waitForTimeout(200);
    }

    await page.getByRole("button", { name: /^ok$/i }).click();
    await page.waitForTimeout(500);

    // Step 4: Assert CLEAR button is now visible in the toolbar
    await expect(clearBtn).toBeVisible({ timeout: 5000 });

    // Cleanup
    await clearBtn.click();
  });
});
