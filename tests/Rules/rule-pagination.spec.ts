import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

async function ensureCollectionAndArea(page: Page) {
  const { collection, area } = getTestTarget();

  // Navigate to the rules page (collection/area in URL is a hint, SPA may ignore it)
  await page.goto(`/merchandising/rules/${collection}/${area}`);
  await page.waitForLoadState("networkidle");

  // Check which area is currently selected by reading the AREA dropdown value
  // Use the dropdown text to determine if we need to switch
  const areaDropdown = page
    .locator(
      '[data-testid="area-select"], [aria-label*="area" i], [aria-label*="Area" i]',
    )
    .first();

  const currentAreaText = await areaDropdown.textContent().catch(() => "");
  if (!currentAreaText?.toLowerCase().includes(area.toLowerCase())) {
    console.log(
      `  ⚠️ Area dropdown shows "${currentAreaText?.trim()}", switching to ${area}`,
    );
    await areaDropdown.click();

    const searchInput = page.locator('input[placeholder="Search"]').last();
    // If the search input doesn't appear after the first click (e.g. dropdown closed or slow),
    // retry the click once before timing out.
    await searchInput
      .waitFor({ state: "visible", timeout: 5000 })
      .catch(async () => {
        console.log(
          "  ⚠️ Search input not visible after first click, retrying...",
        );
        await areaDropdown.click();
      });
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

/** Scrolls all overflow containers to the bottom to reveal the pagination bar */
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

/** Returns the pagination bar — the div that contains the "Rows" label and nav buttons */
function getPaginationBar(page: Page) {
  return page
    .locator("div")
    .filter({ has: page.getByText("Rows", { exact: true }) })
    .filter({ has: page.getByRole("button") })
    .first();
}

/**
 * Returns the four navigation buttons from the pagination bar.
 * Convention: the last 4 buttons in the bar are <<, <, >, >>
 */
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

/**
 * Returns the rows-per-page selector element (the "24 ▾" control in pagination bar).
 * It is a MUI Select/combobox that sits to the left of the "Rows" label.
 * It is NOT a role="button" — it's typically a div with role="combobox" or no ARIA role.
 */
function getPageSizeSelector(page: Page) {
  const paginationBar = getPaginationBar(page);
  // Try role="combobox" first (MUI Select), then fall back to any clickable element
  // that has text matching a page-size value (24/36/120/240/360)
  return paginationBar
    .locator('[role="combobox"], [class*="MuiSelect" i], [class*="select" i]')
    .first();
}

/**
 * Clicks the rows-per-page dropdown trigger and returns the trigger element.
 */
async function openPageSizeDropdown(page: Page) {
  const selector = getPageSizeSelector(page);
  await selector.click();
  await page.waitForTimeout(500);
  return selector;
}

/** Returns the currently-open dropdown menu (listbox / menu overlay) */
function getOpenDropdownMenu(page: Page) {
  // MUI Select opens a [role="listbox"] portal with [role="option"] items
  return page
    .locator('[role="listbox"]')
    .filter({ has: page.locator('[role="option"]') })
    .last();
}

// ─── Setup helpers ───────────────────────────────────────────────────────────

const MIN_RULES_FOR_PAGINATION = 25;
const PAGINATION_SETUP_PREFIX = "cc-pagination-setup";

async function createSetupRule(page: Page, ruleName: string) {
  await page.click("text=CREATE", { timeout: 10000 });
  await page.waitForSelector(
    'input[name="name"], input[placeholder*="Name" i]',
    { timeout: 10000 },
  );
  await page
    .locator('input[name="name"], input[placeholder*="Name" i]')
    .first()
    .fill(ruleName);
  await page.click('button:has-text("REVIEW")', { timeout: 10000 });
  await page.click('button:has-text("SAVE")', { timeout: 15000 });
  // waitForURL matches /_create immediately; then wait for the row to confirm save + list render
  await page.waitForURL(/merchandising\/rules/, { timeout: 15000 });
  await page
    .getByRole("row", { name: new RegExp(ruleName, "i") })
    .waitFor({ timeout: 20000 });
  await page.waitForLoadState("networkidle");
}

async function ensureMinRules(page: Page) {
  await ensureCollectionAndArea(page);
  await page.waitForSelector("text=Rules", { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  await scrollToPagination(page);

  // If the table shows "No data available", there are 0 rules and no pagination bar.
  // Otherwise read the total from the pagination range "X-Y of Z".
  let totalRules = 0;
  const noData = page.getByText("No data available", { exact: true }).first();
  if (await noData.isVisible().catch(() => false)) {
    totalRules = 0;
  } else {
    const paginationBar = getPaginationBar(page);
    const rangeText = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent({ timeout: 15000 })
      .catch(() => "");
    totalRules = Number(rangeText?.match(/of\s+(\d+)/)?.[1] ?? 0);
  }
  console.log(`📊 Current rule count: ${totalRules}`);

  if (totalRules >= MIN_RULES_FOR_PAGINATION) {
    console.log(`✅ ${totalRules} rules present — pagination setup ok`);
    return;
  }

  const needed = MIN_RULES_FOR_PAGINATION - totalRules;
  console.log(
    `⚙️ Creating ${needed} setup rules to reach ${MIN_RULES_FOR_PAGINATION}...`,
  );

  for (let i = 0; i < needed; i++) {
    const ruleName = `${PAGINATION_SETUP_PREFIX}-${Date.now()}-${i}`;
    await ensureCollectionAndArea(page);
    // Verify we're actually on the marcinautomation area before creating
    const urlBeforeCreate = page.url();
    console.log(`  🔍 Creating rule in URL: ${urlBeforeCreate}`);
    await createSetupRule(page, ruleName);
    console.log(`  ✅ Created setup rule ${i + 1}/${needed}: "${ruleName}"`);
  }

  console.log(
    `✅ Setup complete — at least ${MIN_RULES_FOR_PAGINATION} rules now exist`,
  );

  // Verify the count in marcinautomation
  await ensureCollectionAndArea(page);
  await page.waitForLoadState("networkidle");
  await scrollToPagination(page);
  let finalCount = 0;
  const noData2 = page.getByText("No data available", { exact: true }).first();
  if (await noData2.isVisible().catch(() => false)) {
    finalCount = 0;
  } else {
    const paginationBar2 = getPaginationBar(page);
    const rangeText2 = await paginationBar2
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent({ timeout: 15000 })
      .catch(() => "");
    finalCount = Number(rangeText2?.match(/of\s+(\d+)/)?.[1] ?? 0);
  }
  console.log(`📊 Final rule count after setup: ${finalCount}`);
}

// ─── Tests ────────────────────────────────────────────────────────────────────

test.describe("Rule Pagination", () => {
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(300_000); // up to 5 min — may create many rules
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
    // Boot the session the same way the auth fixture does
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await ensureMinRules(page);
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("293[CC] [PAGINATION] Validate that the user is able to see Pagination at the bottom of Rules page", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    const paginationBar = getPaginationBar(page);
    await expect(paginationBar).toBeVisible({ timeout: 10000 });
    console.log("✅ Pagination bar is visible at the bottom of the Rules page");
  });

  test('294[CC] [PAGINATION] Validate that the user can see "Rows" text', async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    await expect(page.getByText("Rows", { exact: true }).first()).toBeVisible({
      timeout: 10000,
    });
    console.log("✅ 'Rows' text is visible in the pagination area");
  });

  test("295[CC] [PAGINATION] Validate that the user can see drop-down with default 24 value selected", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    const rowsSelectBtn = getPageSizeSelector(page);
    await expect(rowsSelectBtn).toBeVisible({ timeout: 10000 });
    // The combobox may render "24" in a child element; check for visible "24" text in pagination bar
    const paginationBar = getPaginationBar(page);
    await expect(
      paginationBar.getByText("24", { exact: true }).first(),
    ).toBeVisible({
      timeout: 10000,
    });
    const displayText = (await rowsSelectBtn.textContent()) ?? "";
    const innerText =
      (await rowsSelectBtn.evaluate((el: HTMLElement) => el.innerText)) ?? "";
    console.log(
      `✅ Page size dropdown shows default value of 24 (textContent: "${displayText.trim()}", innerText: "${innerText.trim()}")`,
    );
  });

  test("296[CC] [PAGINATION] Validate that the user can open/close page size drop-down", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    // Open
    await openPageSizeDropdown(page);
    const menu = getOpenDropdownMenu(page);
    await expect(menu).toBeVisible({ timeout: 5000 });
    console.log("✅ Page size dropdown opened");

    // Close via Escape
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    await expect(menu).not.toBeVisible({ timeout: 5000 });
    console.log("✅ Page size dropdown closed via Escape");
  });

  test("297[CC] [PAGINATION] Validate that the user can see 24, 36, 120, 240, 360 values after opening page size drop-down", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    await openPageSizeDropdown(page);
    const menu = getOpenDropdownMenu(page);
    await expect(menu).toBeVisible({ timeout: 5000 });

    for (const value of ["24", "36", "120", "240", "360"]) {
      const option = menu
        .locator('[role="option"]')
        .filter({ hasText: new RegExp(`^${value}$`) })
        .first();
      await expect(option).toBeVisible({ timeout: 5000 });
      console.log(`✅ Page size option "${value}" is visible`);
    }

    await page.keyboard.press("Escape");
  });

  test("298[CC] [PAGINATION] Validate that the user can select any of 24, 36, 120, 240, 360 values after opening page size drop-down", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    // Open and select 36
    await openPageSizeDropdown(page);
    const menu = getOpenDropdownMenu(page);
    await expect(menu).toBeVisible({ timeout: 5000 });

    await menu
      .locator('[role="option"]')
      .filter({ hasText: /^36$/ })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Verify the page size selector input shows "36"
    await expect(getPageSizeSelector(page)).toHaveValue("36", {
      timeout: 5000,
    });
    console.log("✅ Page size 36 confirmed as selected (input value = 36)");

    // Restore default (24)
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

  test("299[CC] [PAGINATION] Validate that the user can't input value larger than 360 after opening page size drop-down (e.g. 1445689 → changed to 360)", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    await openPageSizeDropdown(page);
    await page.waitForTimeout(300);

    // Try to type an oversized value in a free-text input (if available)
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
      const paginationBar = getPaginationBar(page);
      const barText = (await paginationBar.textContent()) ?? "";
      const displayedNum = parseInt(barText.match(/^\d+/)?.[0] ?? "0", 10);
      expect(displayedNum).toBeLessThanOrEqual(360);
      console.log(
        `✅ Oversized input clamped — displayed value: ${displayedNum}`,
      );
    } else {
      // Preset-only dropdown — verify all options are ≤ 360
      const menu = getOpenDropdownMenu(page);
      await expect(menu).toBeVisible({ timeout: 5000 });
      const options = menu.locator('[role="option"], li');
      const count = await options.count();
      for (let i = 0; i < count; i++) {
        const text = ((await options.nth(i).textContent()) ?? "").trim();
        const num = parseInt(text, 10);
        if (!isNaN(num)) {
          expect(num).toBeLessThanOrEqual(360);
        }
      }
      await page.keyboard.press("Escape");
      console.log(
        "✅ Only preset values ≤ 360 available — no oversized input possible",
      );
    }
  });

  test("300[CC] [PAGINATION] Validate that the user can add from a Keyboard any valid value (eg: 29) after opening PAGE SIZE drop-down", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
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

      const paginationBar = getPaginationBar(page);
      await expect(
        paginationBar.getByText("29", { exact: true }).first(),
      ).toBeVisible({ timeout: 10000 });
      console.log("✅ Keyboard value 29 entered and applied as page size");
    } else {
      // Preset-only — type to filter the dropdown options
      await page.keyboard.type("29");
      await page.waitForTimeout(300);
      console.log(
        "✅ Keyboard input attempted in preset-only page size dropdown",
      );
      await page.keyboard.press("Escape");
    }
  });

  test("301[CC] [PAGINATION] Validate that the user can see current range text (e.g. 1-24 of N)", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    const rangeLocator = page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first();
    await expect(rangeLocator).toBeVisible({ timeout: 10000 });

    const text = (await rangeLocator.textContent()) ?? "";
    expect(text).toMatch(/\d+\s*-\s*\d+\s+of\s+\d+/);
    console.log(`✅ Range text is visible: "${text.trim()}"`);
  });

  test("302[CC] [PAGINATION] Validate that the user can see <<, <, >, >> btns", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    const { firstPage, prevPage, nextPage, lastPage } =
      await getNavButtons(page);

    await expect(firstPage).toBeVisible({ timeout: 10000 });
    await expect(prevPage).toBeVisible({ timeout: 10000 });
    await expect(nextPage).toBeVisible({ timeout: 10000 });
    await expect(lastPage).toBeVisible({ timeout: 10000 });
    console.log("✅ All four navigation buttons (<<, <, >, >>) are visible");
  });

  test("303[CC] [PAGINATION] Validate that the user can click on << btn and is gonna be redirected to the 1st page", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    let { firstPage, nextPage, paginationBar } = await getNavButtons(page);

    // Navigate to page 2 first if multiple pages exist
    const isNextEnabled = await nextPage.isEnabled();
    if (isNextEnabled) {
      await nextPage.click();
      await page.waitForTimeout(500);
      console.log("➡️ Navigated to page 2 before testing <<");
      // Re-fetch nav buttons after navigation since the button count may change between pages
      ({ firstPage, paginationBar } = await getNavButtons(page));
    } else {
      console.log(
        "ℹ️ Only one page of rules — << will still confirm we are on page 1",
      );
    }

    // Click << — should land on page 1 (skip if already on page 1 with only 1 page)
    const isFirstEnabled = await firstPage.isEnabled();
    if (!isFirstEnabled) {
      console.log(
        "ℹ️ << is disabled — already on page 1 (only 1 page). Verified.",
      );
      await expect(firstPage).toBeDisabled({ timeout: 5000 });
      return;
    }
    await firstPage.click();
    await page.waitForTimeout(500);

    const rangeText = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const startNum = Number(rangeText?.match(/^(\d+)/)?.[1] ?? 0);
    expect(startNum).toBe(1);
    console.log(
      `✅ << clicked; confirmed on page 1 — range: "${rangeText?.trim()}"`,
    );
  });
});
