import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";

// productsClothing has several PRs on both envs (productsClothingTest on lower has only one)
function getCollection() {
  return "productsClothing";
}

async function goToProductRecommendations(page: Page) {
  const collection = getCollection();

  await page.goto(`/merchandising/productRecommendations/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

function paginationFooter(page: Page) {
  return page.locator(".MuiDataGrid-footerContainer").first();
}

function rangeText(page: Page) {
  return paginationFooter(page)
    .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
    .first();
}

/** Typing a small page size into Rows splits the list into several pages for navigation tests. */
async function setSmallPageSize(page: Page) {
  const pageSize = paginationFooter(page).getByRole("combobox").first();
  await expect(pageSize).toBeVisible({ timeout: 15000 });
  await pageSize.fill("2");
  await pageSize.press("Enter");
  await expect(pageSize).toHaveValue("2", { timeout: 10000 });
}

async function navButtons(page: Page) {
  const footer = paginationFooter(page);
  const btns = footer.getByRole("button");
  const n = await btns.count();
  expect(n).toBeGreaterThanOrEqual(4);
  return {
    first: btns.nth(n - 4),
    prev: btns.nth(n - 3),
    next: btns.nth(n - 2),
    last: btns.nth(n - 1),
  };
}

test.describe("Product Recommendations — Pagination", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToProductRecommendations(page);
  });

  test("60[CC] User can see pagination at the bottom of Product Recommendations page", async ({
    page,
  }) => {
    // Rows label and rows-per-page combobox
    await expect(page.getByText(/^Rows$/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByRole("combobox").first()).toBeVisible({
      timeout: 10000,
    });

    // "X - Y of Z" range text
    await expect(
      page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first(),
    ).toBeVisible({ timeout: 10000 });

    // Pagination footer with page selector and navigation buttons
    const footer = paginationFooter(page);
    await expect(footer).toBeVisible({ timeout: 10000 });

    // "of N" page count
    await expect(footer.getByText(/of\s+\d+/).first()).toBeVisible({
      timeout: 5000,
    });

    // Navigation buttons: <<  <  >  >>
    const navBtns = footer.getByRole("button");
    expect(await navBtns.count()).toBeGreaterThanOrEqual(4);
  });

  test("61[CC] User can see dropdown with default 24 values selected", async ({
    page,
  }) => {
    const combobox = page.getByRole("combobox").first();
    await expect(combobox).toBeVisible({ timeout: 10000 });
    await expect(combobox).toHaveValue("24");
  });

  test("62[CC] User can open and close the page size dropdown", async ({
    page,
  }) => {
    const combobox = page.getByRole("combobox").first();
    await expect(combobox).toBeVisible({ timeout: 10000 });

    // Open
    await combobox.click();
    await expect(page.locator('[role="listbox"]').first()).toBeVisible({
      timeout: 5000,
    });

    // Close via Escape
    await page.keyboard.press("Escape");
    await expect(page.locator('[role="listbox"]')).toHaveCount(0, {
      timeout: 3000,
    });
  });

  test("63[CC] User can see 24, 36, 120, 240, 360 values in page size dropdown", async ({
    page,
  }) => {
    const combobox = page.getByRole("combobox").first();
    await expect(combobox).toBeVisible({ timeout: 10000 });
    await combobox.click();

    const listbox = page.locator('[role="listbox"]').first();
    await expect(listbox).toBeVisible({ timeout: 5000 });

    for (const value of ["24", "36", "120", "240", "360"]) {
      await expect(
        listbox.getByRole("option", { name: new RegExp(`^${value}$`) }),
      ).toBeVisible({ timeout: 3000 });
    }

    await page.keyboard.press("Escape");
  });

  test("64[CC] User can select any value from page size dropdown", async ({
    page,
  }) => {
    const combobox = page.getByRole("combobox").first();
    await expect(combobox).toBeVisible({ timeout: 10000 });
    await combobox.click();

    const listbox = page.locator('[role="listbox"]').first();
    await expect(listbox).toBeVisible({ timeout: 5000 });

    await listbox.getByRole("option", { name: /^36$/ }).click();
    await page.waitForTimeout(300);

    await expect(combobox).toHaveValue("36");
  });

  test("65[CC] User can select a value via keyboard after opening page size dropdown", async ({
    page,
  }) => {
    const combobox = page.getByRole("combobox").first();
    await expect(combobox).toBeVisible({ timeout: 10000 });
    await combobox.click();

    await expect(page.locator('[role="listbox"]').first()).toBeVisible({
      timeout: 5000,
    });

    // Type the desired value then confirm with Enter
    await combobox.fill("36");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);

    await expect(combobox).toHaveValue("36");
  });

  test("66[CC] User can see <<, <, >, >> navigation buttons", async ({
    page,
  }) => {
    const footer = paginationFooter(page);
    await expect(footer).toBeVisible({ timeout: 10000 });

    const btns = footer.getByRole("button");
    const count = await btns.count();
    expect(count).toBeGreaterThanOrEqual(4);

    // Buttons appear in order: first-page, prev-page, next-page, last-page
    await expect(btns.nth(0)).toBeVisible();
    await expect(btns.nth(1)).toBeVisible();
    await expect(btns.nth(count - 2)).toBeVisible();
    await expect(btns.nth(count - 1)).toBeVisible();
  });

  test("67[CC] User can click >> to go to last page then << to go to first page", async ({
    page,
  }) => {
    await setSmallPageSize(page);
    let nav = await navButtons(page);
    if (!(await nav.last.isEnabled())) {
      test.skip(true, "Only one page — skipping navigation test");
    }

    // Click >> → on last page the range end equals total items
    await nav.last.click();
    await page.waitForTimeout(500);
    const lastRangeText = (await rangeText(page).textContent()) ?? "";
    const m = lastRangeText.match(/\d+\s*-\s*(\d+)\s+of\s+(\d+)/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBe(Number(m![2]));

    // Click << → back to page 1 (range starts with "1 -")
    nav = await navButtons(page);
    await nav.first.click();
    await page.waitForTimeout(500);
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 5000 });
  });

  test("68[CC] User can click < to go to previous page", async ({ page }) => {
    await setSmallPageSize(page);
    let nav = await navButtons(page);
    if (!(await nav.next.isEnabled())) {
      test.skip(true, "Only one page — skipping previous-page test");
    }

    // Navigate to page 2 via >
    await nav.next.click();
    await page.waitForTimeout(500);
    await expect(rangeText(page)).not.toHaveText(/^\s*1\s*-/, {
      timeout: 5000,
    });

    // Click < → back to page 1
    nav = await navButtons(page);
    await nav.prev.click();
    await page.waitForTimeout(500);
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 5000 });
  });

  test("69[CC] User can click > to go to next page", async ({ page }) => {
    await setSmallPageSize(page);
    const nav = await navButtons(page);
    if (!(await nav.next.isEnabled())) {
      test.skip(true, "Only one page — skipping next-page test");
    }

    // Confirm we start on page 1
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 5000 });

    // Click > → range no longer starts at "1 -"
    await nav.next.click();
    await page.waitForTimeout(500);
    await expect(rangeText(page)).not.toHaveText(/^\s*1\s*-/, {
      timeout: 5000,
    });
  });

  test("70[CC] User can click >> to go to last page", async ({ page }) => {
    await setSmallPageSize(page);
    const nav = await navButtons(page);
    if (!(await nav.last.isEnabled())) {
      test.skip(true, "Only one page — skipping last-page test");
    }

    await nav.last.click();
    await page.waitForTimeout(500);

    // On the last page the range end equals the total items count
    const lastRangeText = (await rangeText(page).textContent()) ?? "";
    const m = lastRangeText.match(/\d+\s*-\s*(\d+)\s+of\s+(\d+)/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBe(Number(m![2]));
  });
});
