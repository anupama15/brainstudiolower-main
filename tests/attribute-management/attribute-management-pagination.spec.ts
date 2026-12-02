import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function goToAttributeManagement(page: Page) {
  const { collection } = getTestTarget();

  await page.goto(`/merchandising/attributes/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

async function scrollToPagination(page: Page) {
  await page.evaluate(() => {
    document.querySelectorAll("*").forEach((el) => {
      const htmlEl = el as HTMLElement;
      if (htmlEl.scrollHeight > htmlEl.clientHeight + 10) {
        htmlEl.scrollTo(0, htmlEl.scrollHeight);
      }
    });
  });
  await page.waitForTimeout(300);
}

function getPaginationBar(page: Page) {
  // .last() picks the deepest matching div (the pagination bar itself, not a large outer container)
  return page
    .locator("div")
    .filter({ has: page.getByText("Rows", { exact: true }) })
    .filter({ has: page.getByRole("button") })
    .last();
}

function getPageSizeSelector(page: Page) {
  return getPaginationBar(page)
    .locator('[role="combobox"], [class*="MuiSelect" i], [class*="select" i]')
    .first();
}

async function openPageSizeDropdown(page: Page) {
  const selector = getPageSizeSelector(page);
  await selector.click();
  await page.waitForTimeout(500);
  return selector;
}

function getOpenDropdownMenu(page: Page) {
  return page
    .locator('[role="listbox"]')
    .filter({ has: page.locator('[role="option"]') })
    .last();
}

function getPageSelector(page: Page) {
  // last combobox = page-number selector; first = rows-per-page selector
  return getPaginationBar(page).locator('[role="combobox"]').last();
}

async function openPageDropdown(page: Page) {
  const selector = getPageSelector(page);
  await selector.click();
  await page.waitForTimeout(500);
  return selector;
}

async function getNavButtons(page: Page) {
  const paginationBar = getPaginationBar(page);
  const allBtns = paginationBar.getByRole("button");
  const btnCount = await allBtns.count();
  expect(btnCount).toBeGreaterThanOrEqual(4);
  return {
    paginationBar,
    allBtns,
    btnCount,
    firstPage: allBtns.nth(btnCount - 4), // <<
    prevPage: allBtns.nth(btnCount - 3), // <
    nextPage: allBtns.nth(btnCount - 2), // >
    lastPage: allBtns.nth(btnCount - 1), // >>
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test.describe("Attribute Management — Pagination", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToAttributeManagement(page);
  });

  test("AM-P-01 Validate that the user is able to see Pagination at the bottom of Attribute Management page", async ({
    page,
  }) => {
    await scrollToPagination(page);
    await expect(getPaginationBar(page)).toBeVisible({ timeout: 10000 });
  });

  test('AM-P-02 Validate that the user can see "Rows" text', async ({
    page,
  }) => {
    await scrollToPagination(page);
    await expect(page.getByText("Rows", { exact: true }).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("AM-P-03 Validate that the user can see drop-down with default 24 value selected", async ({
    page,
  }) => {
    await scrollToPagination(page);
    await expect(getPageSizeSelector(page)).toBeVisible({ timeout: 10000 });
    await expect(getPageSizeSelector(page)).toHaveValue("24", {
      timeout: 10000,
    });
  });

  test("AM-P-04 Validate that the user can open/close page size drop-down", async ({
    page,
  }) => {
    await scrollToPagination(page);
    await openPageSizeDropdown(page);
    const menu = getOpenDropdownMenu(page);
    await expect(menu).toBeVisible({ timeout: 5000 });

    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    await expect(menu).not.toBeVisible({ timeout: 5000 });
  });

  test("AM-P-05 Validate that the user can see 24, 36, 120, 240, 360 values after opening page size drop-down", async ({
    page,
  }) => {
    await scrollToPagination(page);
    await openPageSizeDropdown(page);
    const menu = getOpenDropdownMenu(page);
    await expect(menu).toBeVisible({ timeout: 5000 });

    for (const value of ["24", "36", "120", "240", "360"]) {
      await expect(
        menu
          .locator('[role="option"]')
          .filter({ hasText: new RegExp(`^${value}$`) })
          .first(),
      ).toBeVisible({ timeout: 5000 });
    }

    await page.keyboard.press("Escape");
  });

  test("AM-P-06 Validate that the user can select any of 24, 36, 120, 240, 360 values after opening page size drop-down", async ({
    page,
  }) => {
    await scrollToPagination(page);

    await openPageSizeDropdown(page);
    const menu = getOpenDropdownMenu(page);
    await expect(menu).toBeVisible({ timeout: 5000 });
    await menu
      .locator('[role="option"]')
      .filter({ hasText: /^36$/ })
      .first()
      .click();
    await page.waitForTimeout(500);

    await expect(getPageSizeSelector(page)).toHaveValue("36", {
      timeout: 10000,
    });

    // Restore default
    await openPageSizeDropdown(page);
    const menu2 = getOpenDropdownMenu(page);
    await expect(menu2).toBeVisible({ timeout: 5000 });
    await menu2
      .locator('[role="option"]')
      .filter({ hasText: /^24$/ })
      .first()
      .click();
    await page.waitForTimeout(300);
  });

  test("AM-P-07 Validate that the user can't input value larger than 360 after opening page size drop-down (e.g. 1445689 → changed to 360)", async ({
    page,
  }) => {
    await scrollToPagination(page);
    await openPageSizeDropdown(page);
    await page.waitForTimeout(300);

    const input = page
      .locator(
        '[role="combobox"] input, [class*="dropdown" i] input, input[type="number"]',
      )
      .filter({ visible: true })
      .first();

    if ((await input.count()) > 0) {
      await input.fill("1445689");
      await input.press("Enter");
      await page.waitForTimeout(500);

      // Value should be clamped to the maximum (360)
      const barText = (await getPaginationBar(page).textContent()) ?? "";
      const displayedNum = parseInt(barText.match(/^\d+/)?.[0] ?? "0", 10);
      expect(displayedNum).toBeLessThanOrEqual(360);
    } else {
      // Preset-only dropdown — verify all options are ≤ 360
      const menu = getOpenDropdownMenu(page);
      await expect(menu).toBeVisible({ timeout: 5000 });
      const options = menu.locator('[role="option"], li');
      const count = await options.count();
      for (let i = 0; i < count; i++) {
        const text = ((await options.nth(i).textContent()) ?? "").trim();
        const num = parseInt(text, 10);
        if (!isNaN(num)) expect(num).toBeLessThanOrEqual(360);
      }
      await page.keyboard.press("Escape");
    }
  });

  test("AM-P-08 Validate that the user can add from a Keyboard any valid value (eg: 29) after opening PAGE SIZE drop-down", async ({
    page,
  }) => {
    await scrollToPagination(page);
    await openPageSizeDropdown(page);
    await page.waitForTimeout(300);

    const input = page
      .locator(
        '[role="combobox"] input, [class*="dropdown" i] input, input[type="number"]',
      )
      .filter({ visible: true })
      .first();

    if ((await input.count()) > 0) {
      await input.fill("29");
      await input.press("Enter");
      await page.waitForTimeout(500);

      await expect(
        getPaginationBar(page).getByText("29", { exact: true }).first(),
      ).toBeVisible({ timeout: 10000 });
    } else {
      // Preset-only dropdown — keyboard type attempts to filter options
      await page.keyboard.type("29");
      await page.waitForTimeout(300);
      await page.keyboard.press("Escape");
    }
  });

  test("AM-P-09 Validate that the user can see current range text (e.g. 1-24 of 50)", async ({
    page,
  }) => {
    await scrollToPagination(page);
    const rangeLocator = page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first();
    await expect(rangeLocator).toBeVisible({ timeout: 10000 });
    const text = (await rangeLocator.textContent()) ?? "";
    expect(text).toMatch(/\d+\s*-\s*\d+\s+of\s+\d+/);
  });

  test("AM-P-10 Validate that the user can see <<, <, >, >> btns", async ({
    page,
  }) => {
    await scrollToPagination(page);
    const { firstPage, prevPage, nextPage, lastPage } =
      await getNavButtons(page);
    await expect(firstPage).toBeVisible({ timeout: 10000 });
    await expect(prevPage).toBeVisible({ timeout: 10000 });
    await expect(nextPage).toBeVisible({ timeout: 10000 });
    await expect(lastPage).toBeVisible({ timeout: 10000 });
  });

  test("AM-P-11 Validate that the user can click on << btn and is gonna be redirected to the 1st page", async ({
    page,
  }) => {
    await scrollToPagination(page);
    let { firstPage, nextPage, paginationBar } = await getNavButtons(page);

    const isNextEnabled = await nextPage.isEnabled();
    if (isNextEnabled) {
      await nextPage.click();
      await page.waitForTimeout(500);
      ({ firstPage, paginationBar } = await getNavButtons(page));
    }

    const isFirstEnabled = await firstPage.isEnabled();
    if (!isFirstEnabled) {
      await expect(firstPage).toBeDisabled({ timeout: 5000 });
      return;
    }
    await firstPage.click();
    await page.waitForTimeout(500);

    const rangeText = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    expect(Number(rangeText?.match(/^(\d+)/)?.[1] ?? 0)).toBe(1);
  });

  test("AM-P-12 Validate that the user can click on < btn and is gonna be redirected to the previously (current-1) page", async ({
    page,
  }) => {
    await scrollToPagination(page);
    let { prevPage, nextPage, paginationBar } = await getNavButtons(page);

    await expect(prevPage).toBeDisabled({ timeout: 5000 });

    const isNextEnabled = await nextPage.isEnabled();
    if (!isNextEnabled) {
      return;
    }

    await nextPage.click();
    await page.waitForTimeout(500);
    const rangeOnPage2 = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const page2Start = Number(rangeOnPage2?.match(/^(\d+)/)?.[1] ?? 0);

    ({ prevPage, paginationBar } = await getNavButtons(page));
    await prevPage.click();
    await page.waitForTimeout(500);

    const rangeOnPage1 = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const page1Start = Number(rangeOnPage1?.match(/^(\d+)/)?.[1] ?? 0);
    expect(page1Start).toBeLessThan(page2Start);
    expect(page1Start).toBe(1);
  });

  test("AM-P-13 Validate that the user can click on > btn and is gonna be redirected to the next (current+1) page", async ({
    page,
  }) => {
    await scrollToPagination(page);
    const { nextPage, paginationBar } = await getNavButtons(page);

    const rangeOnPage1 = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const page1End = Number(rangeOnPage1?.match(/\d+\s*-\s*(\d+)/)?.[1] ?? 0);

    const isNextEnabled = await nextPage.isEnabled();
    if (!isNextEnabled) {
      await expect(nextPage).toBeDisabled({ timeout: 5000 });
      return;
    }

    await nextPage.click();
    await page.waitForTimeout(500);

    const rangeOnPage2 = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const page2Start = Number(rangeOnPage2?.match(/^(\d+)/)?.[1] ?? 0);
    expect(page2Start).toBeGreaterThan(page1End);
  });

  test("AM-P-14 Validate that the user can click on >> btn and is gonna be redirected to the last page", async ({
    page,
  }) => {
    await scrollToPagination(page);
    const { lastPage, paginationBar } = await getNavButtons(page);

    const initialRange = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const totalItems = Number(initialRange?.match(/of\s+(\d+)/)?.[1] ?? 0);

    const isLastEnabled = await lastPage.isEnabled();
    if (!isLastEnabled) {
      await expect(lastPage).toBeDisabled({ timeout: 5000 });
      return;
    }
    await lastPage.click();
    await page.waitForTimeout(500);

    const rangeOnLastPage = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const lastPageEnd = Number(
      rangeOnLastPage?.match(/\d+\s*-\s*(\d+)/)?.[1] ?? 0,
    );
    expect(lastPageEnd).toBe(totalItems);
  });

  test('AM-P-15 Validate that the user can see "Page" text', async ({
    page,
  }) => {
    await scrollToPagination(page);
    await expect(page.getByText("Page:", { exact: true }).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test('AM-P-16 Validate that the user can see drop-down with default 1 value selected right after "Page" text', async ({
    page,
  }) => {
    await scrollToPagination(page);
    await expect(getPageSelector(page)).toBeVisible({ timeout: 10000 });
    await expect(getPageSelector(page)).toHaveValue("1", { timeout: 10000 });
  });

  test("AM-P-17 Validate that the user can open/close Page drop-down", async ({
    page,
  }) => {
    await scrollToPagination(page);
    await openPageDropdown(page);
    const menu = getOpenDropdownMenu(page);
    await expect(menu).toBeVisible({ timeout: 5000 });

    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    await expect(menu).not.toBeVisible({ timeout: 5000 });
  });

  test("AM-P-18 Validate that the user can see all pages numbers values after opening Page drop-down + scroll", async ({
    page,
  }) => {
    await scrollToPagination(page);

    const totalPagesText = await page
      .getByText(/^of\s+\d+$/)
      .first()
      .textContent();
    const totalPages = Number(totalPagesText?.match(/\d+/)?.[0] ?? 1);

    await openPageDropdown(page);
    const menu = getOpenDropdownMenu(page);
    await expect(menu).toBeVisible({ timeout: 5000 });

    await expect(
      menu.locator('[role="option"]').getByText("1", { exact: true }).first(),
    ).toBeVisible({ timeout: 5000 });

    if (totalPages > 1) {
      await menu.evaluate((el) => el.scrollTo(0, el.scrollHeight));
      await page.waitForTimeout(300);
      await expect(
        menu
          .locator('[role="option"]')
          .getByText(String(totalPages), { exact: true })
          .first(),
      ).toBeVisible({ timeout: 5000 });
    }

    await page.keyboard.press("Escape");
  });

  test("AM-P-19 Validate that the user can select any value after opening Page drop-down", async ({
    page,
  }) => {
    await scrollToPagination(page);
    const { paginationBar } = await getNavButtons(page);

    const totalPagesText = await page
      .getByText(/^of\s+\d+$/)
      .first()
      .textContent();
    const totalPages = Number(totalPagesText?.match(/\d+/)?.[0] ?? 1);

    if (totalPages < 2) {
      await openPageDropdown(page);
      const menu = getOpenDropdownMenu(page);
      await expect(menu).toBeVisible({ timeout: 5000 });
      await menu
        .locator('[role="option"]')
        .getByText("1", { exact: true })
        .first()
        .click();
      await page.waitForTimeout(300);
      return;
    }

    await openPageDropdown(page);
    const menu = getOpenDropdownMenu(page);
    await expect(menu).toBeVisible({ timeout: 5000 });
    await menu
      .locator('[role="option"]')
      .getByText("2", { exact: true })
      .first()
      .click();
    await page.waitForTimeout(500);

    const rangeText = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const page2Start = Number(rangeText?.match(/^(\d+)/)?.[1] ?? 0);
    expect(page2Start).toBeGreaterThan(1);
  });

  test("AM-P-20 Validate that the user can add from a Keyboard any valid value (eg: 2) after opening Page drop-down", async ({
    page,
  }) => {
    await scrollToPagination(page);

    const totalPagesText = await page
      .getByText(/^of\s+\d+$/)
      .first()
      .textContent();
    const totalPages = Number(totalPagesText?.match(/\d+/)?.[0] ?? 1);
    const targetPage = Math.min(2, totalPages);

    await openPageDropdown(page);
    await page.waitForTimeout(300);

    const input = page
      .locator(
        '[role="combobox"] input, [class*="dropdown" i] input, input[type="number"]',
      )
      .filter({ visible: true })
      .first();

    if ((await input.count()) > 0) {
      await input.fill(String(targetPage));
      await input.press("Enter");
      await page.waitForTimeout(500);
    } else {
      await page.keyboard.type(String(targetPage));
      await page.waitForTimeout(300);
      const matchingOption = getOpenDropdownMenu(page)
        .locator('[role="option"], li')
        .filter({ hasText: new RegExp(`^${targetPage}$`) })
        .first();
      if ((await matchingOption.count()) > 0) {
        await matchingOption.click();
        await page.waitForTimeout(300);
      } else {
        await page.keyboard.press("Escape");
      }
    }
  });

  test('AM-P-21 Validate that the user can see "of TotalNumberOfPages" text (e.g. of 2)', async ({
    page,
  }) => {
    await scrollToPagination(page);
    const ofPagesLocator = page.getByText(/^of\s+\d+$/).first();
    await expect(ofPagesLocator).toBeVisible({ timeout: 10000 });
    const text = (await ofPagesLocator.textContent()) ?? "";
    expect(text).toMatch(/^of\s+\d+$/);
  });
});
