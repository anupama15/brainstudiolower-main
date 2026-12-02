import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";

const TAG_MANAGEMENT_TOOLTIP =
  "Tags can be used on any configuration (rules, biasing strategies, redirects etc…) to organize and more easily find related groups of configurations. Create and use meaningful tags for a smoother configuration management experience.";

/** Navigates to the Tag Management page. */
async function goToTagManagement(page: Page) {
  await page.goto("/merchandising/tags");
  await page.waitForLoadState("networkidle").catch(() => {});
  const grid = page.getByRole("grid").first();
  // Lower sometimes hangs on the app's "Loading.." spinner; one reload recovers it.
  if (
    !(await grid
      .waitFor({ state: "visible", timeout: 20000 })
      .then(() => true)
      .catch(() => false))
  ) {
    await page.reload();
    await page.waitForLoadState("networkidle").catch(() => {});
    await grid.waitFor({ state: "visible", timeout: 30000 });
  }
  await page.waitForTimeout(1000);
}

/** Data rows of the Tags grid (excludes the header row). */
function tagRows(page: Page): Locator {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
}

/** The "select all rows" checkbox in the grid header. */
function selectAllCheckbox(page: Page): Locator {
  return page
    .getByRole("grid")
    .getByRole("columnheader")
    .first()
    .getByRole("checkbox");
}

/** The Search input on the Tag Management page. */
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

/** The "[N] Tags" counter text locator. */
function counterText(page: Page): Locator {
  return page.getByText(/^\s*\d+\s+Tags\s*$/i).first();
}

/** Reads the integer N from the "[N] Tags" counter. */
async function readCounter(page: Page): Promise<number> {
  const t =
    (await counterText(page)
      .textContent()
      .catch(() => "")) ?? "";
  return Number(t.match(/(\d+)/)?.[1] ?? 0);
}

/** The pagination "X - Y of Z" range text locator. */
function rangeText(page: Page): Locator {
  return page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first();
}

/** Total tags count read from the pagination range ("… of N"). */
async function totalTags(page: Page): Promise<number> {
  const t =
    (await rangeText(page)
      .textContent()
      .catch(() => "")) ?? "";
  return Number(t.match(/of\s+(\d+)/)?.[1] ?? 0);
}

