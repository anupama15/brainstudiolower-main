import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

const FILTER_SETS_TOOLTIP =
  'Filter Sets allow you to filter your Product Recommendations and narrow the results based on attrributes. There are two ways to apply filters to your Product Recommendations carousel, placement, or shelf. The first is applying the attributes and values in the table below, and the second is through the raw filter input. The list of products in the response is narrowed down to products where the expression evaluates to true. Note: A product attribute can only be used as a filter if the "filterable" product attribute is set to "Yes".';

/** Opens the Filter Sets list page for the env's collection. Filter Sets is
 *  COLLECTION-scoped (no area selector in the UI) and the route uses camelCase:
 *  /merchandising/filterSets/{collection}. */
async function goToFilterSets(page: Page) {
  const { collection } = getTestTarget();

  await page.goto(`/merchandising/filterSets/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** The pagination "X - Y of Z" range text locator. */
function rangeText(page: Page): Locator {
  return page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first();
}

/** The "[N] Filter Sets" counter (e.g. "13 Filter Sets"). */
function counterText(page: Page): Locator {
  return page.getByText(/^\s*\d+\s+Filter Sets\s*$/i).first();
}

/** Reads the integer N from the "[N] Filter Sets" counter. */
async function readCounter(page: Page): Promise<number> {
  const t =
    (await counterText(page)
      .textContent()
      .catch(() => "")) ?? "";
  return Number(t.match(/(\d+)/)?.[1] ?? 0);
}

/** The Search input on the Filter Sets page. */
function searchInput(page: Page): Locator {
  return page.getByRole("textbox", { name: /search/i }).first();
}

/** The Search "x" (clear) button — the trailing icon inside the search field. */
function searchClearBtn(page: Page): Locator {
  const searchRow = page
    .locator(".MuiInputBase-root")
    .filter({ has: searchInput(page) })
    .first();
  return searchRow.locator(".icon-wrapper-class").last();
}

/** Data rows of the Filter Sets MUI DataGrid. */
function gridRows(page: Page): Locator {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

/** Display Name (2nd cell after the checkbox) of the given row. */
async function rowName(row: Locator): Promise<string> {
  return ((await row.getByRole("gridcell").nth(2).innerText()) ?? "").trim();
}

/** Last Modified (3rd cell after the checkbox) of the given row. */
async function rowLastModified(row: Locator): Promise<string> {
  return ((await row.getByRole("gridcell").nth(3).innerText()) ?? "").trim();
}

/** Skips the current test when the active collection has no Filter Sets
 *  ("No data available" row, 0 counter). The collection-specific data setup
 *  is out of scope for these UI tests. */
async function skipIfNoFilterSets(page: Page) {
  const noData = await page
    .getByText(/no data available/i)
    .first()
    .isVisible()
    .catch(() => false);
  if (noData || (await readCounter(page)) === 0) {
    test.skip(true, "No filter sets exist on the active collection");
  }
}

const MIN_FILTER_SETS = 26; // > 24 so the list spans more than one page

/** Total filter set count read from the pagination range ("… of N"). */
async function totalFilterSets(page: Page): Promise<number> {
  const t =
    (await rangeText(page)
      .textContent()
      .catch(() => "")) ?? "";
  return Number(t.match(/of\s+(\d+)/)?.[1] ?? 0);
}

/** The pagination footer (holds the range, "Page" label and the nav buttons). */
function paginationFooter(page: Page): Locator {
  return page
    .locator("div")
    .filter({ has: page.getByText(/^Page$/, { exact: true }) })
    .filter({ has: page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/) })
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

/** Returns a random lowercase-letters-only string. The Filter Set Name field
 *  rejects digits ("Must contain only letters or symbols"). */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

/** Opens the Filter Set create page. */
async function openCreatePage(page: Page) {
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Creates a Filter Set with a unique alpha-only name using the "Create raw
 *  filter" mode (avoids the facet-autocomplete dependency of the table mode).
 *  Returns the chosen name. After CREATE the user lands back on the list page
 *  where the new filter set is located. */
async function createFilterSet(
  page: Page,
  name: string,
  rawFilter = 'colors: ANY("red")',
): Promise<string> {
  await openCreatePage(page);
  await page.getByText(/create raw filter/i).click();
  await page.waitForTimeout(600);
  await page.locator('input[name="rawFilter"]').fill(rawFilter);
  await page.waitForTimeout(300);
  await page.locator('input[name="name"]').fill(name);
  await page.waitForTimeout(300);
  const createBtn = page.getByRole("button", { name: /^create$/i }).first();
  await createBtn.click();
  // Land on the list page (any URL that's not the create page is OK)
  await page.waitForURL((u) => !/_create/.test(u.toString()), {
    timeout: 20000,
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
  return name;
}

/** Seeds the collection with > MIN_FILTER_SETS filter sets so pagination is
 *  exercised. Runs in test.beforeAll. */
async function ensureMinFilterSets(page: Page) {
  await goToFilterSets(page);
  let total = await totalFilterSets(page);
  let guard = 0;
  while (total < MIN_FILTER_SETS) {
    await createFilterSet(page, `ccfssetup${randAlpha(8)}`);
    total = await totalFilterSets(page);
    if (++guard > MIN_FILTER_SETS + 5) break;
  }
}

test.describe("Filter Sets Table", () => {
  test.setTimeout(120000);

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(600000);
    const testEnv = process.env.TEST_ENV || "lower";
    const baseURL =
      testEnv === "upper"
        ? "https://cc.gbiqa.groupbycloud.com"
        : "https://cc.gbiqa-lo.groupbycloud.com";
    const authFile =
      testEnv === "upper"
        ? "./playwright/.auth/auth-upper.json"
        : "./playwright/.auth/auth-lower.json";
    const context = await browser.newContext({
      storageState: authFile,
      baseURL,
    });
    const page = await context.newPage();
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await ensureMinFilterSets(page);
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
    await goToFilterSets(page);
  });

  test("01.Validate that the user is able to see the list of fields on MERCHANDISING -> Filter Sets page", async ({
    page,
  }) => {
    // 2. Filter Sets header
    await expect(
      page.getByText("Filter Sets", { exact: true }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 1. "i" info button with the Filter Sets tooltip
    //    The tooltip text contains double quotes around "filterable" and "Yes",
    //    which break a raw [aria-label="..."] selector. Match by aria-label
    //    prefix instead, then hover and assert the full tooltip text.
    const infoIcon = page
      .locator('[aria-label^="Filter Sets allow you to filter"]')
      .first();
    await expect(infoIcon).toBeVisible({ timeout: 10000 });
    await infoIcon.hover();
    await expect(page.getByRole("tooltip")).toContainText(FILTER_SETS_TOOLTIP, {
      timeout: 5000,
    });

    // 3. CREATE button
    await expect(
      page.getByRole("link", { name: /create/i }).first(),
    ).toBeVisible();

    // 4. Search line + "[N] Filter Sets" counter (e.g. "13 Filter Sets")
    await expect(
      page.getByRole("textbox", { name: /search/i }).first(),
    ).toBeVisible();
    // Grid UI renders the counter with display:none; the visible total is in the pagination footer.
    await expect(counterText(page)).toBeAttached({ timeout: 10000 });
    await expect(rangeText(page)).toBeVisible({ timeout: 10000 });
    expect(await readCounter(page)).toBe(await totalFilterSets(page));

    // 6. Only my filter sets checkbox
    await expect(
      page.getByRole("checkbox", { name: /only my filter sets/i }),
    ).toBeVisible();

    // 7. Recently updated checkbox
    await expect(
      page.getByRole("checkbox", { name: /recently updated/i }),
    ).toBeVisible();

    // 8. FILTERS button
    await expect(
      page.getByRole("button", { name: /^filters$/i }),
    ).toBeVisible();

    // 9. Table with columns: checkbox | Status | Name | Last Modified
    const table = page.getByRole("grid").first();
    await expect(table).toBeVisible();
    const headerRow = table
      .getByRole("row")
      .filter({ has: page.getByRole("columnheader") })
      .first();
    await expect(headerRow.getByRole("checkbox").first()).toBeVisible();
    await expect(headerRow.getByText(/^status$/i).first()).toBeVisible();
    await expect(headerRow.getByText(/^name$/i).first()).toBeVisible();
    await expect(headerRow.getByText(/last modified/i).first()).toBeVisible();

    // 10. Pagination
    await expect(rangeText(page)).toBeVisible({ timeout: 10000 });
  });

  test("02.Validate that the user can start Search by Filter Set Name and Last Modified from 1 symbol and get valid results", async ({
    page,
  }) => {
    await skipIfNoFilterSets(page);

    const firstRow = gridRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    const name = await rowName(firstRow);
    const lastMod = await rowLastModified(firstRow);
    expect(name.length).toBeGreaterThan(0);
    expect(lastMod.length).toBeGreaterThan(0);

    // Search by the 1st symbol of Name → matching row stays visible
    // Search by the 1st symbol of Name → results stay visible (the original
    // row must still be among them, but we can't rely on hasText matching the
    // raw name when it contains punctuation, so just assert rows are present).
    const search = searchInput(page);
    await search.fill(name[0]);
    await page.waitForTimeout(800);
    await expect(gridRows(page).first()).toBeVisible({
      timeout: 10000,
    });
    expect(await gridRows(page).count()).toBeGreaterThan(0);

    // Search by the full Name → every visible row matches it
    await search.fill(name);
    await page.waitForTimeout(800);
    const rowsByName = gridRows(page);
    // At least one row remains (the original). Note: we can't filter by the
    // raw `name` here because names containing parentheses or punctuation
    // may render with internal whitespace in the DOM, breaking hasText.
    await expect(rowsByName.first()).toBeVisible({ timeout: 10000 });
    const nameCount = await rowsByName.count();
    expect(nameCount).toBeGreaterThan(0);
    for (let i = 0; i < nameCount; i++) {
      expect((await rowName(rowsByName.nth(i))).toLowerCase()).toContain(
        name.toLowerCase(),
      );
    }

    // Clear, then search by the 1st symbol of Last Modified
    await search.fill("");
    await page.waitForTimeout(500);
    await search.fill(lastMod[0]);
    await page.waitForTimeout(800);
    // Results should be present (the original row's Last Modified starts with
    // that char, so the list cannot be empty).
    await expect(gridRows(page).first()).toBeVisible({
      timeout: 10000,
    });
    expect(await gridRows(page).count()).toBeGreaterThan(0);
  });

  test('04.Validate that the user can click on "X" btn to clear added search query in Search line', async ({
    page,
  }) => {
    const search = searchInput(page);
    await search.fill("a");
    await page.waitForTimeout(800);

    // Clear "x" appears, click it → input becomes empty
    const clearBtn = searchClearBtn(page);
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
    await clearBtn.click();
    await page.waitForTimeout(500);

    await expect(search).toHaveValue("", { timeout: 5000 });
  });

  test('05.Validate that the user is NOT able to see "X" btn in Search line when the field is empty', async ({
    page,
  }) => {
    const search = searchInput(page);
    await expect(search).toHaveValue("");

    // The Search row contains exactly one icon when the field is empty (the
    // magnifier). The clear "x" is only rendered while the field has content.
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

  test("06.Validate that [number_of_filterSets_on_the_page] Filter Sets counter changes according to the number of Filter Sets on the page", async ({
    page,
  }) => {
    await skipIfNoFilterSets(page);

    // Initial counter — total filter sets in the active collection
    const initial = await readCounter(page);
    expect(initial).toBeGreaterThan(0);

    // Filter the list down by typing the first row's Name
    const firstRow = gridRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    const name = await rowName(firstRow);

    const search = searchInput(page);
    await search.fill(name);
    await page.waitForTimeout(1200);

    // Counter must drop and match the number of currently visible rows
    const filtered = await readCounter(page);
    expect(filtered).toBeLessThanOrEqual(initial);
    expect(filtered).toBe(await gridRows(page).count());

    // Clear → counter goes back to the initial total
    await search.fill("");
    await page.waitForTimeout(1200);
    expect(await readCounter(page)).toBe(initial);
  });

  test("08.Validate that the Pagination works correctly for Merchandising-> Filter Sets page", async ({
    page,
  }) => {
    // Setup guarantees > 24 filter sets so the list spans more than one page
    const total = await totalFilterSets(page);
    expect(total).toBeGreaterThan(24);

    // Initial range: "1 - N"
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // Click ">" — range no longer starts at "1 -"
    let nav = await navButtons(page);
    await nav.next.click();
    await page.waitForTimeout(1200);
    await expect(rangeText(page)).not.toHaveText(/^\s*1\s*-/, {
      timeout: 10000,
    });

    // Click "<" — back to "1 -"
    nav = await navButtons(page);
    await nav.prev.click();
    await page.waitForTimeout(1200);
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // Click ">>" — range ends at the total (Y == N in "X - Y of N")
    nav = await navButtons(page);
    await nav.last.click();
    await page.waitForTimeout(1200);
    const lastRange = (await rangeText(page).textContent()) ?? "";
    const m = lastRange.match(/\d+\s*-\s*(\d+)\s+of\s+(\d+)/);
    expect(m, `unexpected range text: ${lastRange}`).not.toBeNull();
    expect(Number(m![1])).toBe(Number(m![2]));
    // ">" and ">>" disabled on the last page
    nav = await navButtons(page);
    await expect(nav.last).toBeDisabled({ timeout: 5000 });
    await expect(nav.next).toBeDisabled({ timeout: 5000 });

    // Click "<<" — back to first page ("1 -")
    nav = await navButtons(page);
    await nav.first.click();
    await page.waitForTimeout(1200);
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });
    nav = await navButtons(page);
    await expect(nav.first).toBeDisabled({ timeout: 5000 });
    await expect(nav.prev).toBeDisabled({ timeout: 5000 });
  });

  test("09.Validate that the user can create a Filter Set and he will be redirected to the page where Filter Set is located (e.g. 2nd)", async ({
    page,
  }) => {
    test.setTimeout(240000);
    // The list spans more than one page (setup guarantees > 24 filter sets)
    expect(await totalFilterSets(page)).toBeGreaterThan(24);

    const name = `ccfsredir${randAlpha(8)}`;
    await createFilterSet(page, name);

    // After creation the user lands on the page that contains the new filter set
    await expect(gridRows(page).filter({ hasText: name }).first()).toBeVisible({
      timeout: 15000,
    });

    // ...and that is NOT the first page (range no longer starts at "1 -")
    const t = (await rangeText(page).textContent()) ?? "";
    expect(t).not.toMatch(/^\s*1\s*-\s*\d+\s+of/);
  });

  test("10.Validate that the user can create a Filter Set and use << / < / > / >> buttons to reach and stay on the page where the new Filter Set is located", async ({
    page,
  }) => {
    test.setTimeout(240000);
    expect(await totalFilterSets(page)).toBeGreaterThan(24);

    const name = `ccfsnav${randAlpha(8)}`;
    await createFilterSet(page, name);

    // Creation lands on the page with the new filter set
    await expect(gridRows(page).filter({ hasText: name }).first()).toBeVisible({
      timeout: 15000,
    });

    // Go to the first page via "<<": the new filter set is no longer shown
    let nav = await navButtons(page);
    await nav.first.click();
    await page.waitForTimeout(1200);
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });
    await expect(gridRows(page).filter({ hasText: name })).toHaveCount(0);

    // Go to the last page via ">>": verify we are on the last page
    // (">>" and ">" buttons become disabled).
    nav = await navButtons(page);
    await nav.last.click();
    await page.waitForTimeout(1200);
    nav = await navButtons(page);
    await expect(nav.last).toBeDisabled({ timeout: 5000 });
    await expect(nav.next).toBeDisabled({ timeout: 5000 });

    // The new filter set may not be on the absolute last page when there are
    // many existing items (sort order puts it on a middle page).  Navigate
    // backwards with "<" until the item is found or we reach page 1.
    let found = (await gridRows(page).filter({ hasText: name }).count()) > 0;
    for (let p = 0; p < 15 && !found; p++) {
      nav = await navButtons(page);
      if (await nav.prev.isDisabled()) break;
      await nav.prev.click();
      await page.waitForTimeout(800);
      found = (await gridRows(page).filter({ hasText: name }).count()) > 0;
    }
    await expect(gridRows(page).filter({ hasText: name }).first()).toBeVisible({
      timeout: 5000,
    });
  });
});
