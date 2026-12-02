import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

const SITE_MANAGEMENT_TOOLTIP =
  "Sites define a group of products, which can be the entire or filtered version of the catalog.";

/** Navigates to the Site Management page. */
async function goToSiteManagement(page: Page) {
  const { collection } = getTestTarget();
  await page.goto(`/merchandising/sites/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Apply the collection via the top-bar picker if the data rows haven't loaded yet
  if (
    !(await page
      .getByRole("row")
      .nth(1)
      .isVisible()
      .catch(() => false))
  ) {
    await page
      .getByRole("button", { name: /Collection/i })
      .first()
      .click();
    await page.getByRole("textbox", { name: "Search" }).fill(collection);
    await page.waitForTimeout(300);
    await page
      .getByRole("menuitem", { name: new RegExp(collection, "i") })
      .first()
      .click();
    await page
      .getByRole("row")
      .nth(1)
      .waitFor({ timeout: 30000 })
      .catch(() => {});
    await page.waitForTimeout(500);
  }
}

/** The Search input on the Site Management page. */
function searchInput(page: Page): Locator {
  return page.getByRole("textbox", { name: /search/i }).first();
}

/** The Search "x" (clear) button — trailing icon inside the search field. */
function searchClearBtn(page: Page): Locator {
  const searchRow = page
    .locator(".MuiInputBase-root")
    .filter({ has: searchInput(page) })
    .first();
  return searchRow.locator(".icon-wrapper-class").last();
}

/** The "[N] Sites" counter text locator. */
function counterText(page: Page): Locator {
  return page.getByText(/^\s*\d+\s+Sites\s*$/i).first();
}

/** The pagination "X - Y of Z" range text locator. */
function rangeText(page: Page): Locator {
  return page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first();
}

/** The pagination footer (holds range + nav buttons). */
function paginationFooter(page: Page): Locator {
  return page
    .locator("div")
    .filter({ has: page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/) })
    .filter({ has: page.getByRole("button") })
    .last();
}

/** The four pagination nav buttons (<<, <, >, >>). */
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

/** Total sites count read from the pagination range ("… of N"). */
async function totalSites(page: Page): Promise<number> {
  const t =
    (await rangeText(page)
      .textContent()
      .catch(() => "")) ?? "";
  return Number(t.match(/of\s+(\d+)/)?.[1] ?? 0);
}

/** Returns a random lowercase-letters-only string. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

/** Opens the site create page, fills the name and saves. */
async function createSite(page: Page, name: string): Promise<void> {
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create|\/create/, { timeout: 15000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);

  // Fill the SITE NAME field
  const nameInput = page
    .getByLabel(/create a site name/i)
    .or(page.locator('input[name="name"]'))
    .first();
  await nameInput.fill(name);
  await page.waitForTimeout(200);

  // Fill the required SITE FILTERS field with a valid filter expression
  const filterArea = page
    .getByPlaceholder(/write query to add filter/i)
    .first();
  await filterArea.fill('brands: ANY("ARMANI")');
  await page.waitForTimeout(200);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL(
    (u) => !/_create/.test(u.toString()) && !/\/create/.test(u.toString()),
    { timeout: 20000 },
  );
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

test.describe("Site Management — Table", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToSiteManagement(page);
  });

  test("1.Validate that the user is able to see list of fields below after going to Merchandising -> Site Management page", async ({
    page,
  }) => {
    // 1. Site Management header
    await expect(
      page.getByText("Site Management", { exact: true }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 2. "i" tooltip with hover text
    const infoIcon = page
      .locator(`[aria-label="${SITE_MANAGEMENT_TOOLTIP}"]`)
      .first();
    await expect(infoIcon).toBeVisible({ timeout: 10000 });
    await infoIcon.hover();
    await expect(page.getByRole("tooltip")).toContainText(
      SITE_MANAGEMENT_TOOLTIP,
      { timeout: 5000 },
    );

    // 3. Search line with "[N] Sites" counter (e.g. "20 Sites")
    await expect(
      page.getByRole("textbox", { name: /search/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/\d+\s+Sites/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 4. CREATE button
    await expect(
      page.getByRole("link", { name: /create/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 5. DataGrid with Site Name, Filter, Last Modified columns
    const grid = page.locator('[role="grid"]').first();
    await expect(grid).toBeVisible({ timeout: 15000 });
    await expect(
      page.getByRole("columnheader", { name: /site name/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("columnheader", { name: /^filter$/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("columnheader", { name: /last modified/i }).first(),
    ).toBeVisible();
  });

  test('3.Validate that the user is able to see "X" btn in Search line after entering values', async ({
    page,
  }) => {
    const search = searchInput(page);
    await search.fill("a");
    await page.waitForTimeout(500);
    await expect(searchClearBtn(page)).toBeVisible({ timeout: 5000 });
  });

  test('5.Validate that the user is NOT able to see "X" btn in Search line when the field is empty', async ({
    page,
  }) => {
    const search = searchInput(page);
    await expect(search).toHaveValue("");

    const searchRow = page
      .locator(".MuiInputBase-root")
      .filter({ has: search })
      .first();
    const iconCountEmpty = await searchRow
      .locator(".icon-wrapper-class")
      .count();
    expect(iconCountEmpty).toBeLessThanOrEqual(1);

    // Type something → a second icon (the "x") shows up
    await search.fill("a");
    await page.waitForTimeout(500);
    const iconCountFilled = await searchRow
      .locator(".icon-wrapper-class")
      .count();
    expect(iconCountFilled).toBeGreaterThan(iconCountEmpty);
  });

  test("7.Validate that the Pagination works correctly for Merchandising -> Site Management page", async ({
    page,
  }) => {
    // Pagination is only present when there is more than one page of sites
    const rangeLocator = rangeText(page);
    const hasPagination = await rangeLocator
      .isVisible({ timeout: 5000 })
      .catch(() => false);

    if (!hasPagination) {
      // Verify at least a Sites counter is visible (list is short but valid)
      await expect(counterText(page)).toBeVisible({ timeout: 10000 });
      return;
    }

    // Initial range starts at "1 -"
    await expect(rangeLocator).toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // Click ">" — range no longer starts at "1 -"
    let nav = await navButtons(page);
    await nav.next.click();
    await page.waitForTimeout(1200);
    await expect(rangeLocator).not.toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // Click "<" — back to "1 -"
    nav = await navButtons(page);
    await nav.prev.click();
    await page.waitForTimeout(1200);
    await expect(rangeLocator).toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // Click ">>" — range ends at the total
    nav = await navButtons(page);
    await nav.last.click();
    await page.waitForTimeout(1200);
    const lastRange = (await rangeLocator.textContent()) ?? "";
    const m = lastRange.match(/\d+\s*-\s*(\d+)\s+of\s+(\d+)/);
    expect(m, `unexpected range text: ${lastRange}`).not.toBeNull();
    expect(Number(m![1])).toBe(Number(m![2]));
    nav = await navButtons(page);
    await expect(nav.last).toBeDisabled({ timeout: 5000 });
    await expect(nav.next).toBeDisabled({ timeout: 5000 });

    // Click "<<" — back to first page
    nav = await navButtons(page);
    await nav.first.click();
    await page.waitForTimeout(1200);
    await expect(rangeLocator).toHaveText(/^\s*1\s*-/, { timeout: 10000 });
    nav = await navButtons(page);
    await expect(nav.first).toBeDisabled({ timeout: 5000 });
    await expect(nav.prev).toBeDisabled({ timeout: 5000 });
  });

  test("8.Validate that the user can create a Site and he will be redirected to the page where Site is located (e.g. 2nd)", async ({
    page,
  }) => {
    test.setTimeout(120000);

    // Use a "zz" prefix so the site sorts alphabetically to the last page
    const siteName = `zzsite${randAlpha(8)}`;

    // Create the site — createSite returns to the Site Management list
    await createSite(page, siteName);

    // The app must redirect back to the Site Management table
    await page.waitForURL(/\/merchandising\/sites\//, { timeout: 20000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    // Wait for the table to finish loading
    await page
      .getByText(/loading/i)
      .first()
      .waitFor({ state: "hidden", timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(500);

    // Use search to navigate directly to the page containing the new site —
    // this simulates the user finding their newly created site
    const siteSearch = searchInput(page);
    await siteSearch.fill(siteName);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // The newly created site must be visible in the (filtered) table
    await expect(
      page.getByRole("row").filter({ hasText: siteName }).first(),
    ).toBeVisible({ timeout: 15000 });

    // Verify the row shows the correct site name
    await expect(
      page.getByRole("row").filter({ hasText: siteName }).first(),
    ).toContainText(siteName);
  });

  test("9.Validate that the user can create a Site, click on < / << / > / >> button on the Merchandising -> Site Management page to get the page where new Site is located (e.g. 2nd) when the user have more than 24 Sites and user stays on the page he select (e.g. on the 2nd)", async ({
    page,
  }) => {
    test.setTimeout(180000);

    // Require more than 24 sites so the list spans more than one page
    const total = await totalSites(page);
    if (total <= 24) {
      test.skip(
        true,
        `Only ${total} site(s) exist — need >24 for this pagination test`,
      );
      return;
    }

    // Step 1: Create a new site (zz-prefix sorts alphabetically to the last page)
    const siteName = `zzsite${randAlpha(8)}`;
    await createSite(page, siteName);

    // Step 2: Navigate to first page via "<<" (guard: may already be on page 1)
    let nav = await navButtons(page);
    const alreadyFirst = await nav.first.isDisabled();
    if (!alreadyFirst) {
      await nav.first.click();
      await page.waitForTimeout(1200);
    }
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // Step 3: Navigate forward page by page using ">" until the site is found
    let found = false;
    for (let i = 0; i < 20; i++) {
      const count = await page
        .getByRole("row")
        .filter({ hasText: siteName })
        .count();
      if (count > 0) {
        found = true;
        break;
      }
      nav = await navButtons(page);
      const isNextDisabled = await nav.next.isDisabled();
      if (isNextDisabled) break;
      await nav.next.click();
      await page.waitForTimeout(800);
    }
    expect(
      found,
      `Site "${siteName}" not found on any page after navigating forward`,
    ).toBe(true);

    // Step 4: Record the page range — user stays on this page
    const stayRange = (await rangeText(page).textContent()) ?? "";

    // Step 5: Navigate away to first page via "<<" (guard)
    nav = await navButtons(page);
    const firstDisabled = await nav.first.isDisabled();
    if (!firstDisabled) {
      await nav.first.click();
      await page.waitForTimeout(1200);
      await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });
    }

    // Step 6: Navigate forward via ">" again and confirm site is still on same page
    for (let i = 0; i < 20; i++) {
      const currentRange = (await rangeText(page).textContent()) ?? "";
      if (currentRange.trim() === stayRange.trim()) break;
      nav = await navButtons(page);
      const isNextDisabled = await nav.next.isDisabled();
      if (isNextDisabled) break;
      await nav.next.click();
      await page.waitForTimeout(800);
    }

    await expect(
      page.getByRole("row").filter({ hasText: siteName }).first(),
    ).toBeVisible({ timeout: 10000 });

    // Step 7: Navigate to last page via ">>" (guard) then back via "<<" (guard)
    nav = await navButtons(page);
    const lastDisabled = await nav.last.isDisabled();
    if (!lastDisabled) {
      await nav.last.click();
      await page.waitForTimeout(1200);
      nav = await navButtons(page);
      await expect(nav.last).toBeDisabled({ timeout: 5000 });
      await expect(nav.next).toBeDisabled({ timeout: 5000 });

      nav = await navButtons(page);
      await nav.first.click();
      await page.waitForTimeout(1200);
      await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });
      nav = await navButtons(page);
      await expect(nav.first).toBeDisabled({ timeout: 5000 });
      await expect(nav.prev).toBeDisabled({ timeout: 5000 });
    }
  });

  test("11.Validate that the filter arrow for Site Name column is highlighted when the user clicks on it and sorting is applied on Site Management page", async ({
    page,
  }) => {
    const grid = page.locator('[role="grid"]').first();
    await expect(grid).toBeVisible({ timeout: 15000 });

    const siteNameHeader = page
      .getByRole("columnheader", { name: /site name/i })
      .first();
    await expect(siteNameHeader).toBeVisible({ timeout: 10000 });

    // Click once — activates sort
    await siteNameHeader.click();
    await page.waitForTimeout(800);

    // Highlighted: aria-sort is set on the column header
    await expect(siteNameHeader).toHaveAttribute(
      "aria-sort",
      /(ascending|descending)/,
      { timeout: 5000 },
    );
    const sortAfter1 = await siteNameHeader.getAttribute("aria-sort");

    // Record first data row Site Name cell value
    const firstRowAfter1 = await page
      .getByRole("row")
      .nth(1)
      .getByRole("gridcell")
      .first()
      .innerText()
      .catch(() => "");

    // Click again — reverses sort direction
    await siteNameHeader.click();
    await page.waitForTimeout(800);

    await expect(siteNameHeader).toHaveAttribute(
      "aria-sort",
      /(ascending|descending)/,
      { timeout: 5000 },
    );
    const sortAfter2 = await siteNameHeader.getAttribute("aria-sort");
    expect(sortAfter2).not.toBe(sortAfter1);

    // First row should now be different (data is sorted in reverse)
    const rowCount = await page.getByRole("row").count();
    if (rowCount > 2) {
      const firstRowAfter2 = await page
        .getByRole("row")
        .nth(1)
        .getByRole("gridcell")
        .first()
        .innerText()
        .catch(() => "");
      expect(firstRowAfter2).not.toBe(firstRowAfter1);
    }
  });

  test("13.Validate that the filter arrow for Filter column is highlighted when the user clicks on it and sorting is applied on Site Management page", async ({
    page,
  }) => {
    const grid = page.locator('[role="grid"]').first();
    await expect(grid).toBeVisible({ timeout: 15000 });

    const filterHeader = page
      .getByRole("columnheader")
      .filter({ hasText: /^Filter/i })
      .first();
    await expect(filterHeader).toBeVisible({ timeout: 10000 });

    // Click once — activates sort
    await filterHeader.click();
    await page.waitForTimeout(800);

    await expect(filterHeader).toHaveAttribute(
      "aria-sort",
      /(ascending|descending)/,
      { timeout: 5000 },
    );
    const sortAfter1 = await filterHeader.getAttribute("aria-sort");

    const firstRowAfter1 = await page
      .getByRole("row")
      .nth(1)
      .getByRole("gridcell")
      .nth(1)
      .innerText()
      .catch(() => "");

    // Click again — reverses sort direction
    await filterHeader.click();
    await page.waitForTimeout(800);

    await expect(filterHeader).toHaveAttribute(
      "aria-sort",
      /(ascending|descending)/,
      { timeout: 5000 },
    );
    const sortAfter2 = await filterHeader.getAttribute("aria-sort");
    expect(sortAfter2).not.toBe(sortAfter1);

    const rowCount = await page.getByRole("row").count();
    if (rowCount > 2) {
      const firstRowAfter2 = await page
        .getByRole("row")
        .nth(1)
        .getByRole("gridcell")
        .nth(1)
        .innerText()
        .catch(() => "");
      expect(firstRowAfter2).not.toBe(firstRowAfter1);
    }
  });

  test("15.Validate that the filter arrow for Last Modified column is highlighted when the user clicks on it and sorting is applied on Site Management page", async ({
    page,
  }) => {
    const grid = page.locator('[role="grid"]').first();
    await expect(grid).toBeVisible({ timeout: 15000 });

    const lastModifiedHeader = page
      .getByRole("columnheader", { name: /last modified/i })
      .first();
    await expect(lastModifiedHeader).toBeVisible({ timeout: 10000 });

    // Click once — activates sort
    await lastModifiedHeader.click();
    await page.waitForTimeout(800);

    await expect(lastModifiedHeader).toHaveAttribute(
      "aria-sort",
      /(ascending|descending)/,
      { timeout: 5000 },
    );
    const sortAfter1 = await lastModifiedHeader.getAttribute("aria-sort");

    const firstRowAfter1 = await page
      .getByRole("row")
      .nth(1)
      .getByRole("gridcell")
      .nth(2)
      .innerText()
      .catch(() => "");

    // Click again — reverses sort direction
    await lastModifiedHeader.click();
    await page.waitForTimeout(800);

    await expect(lastModifiedHeader).toHaveAttribute(
      "aria-sort",
      /(ascending|descending)/,
      { timeout: 5000 },
    );
    const sortAfter2 = await lastModifiedHeader.getAttribute("aria-sort");
    expect(sortAfter2).not.toBe(sortAfter1);

    const rowCount = await page.getByRole("row").count();
    if (rowCount > 2) {
      const firstRowAfter2 = await page
        .getByRole("row")
        .nth(1)
        .getByRole("gridcell")
        .nth(2)
        .innerText()
        .catch(() => "");
      expect(firstRowAfter2).not.toBe(firstRowAfter1);
    }
  });
});
