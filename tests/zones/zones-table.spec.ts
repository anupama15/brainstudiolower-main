import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** The Search input on the Zones page. */
function searchInput(page: Page): Locator {
  return page.getByRole("textbox", { name: /search/i }).first();
}

/** Data rows of the Zones grid (excludes the header row). */
function zoneRows(page: Page): Locator {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
}

/** The Search "x" (clear) button — trailing icon inside the search field. */
function searchClearBtn(page: Page): Locator {
  const searchRow = page
    .locator(".MuiInputBase-root")
    .filter({ has: searchInput(page) })
    .first();
  // Exclude the leading magnifying-glass (".search-icon") so this targets the
  // trailing clear "X" icon, which only appears once text has been entered.
  return searchRow.locator(".icon-wrapper-class:not(.search-icon)").last();
}

/** The "[N] Zones" counter text locator. */
function counterText(page: Page): Locator {
  return page.getByText(/^\s*\d+\s+Zones\s*$/i).first();
}

/** Reads the integer N from the "[N] Zones" counter. */
async function readCounter(page: Page): Promise<number> {
  const t =
    (await counterText(page)
      .textContent()
      .catch(() => "")) ?? "";
  return Number(t.match(/(\d+)/)?.[1] ?? 0);
}

/** Name of the given table row (Name column = 2nd cell, after the checkbox). */
async function rowName(row: Locator): Promise<string> {
  return ((await row.getByRole("gridcell").nth(1).innerText()) ?? "").trim();
}

/** The pagination "X - Y of Z" range text locator. */
function rangeText(page: Page): Locator {
  return page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first();
}