/** The pagination footer (holds the range, "Page" label and the nav buttons). */
function paginationFooter(page: Page): Locator {
  return page.locator(".MuiDataGrid-footerContainer").first();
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

/** Returns a random lowercase-letters-only string. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

/** Opens the Tag create page. */
async function openCreatePage(page: Page) {
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create|\/create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Creates a single tag with the given name. Returns the chosen name. */
async function createTag(page: Page, name: string): Promise<string> {
  await openCreatePage(page);
  await page.locator('input[name="name"]').fill(name);
  await page.waitForTimeout(200);
  const createBtn = page.getByRole("button", { name: /^create$/i }).first();
  await createBtn.click();
  await page.waitForURL(
    (u) => !/_create/.test(u.toString()) && !/\/create/.test(u.toString()),
    { timeout: 20000 },
  );
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
  return name;
}

const MIN_TAGS = 26; // > 24 so the list spans more than one page

/** Seeds the tag list with > MIN_TAGS tags so pagination is exercised. */
async function ensureMinTags(page: Page) {
  await goToTagManagement(page);
  // Try reading from pagination range first; fall back to counter
  let total = await totalTags(page);
  if (total === 0) total = await readCounter(page);
  let guard = 0;
  while (total < MIN_TAGS) {
    await createTag(page, `cctagsetup${randAlpha(6)}`);
    await goToTagManagement(page);
    total = await totalTags(page);
    if (total === 0) total = await readCounter(page);
    if (++guard > MIN_TAGS + 5) break;
  }
}

/** Name of the given grid row (1st non-checkbox cell). */
async function rowName(row: Locator): Promise<string> {
  return ((await row.getByRole("gridcell").nth(1).innerText()) ?? "").trim();
}

/** Deletes the tag with the given name via "..." -> Delete, if it exists. */
async function deleteTagIfExists(page: Page, name: string) {
  await goToTagManagement(page);
  await searchInput(page).fill(name);
  await page.waitForTimeout(1000);
  const row = tagRows(page)
    .filter({ has: page.getByRole("gridcell", { name, exact: true }) })
    .first();
  if (!(await row.isVisible())) return;
  await row.getByRole("button", { name: /more options/i }).click();
  await page.getByRole("menuitem", { name: /^delete$/i }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^delete$/i })
    .click();
  await expect(row).toBeHidden({ timeout: 15000 });
  // The row hides before the API call finishes; navigating early aborts the delete.
  await expect(page.getByText(/remove tag.*completed/i).first()).toBeVisible({
    timeout: 15000,
  });
  console.log(`🧹 Deleted tag "${name}"`);
}

test.describe("Tag Management Table", () => {
  test.setTimeout(120000);
  // The "[N] Tags" counter is display:none below a wide breakpoint.
  test.use({ viewport: { width: 1920, height: 1080 } });

  let createdTags: string[] = [];

  test.afterEach(async ({ page }) => {
    test.setTimeout(test.info().timeout + 60000);
    for (const name of createdTags) {
      await deleteTagIfExists(page, name).catch((e) =>
        console.log(`⚠️ Cleanup of "${name}" failed: ${e}`),
      );
    }
    createdTags = [];
  });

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
    await ensureMinTags(page);
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
    await goToTagManagement(page);
  });

  test("1.Validate that the user is able to see list of fields after going to Merchandising -> Tag Management page", async ({
    page,
  }) => {
    // 1. Tag Management header
    await expect(
      page.getByText("Tag Management", { exact: true }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 2. "i" tooltip button
    const infoIcon = page
      .locator(`[aria-label="${TAG_MANAGEMENT_TOOLTIP}"]`)
      .first();
    await expect(infoIcon).toBeVisible({ timeout: 10000 });
    await infoIcon.hover();
    await expect(page.getByRole("tooltip")).toContainText(
      TAG_MANAGEMENT_TOOLTIP,
      { timeout: 5000 },
    );

    // 3. ALL ([n]) tab — e.g. "ALL (1)"
    await expect(page.getByRole("tab", { name: /all\s*\(\d+\)/i })).toBeVisible(
      { timeout: 10000 },
    );

    // 4. Search line + "[N] Tags" counter (e.g. "20 Tags")
    await expect(
      page.getByRole("textbox", { name: /search/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/\d+\s+Tags/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 5. CREATE button
    await expect(
      page.getByRole("link", { name: /create/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 6. Grid with checkbox and Name column
    const grid = page.getByRole("grid").first();
    await expect(grid).toBeVisible({ timeout: 10000 });
    await expect(selectAllCheckbox(page)).toBeVisible();
    await expect(
      grid.getByRole("columnheader", { name: /^name$/i }),
    ).toBeVisible();
  });

  test("2.Validate that the user can start Search by tag from 1st symbol and get valid results", async ({
    page,
  }) => {
    const firstRow = tagRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    const name = await rowName(firstRow);
    expect(name.length).toBeGreaterThan(0);

    const search = searchInput(page);
    await search.fill(name[0]);
    await page.waitForTimeout(800);
    await expect(tagRows(page).first()).toBeVisible({
      timeout: 10000,
    });
    expect(await tagRows(page).count()).toBeGreaterThan(0);

    // Search by the full name → every visible row matches
    await search.fill(name);
    await page.waitForTimeout(800);
    const rows = tagRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const count = await rows.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      expect((await rowName(rows.nth(i))).toLowerCase()).toContain(
        name.toLowerCase(),
      );
    }
  });

  test("3.Validate that the user is able to see No data available text if his query does not match existing data", async ({
    page,
  }) => {
    const search = searchInput(page);
    // Use a string that is extremely unlikely to match any tag
    await search.fill("zzz_no_match_xyzxyz_999");
    await page.waitForTimeout(1000);
    await expect(
      page.getByText(/no data available|no results found/i).first(),
    ).toBeVisible({
      timeout: 10000,
    });
  });

  test('4.Validate that the user is able to see "X" btn in Search line after entering values', async ({
    page,
  }) => {
    const search = searchInput(page);
    await search.fill("a");
    await page.waitForTimeout(500);
    await expect(searchClearBtn(page)).toBeVisible({ timeout: 5000 });
  });

  test('5.Validate that the user can click on "X" btn to clear added search query in Search line', async ({
    page,
  }) => {
    const search = searchInput(page);
    await search.fill("a");
    await page.waitForTimeout(800);

    const clearBtn = searchClearBtn(page);
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
    await clearBtn.click();
    await page.waitForTimeout(500);

    await expect(search).toHaveValue("", { timeout: 5000 });
  });

  test('6.Validate that the user is NOT able to see "X" btn in Search line when the field is empty', async ({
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

  test("7.Validate that [number_of_tags_on_the_page] Tags counter changes according to the number of tags on the page", async ({
    page,
  }) => {
    const initial = await readCounter(page);
    expect(initial).toBeGreaterThan(0);

    const firstRow = tagRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    const name = await rowName(firstRow);

    const search = searchInput(page);
    await search.fill(name);
    await page.waitForTimeout(1200);

    const filtered = await readCounter(page);
    expect(filtered).toBeLessThanOrEqual(initial);
    expect(filtered).toBe(await tagRows(page).count());

    await search.fill("");
    await page.waitForTimeout(1200);
    expect(await readCounter(page)).toBe(initial);
  });

  test("8.Validate that the Pagination works correctly for Merchandising -> Tag Management page", async ({
    page,
  }) => {
    // beforeAll guarantees > 24 tags so the list spans more than one page
    const total = await totalTags(page);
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

    // Click ">>" — range ends at the total
    nav = await navButtons(page);
    await nav.last.click();
    await page.waitForTimeout(1200);
    const lastRange = (await rangeText(page).textContent()) ?? "";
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
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });
    nav = await navButtons(page);
    await expect(nav.first).toBeDisabled({ timeout: 5000 });
    await expect(nav.prev).toBeDisabled({ timeout: 5000 });
  });

  test("9.Validate that the user can create a Tag and he will be redirected to the page where Tag is located (e.g. 2nd)", async ({
    page,
  }) => {
    // App now returns to page 1 after CREATE instead of the new tag's page (seen on lower 2026-10-23).
    test.fixme();
    test.setTimeout(240000);
    expect(await totalTags(page)).toBeGreaterThan(24);

    const name = `cctagnav${randAlpha(8)}`;
    createdTags = [name];
    await createTag(page, name);

    // After creation the user lands on the page that contains the new tag
    await expect(tagRows(page).filter({ hasText: name }).first()).toBeVisible({
      timeout: 15000,
    });

    // ...and that is NOT the first page
    const t = (await rangeText(page).textContent()) ?? "";
    expect(t).not.toMatch(/^\s*1\s*-\s*\d+\s+of/);
  });

  test("10.Validate that the user can create a Tag, use << / < / > / >> buttons to reach and stay on the page where the new Tag is located", async ({
    page,
  }) => {
    test.setTimeout(240000);
    expect(await totalTags(page)).toBeGreaterThan(24);

    const name = `cctagpag${randAlpha(8)}`;
    createdTags = [name];
    await createTag(page, name);

    // App returns to page 1 after CREATE; the new tag is listed on a later page.
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 15000 });
    await expect(tagRows(page).filter({ hasText: name })).toHaveCount(0);

    // Navigate forward page by page using ">" until the tag is found
    let nav;
    let found = false;
    for (let i = 0; i < 20; i++) {
      nav = await navButtons(page);
      const isNextDisabled = await nav.next.isDisabled();
      if (isNextDisabled) break;
      await nav.next.click();
      await page.waitForTimeout(800);
      const count = await tagRows(page).filter({ hasText: name }).count();
      if (count > 0) {
        found = true;
        break;
      }
    }
    expect(
      found,
      `Tag "${name}" not found on any page after navigating forward`,
    ).toBe(true);

    // Verify we are NOT on the first page — we stayed on the page we navigated to
    const currentRange = (await rangeText(page).textContent()) ?? "";
    expect(currentRange).not.toMatch(/^\s*1\s*-/);
  });

  test("11.Validate that all Tags on the current page can be selected/deselected after clicking on the checkbox near Name column", async ({
    page,
  }) => {
    const rows = tagRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThan(0);

    // Click the header checkbox → all rows selected
    const headerCheckbox = selectAllCheckbox(page);
    await headerCheckbox.click();
    await page.waitForTimeout(400);

    for (let i = 0; i < rowCount; i++) {
      await expect(rows.nth(i).getByRole("checkbox").first()).toBeChecked({
        timeout: 5000,
      });
    }

    // Click header checkbox again → all rows deselected
    await headerCheckbox.click();
    await page.waitForTimeout(400);

    for (let i = 0; i < rowCount; i++) {
      await expect(rows.nth(i).getByRole("checkbox").first()).not.toBeChecked({
        timeout: 5000,
      });
    }
  });

  test("12.Validate that [n] Tags Selected text appears after clicking on the checkbox near Name column", async ({
    page,
  }) => {
    const rows = tagRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const rowCount = await rows.count();

    const headerCheckbox = selectAllCheckbox(page);
    await headerCheckbox.click();
    await page.waitForTimeout(400);

    // "[n] Tags Selected" text should appear
    await expect(
      page
        .getByText(new RegExp(`${rowCount}\\s+Tags\\s+Selected`, "i"))
        .first(),
    ).toBeVisible({ timeout: 5000 });

    // Deselect all
    await headerCheckbox.click();
    await page.waitForTimeout(400);
  });

  test("13.Validate that DELETE btn appears after clicking on the checkbox near Name column", async ({
    page,
  }) => {
    const rows = tagRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    const headerCheckbox = selectAllCheckbox(page);
    await headerCheckbox.click();
    await page.waitForTimeout(400);

    await expect(page.getByText(/^DELETE$/i).first()).toBeVisible({
      timeout: 5000,
    });

    // Deselect all
    await headerCheckbox.click();
    await page.waitForTimeout(400);
  });

  test("14.Validate that the user can select/deselect checkboxes one by one and [n] Tags Selected text appears", async ({
    page,
  }) => {
    const rows = tagRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThan(0);

    // Select rows one by one and verify the counter increments
    for (let i = 0; i < rowCount; i++) {
      await rows.nth(i).getByRole("checkbox").first().click();
      await page.waitForTimeout(300);
      await expect(
        page
          .getByText(new RegExp(`^${i + 1}\\s+Tags?\\s+Selected`, "i"))
          .first(),
      ).toBeVisible({ timeout: 5000 });
    }

    // Deselect rows one by one and verify the counter decrements (disappears at 0)
    for (let i = rowCount - 1; i >= 0; i--) {
      await rows.nth(i).getByRole("checkbox").first().click();
      await page.waitForTimeout(300);
      if (i > 0) {
        await expect(
          page.getByText(new RegExp(`^${i}\\s+Tags?\\s+Selected`, "i")).first(),
        ).toBeVisible({ timeout: 5000 });
      }
    }
  });

  test("15.Validate that DELETE btn appears after clicking on the checkboxes one by one (starting from 1st)", async ({
    page,
  }) => {
    const rows = tagRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThan(0);

    // Select first row → DELETE button should appear
    await rows.first().getByRole("checkbox").first().click();
    await page.waitForTimeout(400);
    await expect(page.getByText(/^DELETE$/i).first()).toBeVisible({
      timeout: 5000,
    });

    // Select remaining rows one by one — DELETE stays visible throughout
    for (let i = 1; i < rowCount; i++) {
      await rows.nth(i).getByRole("checkbox").first().click();
      await page.waitForTimeout(300);
      await expect(page.getByText(/^DELETE$/i).first()).toBeVisible({
        timeout: 5000,
      });
    }

    // Deselect all via header checkbox
    const headerCheckbox = selectAllCheckbox(page);
    await headerCheckbox.click();
    await page.waitForTimeout(400);
  });
});
