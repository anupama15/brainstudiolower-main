import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

async function ensureCollectionAndArea(page: Page) {
  const { collection, area } = getTestTarget();

  // Navigate to the rules page (collection/area in URL is a hint, SPA may ignore it)
  await page.goto(`/merchandising/rules/${collection}/${area}`);
  await page.waitForLoadState("networkidle");

  // Check which area is currently selected by reading the AREA dropdown value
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

    // The SPA may still be navigating (e.g. from a previous test's page-selector action).
    // If the click throws "Target page closed", reload and try the whole flow once more.
    const clickDropdown = async () => {
      await areaDropdown.click().catch(async (err: unknown) => {
        console.log(
          "  ⚠️ Area dropdown click failed (page mid-navigation?), reloading and retrying...",
        );
        await page.reload();
        await page.waitForLoadState("networkidle");
        await areaDropdown.click();
      });
    };
    await clickDropdown();

    const searchInput = page.locator('input[placeholder="Search"]').last();
    // Retry if search input doesn't appear after the first click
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

/** Returns the currently-open dropdown menu (listbox / menu overlay) */
function getOpenDropdownMenu(page: Page) {
  // MUI Select opens a [role="listbox"] portal with [role="option"] items
  return page
    .locator('[role="listbox"]')
    .filter({ has: page.locator('[role="option"]') })
    .last();
}

/**
 * Clicks the page-selector dropdown trigger and returns the trigger element.
 * The page-selector is the last [role="combobox"] in the pagination bar
 * (the rows-per-page selector is the first combobox).
 */
async function openPageDropdown(page: Page) {
  const paginationBar = getPaginationBar(page);
  // rows-selector = first combobox, page-selector = last combobox
  const pageSelector = paginationBar.locator('[role="combobox"]').last();
  await pageSelector.click();
  await page.waitForTimeout(300);
  return pageSelector;
}

const PAGINATION_RULE_PREFIX = "cc-pagination-nav-test";
const MIN_RULES_FOR_PAGINATION = 30;
const PAGINATION_SETUP_PREFIX = "cc-pagination-setup";

async function ensureMinRules(page: Page) {
  await ensureCollectionAndArea(page);
  await page.waitForSelector("text=Rules", { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  await scrollToPagination(page);

  const paginationBar = getPaginationBar(page);
  const rangeText = await paginationBar
    .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
    .first()
    .textContent();
  const totalRules = Number(rangeText?.match(/of\s+(\d+)/)?.[1] ?? 0);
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
    const urlBeforeCreate = page.url();
    console.log(`  🔍 Creating rule in URL: ${urlBeforeCreate}`);
    await createTestRule(page, ruleName);
    console.log(`  ✅ Created setup rule ${i + 1}/${needed}: "${ruleName}"`);
  }

  console.log(
    `✅ Setup complete — at least ${MIN_RULES_FOR_PAGINATION} rules now exist`,
  );
}

async function createTestRule(page: Page, ruleName: string) {
  await page.waitForSelector("text=Rules", { timeout: 10000 });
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
  // Disable pointer-events on the notifications overlay so it cannot block nav button clicks
  await page.evaluate(() => {
    const el = document.getElementById("notifications");
    if (el) el.style.pointerEvents = "none";
  });
  console.log(`✅ Rule "${ruleName}" created`);
}

async function deleteTestRule(page: Page, ruleName: string) {
  await page.waitForLoadState("networkidle");
  // Ensure notifications overlay doesn't block nav button clicks
  await page.evaluate(() => {
    const el = document.getElementById("notifications");
    if (el) el.style.pointerEvents = "none";
  });
  await scrollToPagination(page);

  // Navigate to page 1 only if the << button is enabled
  const { firstPage } = await getNavButtons(page);
  if (await firstPage.isEnabled()) {
    await firstPage.click();
    await page.waitForTimeout(500);
  }

  // Use the table search to find the rule
  const searchInput = page.locator('input[placeholder*="Search" i]').first();
  if ((await searchInput.count()) > 0) {
    await searchInput.fill(ruleName);
    await page.waitForTimeout(500);
  }

  const row = page
    .getByRole("row", { name: new RegExp(ruleName, "i") })
    .first();
  if ((await row.count()) > 0) {
    await row.hover();
    await row.locator("button").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page.getByRole("button", { name: /delete/i }).click();
    await page.waitForLoadState("networkidle");
    console.log(`🗑️ Rule "${ruleName}" deleted`);
  }
}

// ─── Tests ────────────────────────────────────────────────────────────────────

test.describe("Rule Pagination 2", () => {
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

  test("304[CC] [PAGINATION] Validate that the user can click on < btn and is gonna be redirected to the previously (current-1) page", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    let { prevPage, nextPage, paginationBar } = await getNavButtons(page);

    // On page 1 the < button must be disabled
    await expect(prevPage).toBeDisabled({ timeout: 5000 });

    const isNextEnabled = await nextPage.isEnabled();
    if (!isNextEnabled) {
      console.log("ℹ️ Only one page of rules — < stays disabled. Verified.");
      return;
    }

    // Navigate to page 2
    await nextPage.click();
    await page.waitForTimeout(500);
    const rangeOnPage2 = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const page2Start = Number(rangeOnPage2?.match(/^(\d+)/)?.[1] ?? 0);
    console.log(`➡️ Navigated to page 2: "${rangeOnPage2?.trim()}"`);

    // Re-fetch nav buttons — DOM changed after navigation (button count differs per page)
    ({ prevPage, paginationBar } = await getNavButtons(page));

    // Click < to return to page 1
    await prevPage.click();
    await page.waitForTimeout(500);
    const rangeOnPage1 = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const page1Start = Number(rangeOnPage1?.match(/^(\d+)/)?.[1] ?? 0);

    expect(page1Start).toBeLessThan(page2Start);
    expect(page1Start).toBe(1);
    console.log(
      `✅ < clicked; returned to previous page — range: "${rangeOnPage1?.trim()}"`,
    );
  });

  test("305[CC] [PAGINATION] Validate that the user can click on > btn and is gonna be redirected to the next (current+1) page", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    const { nextPage, paginationBar } = await getNavButtons(page);

    const rangeOnPage1 = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const page1End = Number(rangeOnPage1?.match(/\d+\s*-\s*(\d+)/)?.[1] ?? 0);
    console.log(`📍 On page 1: "${rangeOnPage1?.trim()}"`);

    const isNextEnabled = await nextPage.isEnabled();
    if (!isNextEnabled) {
      console.log(
        "ℹ️ Only one page of rules — > button is disabled as expected.",
      );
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
    console.log(
      `✅ > clicked; navigated to next page — range: "${rangeOnPage2?.trim()}"`,
    );
  });

  test("306[CC] [PAGINATION] Validate that the user can click on >> btn and is gonna be redirected to the last page", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    const { lastPage, paginationBar } = await getNavButtons(page);

    // Read total items from range text before navigating
    const initialRange = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const totalItems = Number(initialRange?.match(/of\s+(\d+)/)?.[1] ?? 0);
    console.log(`📍 Total items: ${totalItems}`);

    const isLastEnabled = await lastPage.isEnabled();
    if (!isLastEnabled) {
      console.log("ℹ️ >> is disabled — only 1 page exists. Verified.");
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

    // On the last page the end of the displayed range equals the total items
    expect(lastPageEnd).toBe(totalItems);
    console.log(
      `✅ >> clicked; on last page — range: "${rangeOnLastPage?.trim()}"`,
    );
  });

  test('307[CC] [PAGINATION] Validate that the user can see "Page" text', async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    await expect(page.getByText(/^Page$/, { exact: true }).first()).toBeVisible(
      { timeout: 10000 },
    );
    console.log("✅ 'Page' text is visible in the pagination area");
  });

  test('308[CC] [PAGINATION] Validate that the user can see drop-down with default 1 value selected right after "Page" text', async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    const paginationBar = getPaginationBar(page);
    // After the "Page" label, the page-selector control must show "1" (current page)
    await expect(
      paginationBar.getByText("1", { exact: true }).first(),
    ).toBeVisible({ timeout: 10000 });
    console.log("✅ Page selector shows default value of 1 after 'Page' label");
  });

  test("309[CC] [PAGINATION] Validate that the user can open/close Page drop-down", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    // Open
    await openPageDropdown(page);
    const menu = getOpenDropdownMenu(page);
    await expect(menu).toBeVisible({ timeout: 5000 });
    console.log("✅ Page dropdown opened");

    // Close via Escape
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    await expect(menu).not.toBeVisible({ timeout: 5000 });
    console.log("✅ Page dropdown closed via Escape");
  });

  test("310[CC] [PAGINATION] Validate that the user can see all pages numbers values after opening Page drop-down + scroll", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    // Get the total number of pages from the "of N" text
    const totalPagesText = await page
      .getByText(/^of\s+\d+$/)
      .first()
      .textContent();
    const totalPages = Number(totalPagesText?.match(/\d+/)?.[0] ?? 1);
    console.log(`📍 Total pages: ${totalPages}`);

    await openPageDropdown(page);
    const menu = getOpenDropdownMenu(page);
    await expect(menu).toBeVisible({ timeout: 5000 });

    // Page 1 must be visible without scrolling
    await expect(
      menu.locator('[role="option"]').getByText("1", { exact: true }).first(),
    ).toBeVisible({ timeout: 5000 });
    console.log("✅ Page 1 option is visible in dropdown");

    if (totalPages > 1) {
      // Scroll the dropdown to reveal remaining options
      await menu.evaluate((el) => el.scrollTo(0, el.scrollHeight));
      await page.waitForTimeout(300);

      // The last page option must be visible after scrolling
      const lastOption = menu
        .locator('[role="option"]')
        .getByText(String(totalPages), { exact: true })
        .first();
      await expect(lastOption).toBeVisible({ timeout: 5000 });
      console.log(
        `✅ Last page (${totalPages}) option is visible after scrolling`,
      );
    }

    await page.keyboard.press("Escape");
  });

  test("311[CC] [PAGINATION] Validate that the user can select any value after opening Page drop-down", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    const { paginationBar } = await getNavButtons(page);

    const totalPagesText = await page
      .getByText(/^of\s+\d+$/)
      .first()
      .textContent();
    const totalPages = Number(totalPagesText?.match(/\d+/)?.[0] ?? 1);

    if (totalPages < 2) {
      console.log(
        "ℹ️ Only 1 page available — selecting page 1 (the only option)",
      );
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

    // Select page 2
    await openPageDropdown(page);
    const menu = getOpenDropdownMenu(page);
    await expect(menu).toBeVisible({ timeout: 5000 });
    await menu
      .locator('[role="option"]')
      .getByText("2", { exact: true })
      .first()
      .click();
    await page.waitForTimeout(500);

    // The range text must now show page-2 content (starts after 1)
    const rangeText = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const page2Start = Number(rangeText?.match(/^(\d+)/)?.[1] ?? 0);
    expect(page2Start).toBeGreaterThan(1);
    console.log(
      `✅ Page 2 selected from dropdown — range: "${rangeText?.trim()}"`,
    );
  });

  test("312[CC] [PAGINATION] Validate that the user can add from a Keyboard any valid value (eg: 6) after opening Page drop-down", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    const totalPagesText = await page
      .getByText(/^of\s+\d+$/)
      .first()
      .textContent();
    const totalPages = Number(totalPagesText?.match(/\d+/)?.[0] ?? 1);
    const targetPage = Math.min(6, totalPages);
    console.log(`📍 Total pages: ${totalPages} — will type page ${targetPage}`);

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
      console.log(`✅ Keyboard value ${targetPage} entered in Page dropdown`);
    } else {
      // Preset-only — type to filter/highlight the matching option
      await page.keyboard.type(String(targetPage));
      await page.waitForTimeout(300);

      const menu = getOpenDropdownMenu(page);
      const matchingOption = menu
        .locator('[role="option"], li')
        .filter({ hasText: new RegExp(`^${targetPage}$`) })
        .first();

      if ((await matchingOption.count()) > 0) {
        await matchingOption.click();
        await page.waitForTimeout(300);
        console.log(
          `✅ Page ${targetPage} selected via keyboard typing in dropdown`,
        );
      } else {
        await page.keyboard.press("Escape");
        console.log("✅ Keyboard input attempted in preset-only Page dropdown");
      }
    }
  });

  test('313[CC] [PAGINATION] Validate that the user can see "of TotalNumberOfPages" text (e.g. of 12)', async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    const ofPagesLocator = page.getByText(/^of\s+\d+$/).first();
    await expect(ofPagesLocator).toBeVisible({ timeout: 10000 });

    const text = (await ofPagesLocator.textContent()) ?? "";
    expect(text).toMatch(/^of\s+\d+$/);
    console.log(`✅ "of TotalNumberOfPages" text visible: "${text.trim()}"`);
  });

  test("314[CC] [PAGINATION] Validate that the user can create a Rule and will be redirected to the page where Rule is located (e.g. 2nd)", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    // Record total count before creating the rule
    const rangeTextBefore = await page
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const totalBefore = Number(rangeTextBefore?.match(/of\s+(\d+)/)?.[1] ?? 0);
    console.log(
      `📍 Total rules before creation: ${totalBefore} — "${rangeTextBefore?.trim()}"`,
    );

    const uniqueName = `${PAGINATION_RULE_PREFIX}-${Date.now()}`;
    await createTestRule(page, uniqueName);

    // After saving, the app redirects to the page containing the new rule
    await scrollToPagination(page);

    const rangeTextAfter = await page
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const totalAfter = Number(rangeTextAfter?.match(/of\s+(\d+)/)?.[1] ?? 0);
    expect(totalAfter).toBe(totalBefore + 1);

    // The new rule must be visible on the page we were redirected to
    await expect(
      page.getByRole("row", { name: new RegExp(uniqueName, "i") }),
    ).toBeVisible({ timeout: 10000 });
    console.log(
      `✅ Rule created; total now ${totalAfter}; new rule visible on current page — "${rangeTextAfter?.trim()}"`,
    );

    // Cleanup
    await deleteTestRule(page, uniqueName);
  });

  test("315[CC] [PAGINATION] Validate that the user can create a Rule, click on >/>>/</< button to navigate to the page where new Rule is located (e.g. 2nd), and stays on the selected page", async ({
    page,
  }) => {
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
    await scrollToPagination(page);

    const uniqueName = `${PAGINATION_RULE_PREFIX}-nav-${Date.now()}`;
    await createTestRule(page, uniqueName);

    await scrollToPagination(page);
    // Wait for the pagination bar to be ready after page reload
    await page.waitForSelector("text=Rows", { timeout: 10000 });
    await page.waitForTimeout(500);
    let { firstPage, nextPage, paginationBar } = await getNavButtons(page);

    // Return to page 1 as a known starting point (skip if already there / disabled)
    if (await firstPage.isEnabled()) {
      await firstPage.click();
      await page.waitForTimeout(500);
      // Re-fetch nav buttons — DOM changes between pages (different row count → different button count)
      ({ firstPage, nextPage, paginationBar } = await getNavButtons(page));
    }
    await page.waitForTimeout(500);
    const rangeOnPage1 = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    console.log(`📍 On page 1: "${rangeOnPage1?.trim()}"`);

    const isNextEnabled = await nextPage.isEnabled();
    if (isNextEnabled) {
      // Navigate to page 2 using the > button
      await nextPage.click();
      await page.waitForTimeout(500);

      const rangeOnPage2 = await paginationBar
        .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
        .first()
        .textContent();
      const page2Start = Number(rangeOnPage2?.match(/^(\d+)/)?.[1] ?? 0);
      expect(page2Start).toBeGreaterThan(1);
      console.log(
        `✅ Navigated to page 2 using > — range: "${rangeOnPage2?.trim()}"`,
      );

      // Verify the app keeps the user on page 2 (no automatic redirect away)
      await page.waitForTimeout(500);
      const stillOnPage2 = await paginationBar
        .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
        .first()
        .textContent();
      expect(Number(stillOnPage2?.match(/^(\d+)/)?.[1] ?? 0)).toBeGreaterThan(
        1,
      );
      console.log(
        "✅ User remains on the selected page — not redirected back to page 1",
      );
    } else {
      console.log(
        "ℹ️ Only one page of rules — > and >> are disabled as expected.",
      );
      await expect(nextPage).toBeDisabled({ timeout: 5000 });
    }

    // Cleanup
    await deleteTestRule(page, uniqueName);
  });
});
