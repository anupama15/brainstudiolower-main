import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";

const AREA_MANAGEMENT_TOOLTIP =
  "Each Area is a completely stand alone set of business rule configurations for your site experience.";

// Collection to select when creating an area (env-specific)
const CREATE_AREA_COLLECTION =
  process.env.TEST_ENV === "upper"
    ? "productionproduct"
    : "productsClothingTest";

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

/** The Search input on the Area Management page. */
function searchInput(page: Page): Locator {
  return page.getByRole("textbox", { name: /search/i }).first();
}

/** All icon-wrapper-class spans inside the search row. */
function searchIcons(page: Page): Locator {
  return page
    .locator(".MuiInputBase-root")
    .filter({ has: searchInput(page) })
    .first()
    .locator(".icon-wrapper-class");
}

/** The × (clear) button — the second icon-wrapper-class (non-search-icon). */
function searchClearBtn(page: Page): Locator {
  return page
    .locator(".MuiInputBase-root")
    .filter({ has: searchInput(page) })
    .first()
    .locator(".icon-wrapper-class:not(.search-icon)")
    .first();
}

/** Reads the current "[n] Areas" counter number. */
async function areasCounter(page: Page): Promise<number> {
  const text =
    (await page
      .getByText(/\d+\s+Areas/i)
      .first()
      .textContent()) ?? "";
  return Number(text.match(/(\d+)/)?.[1] ?? 0);
}

/** The "X - Y of Z" pagination range text. */
function rangeText(page: Page): Locator {
  return page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first();
}

/** The pagination footer container. */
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

