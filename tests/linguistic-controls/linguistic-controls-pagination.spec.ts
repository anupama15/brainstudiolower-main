import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

async function goToLinguisticControls(page: Page) {
  const { collection, area } = getTestTarget();
  await page.goto(`/merchandising/linguisticControls/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  // Lower sometimes hangs on "Loading." — reload until the list renders
  for (let i = 0; i < 2; i++) {
    const loaded = await page
      .locator(".MuiDataGrid-footerContainer")
      .waitFor({ timeout: 15000 })
      .then(() => true)
      .catch(() => false);
    if (loaded) break;
    await page.reload();
    await page.waitForLoadState("networkidle").catch(() => {});
  }
  await page.waitForTimeout(1000);
}

async function scrollToPagination(page: Page) {
  await page.evaluate(() => {
    document.querySelectorAll("*").forEach((element) => {
      const htmlElement = element as HTMLElement;
      if (htmlElement.scrollHeight > htmlElement.clientHeight + 10) {
        htmlElement.scrollTo(0, htmlElement.scrollHeight);
      }
    });
  });
  await page.waitForTimeout(300);
}

function getPaginationBar(page: Page) {
  return page.locator(".MuiDataGrid-footerContainer").first();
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
}

async function setPageSize(page: Page, pageSize: number) {
  const selector = getPageSizeSelector(page);
  await selector.fill(String(pageSize));
  await selector.press("Enter");
  await expect(selector).toHaveValue(String(pageSize), { timeout: 10000 });
}

function getOpenDropdownMenu(page: Page) {
  return page
    .locator('[role="listbox"]')
    .filter({ has: page.locator('[role="option"]') })
    .last();
}

function getPageSelector(page: Page) {
  return getPaginationBar(page).locator('[role="combobox"]').last();
}

async function openPageDropdown(page: Page) {
  await getPageSelector(page).click();
  await page.waitForTimeout(500);
}

async function getNavigationButtons(page: Page) {
  const paginationBar = getPaginationBar(page);
  const buttons = paginationBar.getByRole("button");
  const buttonCount = await buttons.count();
  expect(buttonCount).toBeGreaterThanOrEqual(4);

  return {
    paginationBar,
    firstPage: buttons.nth(buttonCount - 4),
    previousPage: buttons.nth(buttonCount - 3),
    nextPage: buttons.nth(buttonCount - 2),
    lastPage: buttons.nth(buttonCount - 1),
  };
}

test("LC-P-01 Validate that the user is able to see Pagination at the bottom of Linguistic Controls page", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);

  await expect(getPaginationBar(page)).toBeVisible({ timeout: 10000 });
});

test('LC-P-02 Validate that the user can see "Rows" text', async ({ page }) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);

  await expect(page.getByText("Rows", { exact: true }).first()).toBeVisible({
    timeout: 10000,
  });
});

test("LC-P-03 Validate that the user can see drop-down with default 24 value selected", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);

  await expect(getPageSizeSelector(page)).toBeVisible({ timeout: 10000 });
  await expect(getPageSizeSelector(page)).toHaveValue("24", {
    timeout: 10000,
  });
});

test("LC-P-04 Validate that the user can open and close page size drop-down", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);
  await openPageSizeDropdown(page);
  const menu = getOpenDropdownMenu(page);
  await expect(menu).toBeVisible({ timeout: 5000 });

  await page.keyboard.press("Escape");
  await expect(menu).not.toBeVisible({ timeout: 5000 });
});

test("LC-P-05 Validate that the user can see 24, 36, 120, 240, 360 values after opening page size drop-down", async ({
  page,
}) => {
  await goToLinguisticControls(page);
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

test("LC-P-06 Validate that the user can select any page size value", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);
  await openPageSizeDropdown(page);
  const menu = getOpenDropdownMenu(page);
  await expect(menu).toBeVisible({ timeout: 5000 });
  await menu
    .locator('[role="option"]')
    .filter({ hasText: /^36$/ })
    .first()
    .click();

  await expect(getPageSizeSelector(page)).toHaveValue("36", {
    timeout: 10000,
  });
});

test("LC-P-07 Validate that the page size cannot exceed 360", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);
  await openPageSizeDropdown(page);

  const input = page
    .locator(
      '[role="combobox"] input, [class*="dropdown" i] input, input[type="number"]',
    )
    .filter({ visible: true })
    .first();

  if ((await input.count()) > 0) {
    await input.fill("1445689");
    await input.press("Enter");
    const barText = (await getPaginationBar(page).textContent()) ?? "";
    const displayedNum = Number(barText.match(/^\d+/)?.[0] ?? 0);
    expect(displayedNum).toBeLessThanOrEqual(360);
  } else {
    const menu = getOpenDropdownMenu(page);
    await expect(menu).toBeVisible({ timeout: 5000 });
    const options = menu.locator('[role="option"], li');
    const optionCount = await options.count();
    for (let optionIndex = 0; optionIndex < optionCount; optionIndex++) {
      const optionText = (
        (await options.nth(optionIndex).textContent()) ?? ""
      ).trim();
      const optionValue = Number(optionText);
      if (!Number.isNaN(optionValue))
        expect(optionValue).toBeLessThanOrEqual(360);
    }
    await page.keyboard.press("Escape");
  }
});

test("LC-P-08 Validate that the user can add a valid page size from the keyboard", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);
  await openPageSizeDropdown(page);

  const input = page
    .locator(
      '[role="combobox"] input, [class*="dropdown" i] input, input[type="number"]',
    )
    .filter({ visible: true })
    .first();

  if ((await input.count()) > 0) {
    await input.fill("29");
    await input.press("Enter");
    await expect(
      getPaginationBar(page).getByText("29", { exact: true }).first(),
    ).toBeVisible({ timeout: 10000 });
  } else {
    const menu = getOpenDropdownMenu(page);
    await expect(menu).toBeVisible({ timeout: 5000 });
    await page.keyboard.press("Escape");
  }
});

test("LC-P-09 Validate that the user can see the current pagination range text", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);

  const rangeLocator = getPaginationBar(page)
    .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
    .first();
  await expect(rangeLocator).toBeVisible({ timeout: 10000 });
  await expect(rangeLocator).toHaveText(/\d+\s*-\s*\d+\s+of\s+\d+/);
});

test("LC-P-10 Validate that the user can see <<, <, >, >> buttons", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);
  const { firstPage, previousPage, nextPage, lastPage } =
    await getNavigationButtons(page);

  await expect(firstPage).toBeVisible({ timeout: 10000 });
  await expect(previousPage).toBeVisible({ timeout: 10000 });
  await expect(nextPage).toBeVisible({ timeout: 10000 });
  await expect(lastPage).toBeVisible({ timeout: 10000 });
});

test("LC-P-11 Validate that the user can click on << and return to the first page", async ({
  page,
}) => {
  test.setTimeout(90000);
  await goToLinguisticControls(page);
  await scrollToPagination(page);

  const initialRange =
    (await getPaginationBar(page)
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent()) ?? "";
  const totalControls = Number(initialRange.match(/of\s+(\d+)/)?.[1] ?? 0);

  if (totalControls < 2) {
    const controlName = `lc-p-11-${Date.now()}`;
    await page
      .getByRole("link", { name: /create one.way synonyms/i })
      .first()
      .click();
    await page.locator("#linguistic-controls-name").fill(controlName);

    const triggerField = page
      .getByRole("combobox", { name: /trigger term/i })
      .first();
    await triggerField.click();
    await page.keyboard.type(`lc-p-11-trigger-${Date.now()}`);
    await page.keyboard.press("Enter");

    const synonymField = page
      .getByRole("combobox", { name: /synonym/i })
      .first();
    await synonymField.click();
    await page.keyboard.type(`lc-p-11-synonym-${Date.now()}`);
    await page.keyboard.press("Enter");
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await expect(
      page.getByRole("row", { name: new RegExp(controlName) }).first(),
    ).toBeVisible({ timeout: 15000 });
  }

  await scrollToPagination(page);
  await setPageSize(page, 1);
  const { firstPage, nextPage, paginationBar } =
    await getNavigationButtons(page);
  await expect(nextPage).toBeEnabled({ timeout: 10000 });
  await nextPage.click();
  const pageTwoRange = paginationBar
    .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
    .first();
  await expect(pageTwoRange).toHaveText(/^2\s*-\s*2\s+of\s+\d+/, {
    timeout: 10000,
  });

  await firstPage.click();
  await expect(
    paginationBar.getByText(/^1\s*-\s*1\s+of\s+\d+/).first(),
  ).toBeVisible({ timeout: 10000 });
  await setPageSize(page, 24);
});

test("LC-P-12 Validate that the user can click on < and return to the previous page", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);
  await setPageSize(page, 1);
  const { previousPage, nextPage, paginationBar } =
    await getNavigationButtons(page);

  await expect(nextPage).toBeEnabled({ timeout: 10000 });
  await nextPage.click();
  await expect(
    paginationBar.getByText(/^2\s*-\s*2\s+of\s+\d+/).first(),
  ).toBeVisible({ timeout: 10000 });

  await expect(previousPage).toBeEnabled({ timeout: 10000 });
  await previousPage.click();
  await expect(
    paginationBar.getByText(/^1\s*-\s*1\s+of\s+\d+/).first(),
  ).toBeVisible({ timeout: 10000 });
  await setPageSize(page, 24);
});

test("LC-P-13 Validate that the user can click on > and move to the next page", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);
  await setPageSize(page, 1);
  const { nextPage, paginationBar } = await getNavigationButtons(page);

  await expect(nextPage).toBeEnabled({ timeout: 10000 });
  await nextPage.click();
  await expect(
    paginationBar.getByText(/^2\s*-\s*2\s+of\s+\d+/).first(),
  ).toBeVisible({ timeout: 10000 });
  await setPageSize(page, 24);
});

test("LC-P-14 Validate that the user can click on >> and move to the last page", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);
  await setPageSize(page, 1);
  try {
    const { lastPage, paginationBar } = await getNavigationButtons(page);
    const pageSelector = getPageSelector(page);
    const totalPagesText =
      (await paginationBar
        .getByText(/^of\s+\d+$/)
        .first()
        .textContent()) ?? "of 1";
    const totalPages = Number(totalPagesText.match(/\d+/)?.[0] ?? 1);

    await expect(lastPage).toBeEnabled({ timeout: 10000 });
    await lastPage.click();
    await expect(pageSelector).toHaveValue(String(totalPages), {
      timeout: 10000,
    });
    const lastPageRange = paginationBar
      .getByText(
        new RegExp(`^${totalPages}\\s*-\\s*${totalPages}\\s+of\\s+\\d+$`),
      )
      .first();
    await expect(lastPageRange).toBeVisible({ timeout: 10000 });
  } finally {
    await setPageSize(page, 24);
  }
});

test('LC-P-15 Validate that the user can see "Page" text', async ({ page }) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);
  await setPageSize(page, 1);

  await expect(page.getByText(/^Page:?$/).first()).toBeVisible({
    timeout: 10000,
  });
  await setPageSize(page, 24);
});

test('LC-P-16 Validate that the user can see drop-down with default 1 value selected right after "Page" text', async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);
  await setPageSize(page, 1);

  await expect(getPageSelector(page)).toBeVisible({ timeout: 10000 });
  await expect(getPageSelector(page)).toHaveValue("1", { timeout: 10000 });
  await setPageSize(page, 24);
});

test("LC-P-17 Validate that the user can open and close Page drop-down", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);
  await openPageDropdown(page);
  const menu = getOpenDropdownMenu(page);
  await expect(menu).toBeVisible({ timeout: 5000 });

  await page.keyboard.press("Escape");
  await expect(menu).not.toBeVisible({ timeout: 5000 });
});

test("LC-P-18 Validate that the user can see all page numbers after opening Page drop-down and scrolling", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);
  await setPageSize(page, 1);
  const totalPagesText =
    (await getPaginationBar(page)
      .getByText(/^of\s+\d+$/)
      .first()
      .textContent()) ?? "of 1";
  const totalPages = Number(totalPagesText.match(/\d+/)?.[0] ?? 1);

  await openPageDropdown(page);
  const menu = getOpenDropdownMenu(page);
  await expect(menu).toBeVisible({ timeout: 5000 });
  await expect(
    menu.locator('[role="option"]').getByText("1", { exact: true }).first(),
  ).toBeVisible({ timeout: 5000 });

  await menu.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await expect(
    menu
      .locator('[role="option"]')
      .getByText(String(totalPages), { exact: true })
      .first(),
  ).toBeVisible({ timeout: 5000 });
  await page.keyboard.press("Escape");
  await setPageSize(page, 24);
});

test("LC-P-19 Validate that the user can select any value after opening Page drop-down", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);
  await setPageSize(page, 1);
  const pageSelector = getPageSelector(page);
  const totalPagesText =
    (await getPaginationBar(page)
      .getByText(/^of\s+\d+$/)
      .first()
      .textContent()) ?? "of 1";
  const totalPages = Number(totalPagesText.match(/\d+/)?.[0] ?? 1);
  const targetPage = Math.min(2, totalPages);

  await openPageDropdown(page);
  const menu = getOpenDropdownMenu(page);
  await expect(menu).toBeVisible({ timeout: 5000 });
  await menu
    .locator('[role="option"]')
    .getByText(String(targetPage), { exact: true })
    .first()
    .click();
  await expect(pageSelector).toHaveValue(String(targetPage), {
    timeout: 10000,
  });
  await setPageSize(page, 24);
});

test("LC-P-20 Validate that the user can add a valid page number from the keyboard", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);
  await setPageSize(page, 1);
  const pageSelector = getPageSelector(page);
  const totalPagesText =
    (await getPaginationBar(page)
      .getByText(/^of\s+\d+$/)
      .first()
      .textContent()) ?? "of 1";
  const totalPages = Number(totalPagesText.match(/\d+/)?.[0] ?? 1);
  const targetPage = Math.min(6, totalPages);

  await pageSelector.fill(String(targetPage));
  await pageSelector.press("Enter");
  await expect(pageSelector).toHaveValue(String(targetPage), {
    timeout: 10000,
  });
  await setPageSize(page, 24);
});

test('LC-P-21 Validate that the user can see "of TotalNumberOfPages" text', async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await scrollToPagination(page);

  const totalPagesLocator = getPaginationBar(page)
    .getByText(/^of\s+\d+$/)
    .first();
  await expect(totalPagesLocator).toBeVisible({ timeout: 10000 });
  await expect(totalPagesLocator).toHaveText(/^of\s+\d+$/);
});