/** Total zones count read from the pagination range ("… of N"). */
async function totalZones(page: Page): Promise<number> {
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

/** Navigates to the Zones page (Merchandising -> Zones). */
async function goToZones(page: Page) {
  const { collection, area } = getTestTarget();
  await page.goto(`/merchandising/zones/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // If the collection/area context isn't applied yet the page shows an empty
  // state ("Select a collection and area to start"). Click APPLY to load it —
  // but only when the button is actually enabled (clicking a disabled button
  // would hang until the test times out).
  const emptyState = page
    .getByText(/select a collection and area to start/i)
    .first();
  if (await emptyState.isVisible({ timeout: 3000 }).catch(() => false)) {
    const applyBtn = page.locator('button:has-text("APPLY")').first();
    if (await applyBtn.isEnabled().catch(() => false)) {
      await applyBtn.click({ timeout: 10000 }).catch(() => {});
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(1500);
    }
  }

  // Wait for the "Loading" spinner to disappear and the list to be ready.
  await page
    .getByText(/^loading$/i)
    .first()
    .waitFor({ state: "hidden", timeout: 20000 })
    .catch(() => {});
  await searchInput(page)
    .waitFor({ state: "visible", timeout: 20000 })
    .catch(() => {});
  await page.waitForTimeout(500);
}

/** Returns a random lowercase-letters-only string. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

/**
 * Creates a single Zone (type "Content") with the given name and returns it.
 * Assumes the Zones list page is already loaded.
 */
async function createZone(page: Page, name: string): Promise<string> {
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create|\/create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Name
  await page.locator('input[name="name"]').fill(name);
  await page.waitForTimeout(200);

  // Zone Type → "Content"
  await page.getByRole("combobox").first().click();
  await page.waitForTimeout(400);
  await page
    .getByRole("option", { name: /^content$/i })
    .first()
    .click();
  await page.waitForTimeout(400);

  // Custom Value (the visible, non-readonly textarea)
  const customValue = page.locator("textarea:not([readonly])").first();
  await customValue.click();
  await page.keyboard.type(`auto-${name}`);
  await page.waitForTimeout(200);

  // Submit and wait until we leave the create page
  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL((u) => !/_create/.test(u.toString()), {
    timeout: 20000,
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
  return name;
}

const MIN_ZONES = 26; // > 24 so the list spans more than one page

/** Seeds the Zones list with > MIN_ZONES zones so pagination is exercised. */
async function ensureMinZones(page: Page) {
  await goToZones(page);
  let total = await totalZones(page);
  let guard = 0;
  while (total < MIN_ZONES) {
    await createZone(page, `cczoneseed${randAlpha(6)}`);
    await goToZones(page);
    total = await totalZones(page);
    if (++guard > MIN_ZONES + 10) break;
  }
}

test.describe("Zones Table", () => {
  test.setTimeout(120000);
  // The "[N] Zones" counter is display:none below a wide-screen breakpoint (hidden at 1280px).
  test.use({ viewport: { width: 1920, height: 1080 } });

  test.beforeEach(async ({ page }) => {
    await goToZones(page);
  });

  test("1. Validate that the user is able to see the list of fields after going to Merchandising -> Zones page", async ({
    page,
  }) => {
    // 1. Zones header
    await expect(page.getByText("Zones", { exact: true }).first()).toBeVisible({
      timeout: 10000,
    });

    // 2. CREATE button
    await expect(
      page.getByRole("link", { name: /create/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 3. ALL ([n]) tab — e.g. "ALL (1)"
    await expect(page.getByRole("tab", { name: /all\s*\(\d+\)/i })).toBeVisible(
      { timeout: 10000 },
    );

    // 4. Search line + "[N] Zones" counter (e.g. "1 Zones")
    await expect(
      page.getByRole("textbox", { name: /search/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/\d+\s+Zones/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 5. "Only my zones" text with checkbox
    await expect(page.getByText(/only my zones/i).first()).toBeVisible({
      timeout: 10000,
    });
    const onlyMyZonesRow = page
      .locator("label, div")
      .filter({ hasText: /only my zones/i })
      .first();
    await expect(onlyMyZonesRow.getByRole("checkbox").first()).toBeVisible({
      timeout: 10000,
    });

    // 6. "Recently updated" text with checkbox
    await expect(page.getByText(/recently updated/i).first()).toBeVisible({
      timeout: 10000,
    });
    const recentlyUpdatedRow = page
      .locator("label, div")
      .filter({ hasText: /recently updated/i })
      .first();
    await expect(recentlyUpdatedRow.getByRole("checkbox").first()).toBeVisible({
      timeout: 10000,
    });

    // 7. FILTERS button
    await expect(
      page.getByRole("button", { name: /filters/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 8. Table with columns: checkbox, Name, Last Modified, Copyable
    const table = page.getByRole("grid").first();
    await expect(table).toBeVisible({ timeout: 10000 });
    const headerRow = table.getByRole("row").first();
    await expect(headerRow.getByRole("checkbox").first()).toBeVisible();
    await expect(headerRow.getByText(/^name$/i).first()).toBeVisible();
    await expect(headerRow.getByText(/last modified/i).first()).toBeVisible();
    await expect(headerRow.getByText(/copyable/i).first()).toBeVisible();

    // 9. Pagination ("X - Y of Z" range)
    await expect(
      page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("2. Validate that the user can start Search by zone Name or/and Last Modified (from 1st symbol) and get valid results", async ({
    page,
  }) => {
    const firstRow = zoneRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    const name = await rowName(firstRow);
    expect(name.length).toBeGreaterThan(0);

    const search = searchInput(page);

    // Search by the 1st symbol of the Name → every result's Name contains it
    // (search matches the Name column only, not Last Modified).
    await search.fill(name[0]);
    await page.waitForTimeout(800);
    const rowsByFirstSymbol = zoneRows(page);
    await expect(rowsByFirstSymbol.first()).toBeVisible({ timeout: 10000 });
    const firstSymbolCount = await rowsByFirstSymbol.count();
    expect(firstSymbolCount).toBeGreaterThan(0);
    for (let i = 0; i < firstSymbolCount; i++) {
      expect((await rowName(rowsByFirstSymbol.nth(i))).toLowerCase()).toContain(
        name[0].toLowerCase(),
      );
    }

    // Search by the full Name → every visible row's Name contains it
    await search.fill(name);
    await page.waitForTimeout(800);
    const rows = zoneRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const count = await rows.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      expect((await rowName(rows.nth(i))).toLowerCase()).toContain(
        name.toLowerCase(),
      );
    }
  });

  test('3. Validate that the user is able to see "X" btn in Search line after entering values', async ({
    page,
  }) => {
    const firstRow = zoneRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    const name = await rowName(firstRow);

    const search = searchInput(page);
    await search.fill(name[0] ?? "a");
    await page.waitForTimeout(500);

    await expect(searchClearBtn(page)).toBeVisible({ timeout: 10000 });
  });

  test('5. Validate that the user is NOT able to see "X" btn in Search line when the field is empty', async ({
    page,
  }) => {
    const search = searchInput(page);
    await expect(search).toBeVisible({ timeout: 10000 });
    await expect(search).toHaveValue("");

    await expect(searchClearBtn(page)).toBeHidden();
  });

  test("6. Validate that [number_of_zones_on_the_page] Zones (eg. 1 Zones) is changing according to the number of zones on the page", async ({
    page,
  }) => {
    await expect(counterText(page)).toBeVisible({ timeout: 10000 });

    // The "[N] Zones" counter reflects the total number of zones in the list
    // (matches the pagination "of N" total).
    const before = await readCounter(page);
    const total = await totalZones(page);
    expect(before).toBe(total);

    // Filter the list via Search and confirm the counter follows the new count
    const firstRow = zoneRows(page).first();
    const name = await rowName(firstRow);
    const search = searchInput(page);
    await search.fill(name);
    await page.waitForTimeout(800);
    await expect(zoneRows(page).first()).toBeVisible({
      timeout: 10000,
    });

    // After filtering, the counter shrinks and still matches the rendered rows
    // (the filtered result set fits on a single page).
    const after = await readCounter(page);
    const rowsAfter = await zoneRows(page).count();
    expect(after).toBe(rowsAfter);
    expect(after).toBeLessThanOrEqual(before);
  });

  test("7. Validate that the Pagination works correctly for Merchandising -> Zones page", async ({
    page,
  }) => {
    const total = await totalZones(page);
    expect(total).toBeGreaterThan(0);

    // The list always starts on the first page: range "1 - N of Z"
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // On the first page the "<<" and "<" buttons are disabled
    let nav = await navButtons(page);
    await expect(nav.first).toBeDisabled({ timeout: 5000 });
    await expect(nav.prev).toBeDisabled({ timeout: 5000 });

    const multiplePages = await nav.next.isEnabled();

    if (!multiplePages) {
      // Single page: range covers everything and forward buttons are disabled
      const single = (await rangeText(page).textContent()) ?? "";
      const sm = single.match(/\d+\s*-\s*(\d+)\s+of\s+(\d+)/);
      expect(sm, `unexpected range text: ${single}`).not.toBeNull();
      expect(Number(sm![1])).toBe(Number(sm![2]));
      await expect(nav.next).toBeDisabled({ timeout: 5000 });
      await expect(nav.last).toBeDisabled({ timeout: 5000 });
      return;
    }

    // Click ">" — range no longer starts at "1 -"
    await nav.next.click({ timeout: 15000 });
    await page.waitForTimeout(1200);
    await expect(rangeText(page)).not.toHaveText(/^\s*1\s*-/, {
      timeout: 10000,
    });

    // Click "<" — back to "1 -"
    nav = await navButtons(page);
    await nav.prev.click({ timeout: 15000 });
    await page.waitForTimeout(1200);
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // Click ">>" — last page; range ends at the total and forward buttons disable
    nav = await navButtons(page);
    await nav.last.click({ timeout: 15000 });
    await page.waitForTimeout(1200);
    const lastRange = (await rangeText(page).textContent()) ?? "";
    const m = lastRange.match(/\d+\s*-\s*(\d+)\s+of\s+(\d+)/);
    expect(m, `unexpected range text: ${lastRange}`).not.toBeNull();
    expect(Number(m![1])).toBe(Number(m![2]));
    nav = await navButtons(page);
    await expect(nav.last).toBeDisabled({ timeout: 5000 });
    await expect(nav.next).toBeDisabled({ timeout: 5000 });

    // Click "<<" — back to the first page; back buttons disable again
    nav = await navButtons(page);
    await nav.first.click({ timeout: 15000 });
    await page.waitForTimeout(1200);
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });
    nav = await navButtons(page);
    await expect(nav.first).toBeDisabled({ timeout: 5000 });
    await expect(nav.prev).toBeDisabled({ timeout: 5000 });
  });
});

test.describe("Zones Table — Create & Pagination", () => {
  test.setTimeout(240000);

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
    await ensureMinZones(page);
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
    await goToZones(page);
  });

  let createdZoneName: string | undefined;

  test.afterEach(async ({ page }) => {
    if (!createdZoneName) return;
    const zoneName = createdZoneName;
    createdZoneName = undefined;

    await goToZones(page);
    await searchInput(page).fill(zoneName);
    await page.waitForTimeout(1000);
    const row = zoneRows(page).filter({ hasText: zoneName }).first();
    if (!(await row.isVisible({ timeout: 10000 }).catch(() => false))) return;

    await row.getByRole("button", { name: /more options/i }).click();
    await page.getByRole("menuitem", { name: /^delete$/i }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^delete$/i })
      .click();
    await expect(row).toBeHidden({ timeout: 15000 });
    console.log(`🧹 Deleted zone "${zoneName}"`);
  });

  // After CREATE the app returns to page 1 instead of the page holding the new zone.
  test.fixme("8. Validate that the user can create a Zone and he will be redirected to the page where Zone is located (e.g. 2nd)", async ({
    page,
  }) => {
    expect(await totalZones(page)).toBeGreaterThan(24);

    const name = `cczonenav${randAlpha(8)}`;
    createdZoneName = name;
    await createZone(page, name);

    // After creation the user is redirected to the list page that contains the
    // new zone (zones sort newest-first, so it lands on the page where it is
    // located) and the new zone row is visible there.
    const locatedRow = zoneRows(page).filter({ hasText: name }).first();
    await expect(locatedRow).toBeVisible({ timeout: 15000 });

    // The pagination range is shown for the page the zone is located on.
    await expect(rangeText(page)).toHaveText(/\d+\s*-\s*\d+\s+of\s+\d+/, {
      timeout: 10000,
    });
  });

  test.fixme("9. Validate that the user can create a Zone, use << / < / > / >> buttons to reach and stay on the page where the new Zone is located (more than 24 Zones)", async ({
    page,
  }) => {
    expect(await totalZones(page)).toBeGreaterThan(24);

    const name = `cczonepag${randAlpha(8)}`;
    createdZoneName = name;
    await createZone(page, name);

    // Creation lands on the page that contains the new zone — record its range.
    await expect(zoneRows(page).filter({ hasText: name }).first()).toBeVisible({
      timeout: 15000,
    });
    const locatedRange = (await rangeText(page).textContent())?.trim() ?? "";
    expect(locatedRange).toMatch(/\d+\s*-\s*\d+\s+of\s+\d+/);

    // Exercise every pagination button. The order does not matter: we click
    // whichever button is currently enabled, and once we move to another page
    // the buttons that were disabled on the previous page become enabled.
    const clickIfEnabled = async (btn: Locator): Promise<boolean> => {
      if (await btn.isEnabled().catch(() => false)) {
        await btn.click();
        await page.waitForTimeout(1000);
        return true;
      }
      return false;
    };

    // ">" then "<" — forward one page, then back (enables the back buttons).
    let nav = await navButtons(page);
    await clickIfEnabled(nav.next);
    nav = await navButtons(page);
    await clickIfEnabled(nav.prev);

    // ">>" then "<<" — jump to the last page, then back to the first page.
    nav = await navButtons(page);
    await clickIfEnabled(nav.last);
    nav = await navButtons(page);
    await clickIfEnabled(nav.first);

    // From the first page, walk forward with ">" (checking the current page
    // first) until the new zone is found — this reaches and stays on the page
    // where the zone is located.
    let found = (await zoneRows(page).filter({ hasText: name }).count()) > 0;
    for (let i = 0; i < 20 && !found; i++) {
      nav = await navButtons(page);
      if (await nav.next.isDisabled()) break;
      await nav.next.click();
      await page.waitForTimeout(800);
      found = (await zoneRows(page).filter({ hasText: name }).count()) > 0;
    }
    expect(
      found,
      `Zone "${name}" not found on any page after navigating forward`,
    ).toBe(true);

    // The user stays on the page where the zone is located — its range matches
    // the range captured right after creation.
    const currentRange = (await rangeText(page).textContent())?.trim() ?? "";
    expect(currentRange).toBe(locatedRange);
  });
});