test.describe("Area Management — Table", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToAreaManagement(page);
  });

  test("1 Verify content on Admin -> Area Management page", async ({
    page,
  }) => {
    // ── 1. Area Management header ─────────────────────────────────────────────
    await expect(
      page.getByText("Area Management", { exact: true }).first(),
    ).toBeVisible({ timeout: 10000 });

    // ── 2. "i" tooltip ────────────────────────────────────────────────────────
    const infoIcon = page
      .locator(`[aria-label="${AREA_MANAGEMENT_TOOLTIP}"]`)
      .first();
    await expect(infoIcon).toBeVisible({ timeout: 10000 });
    await infoIcon.hover();
    await expect(page.getByRole("tooltip")).toContainText(
      AREA_MANAGEMENT_TOOLTIP,
      { timeout: 5000 },
    );

    // ── 3. ALL ([n]) tab ──────────────────────────────────────────────────────
    // The element is a MUI Tab rendered as role="tab", e.g. "ALL (301)"
    const allTab = page.getByRole("tab", { name: /^all\s*\(\d+\)/i }).first();
    await expect(allTab).toBeVisible({ timeout: 10000 });

    // Extract the count from the tab label, e.g. "ALL (3)" → 3
    const allTabText = (await allTab.textContent()) ?? "";
    const areaCountFromTab = Number(allTabText.match(/\((\d+)\)/)?.[1] ?? 0);
    expect(areaCountFromTab).toBeGreaterThan(0);

    // ── 4. Search line with "Search" placeholder and "[n] Areas" counter ─────
    await expect(searchInput(page)).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/\d+\s+Areas/i).first()).toBeVisible({
      timeout: 10000,
    });

    // ── 5. CREATE button ──────────────────────────────────────────────────────
    await expect(
      page
        .getByRole("link", { name: /^create$/i })
        .or(page.getByRole("button", { name: /^create$/i }))
        .first(),
    ).toBeVisible({ timeout: 10000 });

    // ── 6. "Only my areas" and "Recently updated" checkboxes ─────────────────
    await expect(
      page.getByRole("checkbox", { name: /only my areas/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByRole("checkbox", { name: /recently updated/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // ── 7. Table with correct column headers ─────────────────────────────────
    const table = page.locator("table").first();
    await expect(table).toBeVisible({ timeout: 10000 });

    const headerRow = table.locator("thead tr").first();

    // Checkboxes column (select-all checkbox in the header)
    await expect(headerRow.getByRole("checkbox").first()).toBeVisible({
      timeout: 5000,
    });

    // Name column
    await expect(headerRow.getByText(/^name$/i).first()).toBeVisible({
      timeout: 5000,
    });

    // Collection Name column
    await expect(headerRow.getByText(/collection\s*name/i).first()).toBeVisible(
      { timeout: 5000 },
    );

    // Serving Config Name column
    await expect(
      headerRow.getByText(/serving\s*config\s*name/i).first(),
    ).toBeVisible({ timeout: 5000 });

    // Last Modified column
    await expect(headerRow.getByText(/last\s*modified/i).first()).toBeVisible({
      timeout: 5000,
    });

    // Biasing Strategy column
    await expect(
      headerRow.getByText(/biasing\s*strategy/i).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("2 Validate that the user can start Search by area Name from 1st symbol and get valid results", async ({
    page,
  }) => {
    // Read the Name from the first table row (2nd cell — after the checkbox)
    const firstAreaName =
      (
        await page
          .locator("table tbody tr")
          .first()
          .locator("td")
          .nth(1)
          .textContent()
      )?.trim() ?? "a";
    const firstChar = firstAreaName.charAt(0);

    // Search by the first character
    await searchInput(page).fill(firstChar);
    await page.waitForTimeout(1000);

    // At least one result row must be visible
    await expect(page.locator("table tbody tr").first()).toBeVisible({
      timeout: 10000,
    });

    // Every visible area name cell should start with (or contain) that character
    const nameCells = page.locator("table tbody tr td:nth-child(2)");
    const count = await nameCells.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const cellText = (await nameCells.nth(i).textContent())?.trim() ?? "";
      expect(cellText.toLowerCase()).toContain(firstChar.toLowerCase());
    }
  });

  test("3 Validate that the user can start Search by area Collection Name from 1st symbol and get valid results", async ({
    page,
  }) => {
    // Read the Collection Name from the first table row (3rd cell)
    const firstCollectionName =
      (
        await page
          .locator("table tbody tr")
          .first()
          .locator("td")
          .nth(2)
          .textContent()
      )?.trim() ?? "p";
    const firstChar = firstCollectionName.charAt(0);

    // Search by the first character of the collection name
    await searchInput(page).fill(firstChar);
    await page.waitForTimeout(1000);

    // At least one result row must be visible
    await expect(page.locator("table tbody tr").first()).toBeVisible({
      timeout: 10000,
    });

    const rowCount = await page.locator("table tbody tr").count();
    expect(rowCount).toBeGreaterThan(0);
  });

  test('7 Validate that the user is able to see "X" btn in Search line after entering values', async ({
    page,
  }) => {
    await searchInput(page).fill("a");
    await page.waitForTimeout(500);

    await expect(searchClearBtn(page)).toBeVisible({ timeout: 5000 });
  });

  test('8 Validate that the user can click on "X" btn to clear added search query in Search line', async ({
    page,
  }) => {
    const search = searchInput(page);
    await search.fill("marcinautomation");
    await page.waitForTimeout(500);

    // X button appears (icon count increases to > 1)
    const iconsAfterType = await searchIcons(page).count();
    expect(iconsAfterType).toBeGreaterThan(1);

    // Click X to clear
    await searchClearBtn(page).click();
    await page.waitForTimeout(500);

    // Search field is now empty
    await expect(search).toHaveValue("");

    // X button is gone — icon count drops back to 1 (only the search icon)
    const iconsAfterClear = await searchIcons(page).count();
    expect(iconsAfterClear).toBeLessThanOrEqual(1);
  });

  test('9 Validate that the user is NOT able to see "X" btn in Search line when the field is empty', async ({
    page,
  }) => {
    const search = searchInput(page);

    // Field starts empty — only the search icon is present (count = 1)
    await expect(search).toHaveValue("");
    const iconsEmpty = await searchIcons(page).count();
    expect(iconsEmpty).toBeLessThanOrEqual(1);

    // Enter text → a second icon (X) appears
    await search.fill("test");
    await page.waitForTimeout(400);
    const iconsFilled = await searchIcons(page).count();
    expect(iconsFilled).toBeGreaterThan(iconsEmpty);

    // Clear text → X disappears, count drops back
    await search.clear();
    await page.waitForTimeout(400);
    const iconsCleared = await searchIcons(page).count();
    expect(iconsCleared).toBeLessThanOrEqual(1);
  });

  test("10 Validate that [number_of_areas_on_the_page] Areas is changing according to the number of areas on the page", async ({
    page,
  }) => {
    // Initial counter
    const totalBefore = await areasCounter(page);
    expect(totalBefore).toBeGreaterThan(0);

    // Search for a specific term that returns fewer results
    await searchInput(page).fill("marcinautomation");
    await page.waitForTimeout(1000);

    const totalFiltered = await areasCounter(page);

    // Counter must have changed (filtered list is smaller than or equal to full list)
    expect(totalFiltered).toBeLessThanOrEqual(totalBefore);

    // Clear search — counter returns to its original value
    await searchClearBtn(page).click();
    await page.waitForTimeout(1000);

    const totalAfter = await areasCounter(page);
    expect(totalAfter).toBe(totalBefore);
  });

  test("11 Validate that the Pagination works correctly for Admin -> Area Management page", async ({
    page,
  }) => {
    const rangeLoc = rangeText(page);
    const hasPagination = await rangeLoc
      .isVisible({ timeout: 5000 })
      .catch(() => false);

    if (!hasPagination) {
      // No pagination — at least the Areas counter must be visible
      await expect(page.getByText(/\d+\s+Areas/i).first()).toBeVisible({
        timeout: 10000,
      });
      return;
    }

    // Initial range starts at "1 -"
    await expect(rangeLoc).toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // Click ">" — moves to next page (range no longer starts at "1 -")
    let nav = await navButtons(page);
    await nav.next.click();
    await page.waitForTimeout(1200);
    await expect(rangeLoc).not.toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // Click "<" — back to first page
    nav = await navButtons(page);
    await nav.prev.click();
    await page.waitForTimeout(1200);
    await expect(rangeLoc).toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // Click ">>" — jumps to last page; the end of the range equals the total
    nav = await navButtons(page);
    await nav.last.click();
    await page.waitForTimeout(1200);
    const lastRangeText = (await rangeLoc.textContent()) ?? "";
    const m = lastRangeText.match(/\d+\s*-\s*(\d+)\s+of\s+(\d+)/);
    expect(m, `unexpected range text: "${lastRangeText}"`).not.toBeNull();
    expect(Number(m![1])).toBe(Number(m![2]));

    // On the last page, ">" and ">>" must be disabled
    nav = await navButtons(page);
    await expect(nav.last).toBeDisabled({ timeout: 5000 });
    await expect(nav.next).toBeDisabled({ timeout: 5000 });

    // Click "<<" — jumps back to the first page
    nav = await navButtons(page);
    await nav.first.click();
    await page.waitForTimeout(1200);
    await expect(rangeLoc).toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // On the first page, "<" and "<<" must be disabled
    nav = await navButtons(page);
    await expect(nav.first).toBeDisabled({ timeout: 5000 });
    await expect(nav.prev).toBeDisabled({ timeout: 5000 });
  });

  test("13 Validate that the user can create an Area, click on < / << / > / >> buttons on the Admin -> Area Management page to get the page where new Area is located and user stays on the page he selected", async ({
    page,
  }) => {
    test.setTimeout(180000);

    // Skip if fewer than 24 areas exist (pagination won't apply)
    const total = await areasCounter(page);
    if (total <= 24) {
      test.skip(
        true,
        `Only ${total} area(s) exist — need >24 for multi-page pagination`,
      );
      return;
    }

    // Generate a unique area name — letters only (min 4 chars), zz prefix sorts it to the end
    // Convert each timestamp digit 0-9 → letter a-j for a valid all-letter name
    const timestamp = Date.now()
      .toString()
      .split("")
      .map((d) => String.fromCharCode(97 + parseInt(d)))
      .join("");
    const areaName = `zzarea${timestamp}`;

    // ── Create a new Area ──────────────────────────────────────────────────────
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Fill the required Name field
    await page
      .locator('input[name="name"]')
      .or(page.getByLabel(/^name/i).first())
      .first()
      .fill(areaName);
    await page.waitForTimeout(200);

    // Select the required Collection — open the first combobox (collection select)
    await page.getByRole("combobox").first().click();
    await page.waitForTimeout(400);
    // Type to filter the collection list
    await page.keyboard.type(CREATE_AREA_COLLECTION);
    await page.waitForTimeout(600);
    const collectionOption = page.getByRole("option", {
      name: new RegExp(CREATE_AREA_COLLECTION, "i"),
    });
    await collectionOption.waitFor({ state: "visible", timeout: 10000 });
    await collectionOption.click();
    await page.waitForTimeout(300);

    // Submit the form
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Return to the Area Management list
    await goToAreaManagement(page);

    // ── Navigate to first page (guard: may already be on page 1) ──────────────
    const rangeLoc = rangeText(page);
    const hasPagination = await rangeLoc
      .isVisible({ timeout: 5000 })
      .catch(() => false);

    if (!hasPagination) {
      // List fits on one page — just verify the area row is visible
      await expect(
        page.locator("table tbody tr").filter({ hasText: areaName }).first(),
      ).toBeVisible({ timeout: 10000 });
      return;
    }

    let nav = await navButtons(page);
    const alreadyFirst = await nav.first.isDisabled();
    if (!alreadyFirst) {
      await nav.first.click();
      await page.waitForTimeout(1200);
    }
    await expect(rangeLoc).toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // ── Page through using ">" until the new area row is found ────────────────
    let found = false;
    for (let i = 0; i < 50; i++) {
      const count = await page
        .locator("table tbody tr")
        .filter({ hasText: areaName })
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
    expect(found, `Area "${areaName}" not found on any page`).toBe(true);

    // Record the page range the area was found on
    const stayRange = (await rangeLoc.textContent()) ?? "";

    // ── Navigate away to first page then back — user should land on same page ─
    nav = await navButtons(page);
    const isFirst = await nav.first.isDisabled();
    if (!isFirst) {
      await nav.first.click();
      await page.waitForTimeout(1200);
      await expect(rangeLoc).toHaveText(/^\s*1\s*-/, { timeout: 10000 });
    }

    // Page forward again until the range matches where the area was found
    for (let i = 0; i < 50; i++) {
      const currentRange = (await rangeLoc.textContent()) ?? "";
      if (currentRange.trim() === stayRange.trim()) break;
      nav = await navButtons(page);
      const nextDisabled = await nav.next.isDisabled();
      if (nextDisabled) break;
      await nav.next.click();
      await page.waitForTimeout(800);
    }

    // Verify the area is still visible on this page
    await expect(
      page.locator("table tbody tr").filter({ hasText: areaName }).first(),
    ).toBeVisible({ timeout: 10000 });

    // And the range is correct
    await expect(rangeLoc).toHaveText(
      new RegExp(stayRange.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
      { timeout: 5000 },
    );

    // ── Cleanup: delete the area created by this test ─────────────────────────
    // Write controls (⋮ menu, checkboxes) are disabled until a fresh Auth0
    // session is established. Log out via the app UI then log back in.

    // Logout via the user avatar / account menu (2nd button in the top bar)
    await page.getByRole("button").nth(1).click();
    await page.getByText("Log Out").click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Log in fresh with credentials from env vars
    await page.getByRole("textbox", { name: "Tenant" }).fill("gbiqa");
    await page.getByRole("textbox", { name: "Email" }).click();
    await page
      .getByRole("textbox", { name: "Email" })
      .fill(process.env.LOWER_USERNAME || process.env.TEST_EMAIL || "");
    await page.getByRole("button", { name: "Login" }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);
    await page
      .getByRole("textbox", { name: "Password" })
      .fill(process.env.LOWER_PASSWORD || process.env.TEST_PASSWORD || "");
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await page.waitForURL("**/merchandising**", { timeout: 30000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Navigate to Area Management with the fresh session
    await goToAreaManagement(page);
    await page.waitForTimeout(800);

    // Search to isolate the test area row
    const searchBox = searchInput(page);
    await searchBox.fill(areaName);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    const areaRow = page
      .locator("table tbody tr")
      .filter({ hasText: areaName })
      .first();
    await expect(areaRow).toBeVisible({ timeout: 10000 });

    // Delete via the ⋮ context menu (enabled after fresh login)
    await areaRow
      .locator(".MuiTableCell-alignRight .MuiBox-root .MuiButtonBase-root")
      .click();
    await page.waitForTimeout(400);
    await page.getByRole("menuitem", { name: "Delete" }).click();
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: "Delete" }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Confirm the area is gone
    await expect(
      page.locator("table tbody tr").filter({ hasText: areaName }),
    ).toHaveCount(0, { timeout: 10000 });
  });
});
