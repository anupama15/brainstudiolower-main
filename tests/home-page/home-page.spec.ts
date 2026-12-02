import { test, expect } from "../fixtures/auth";

const AREA = "Production";
const AREA_NO_DATA = "marcinautomation";

test.describe("Home Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/merchandising");
    await page.waitForLoadState("networkidle");
  });

  test(
    "1 Validate that the user is able to see icon Hi [user_name], welcome back. Here's what's been happening. text",
    { tag: "@low" },
    async ({ page }) => {
      // Verify the welcome banner icon and greeting text are visible
      const welcomeText = page
        .getByText(/hi\s+\S+,?\s+welcome back/i)
        .or(page.locator("text=welcome back"))
        .first();
      await expect(welcomeText).toBeVisible({ timeout: 15000 });

      // Verify the "Here's what's been happening." subtitle text is visible
      const subText = page.getByText(/here.s what.s been happening/i).first();
      await expect(subText).toBeVisible({ timeout: 10000 });
    },
  );

  test(
    "2 Validate that the user can see button with 7 days, 30 days, 90 days, 1 year, ALL values in a Drop-down",
    { tag: "@critical" },
    async ({ page }) => {
      const expectedOptions = ["7 days", "30 days", "90 days", "1 year", "ALL"];

      // Locate and click the date range dropdown button
      const dropdownButton = page
        .locator(
          'button[aria-haspopup="listbox"], button[aria-haspopup="menu"], [role="combobox"], [data-testid*="date-range"], [data-testid*="period"], [data-testid*="time-range"]',
        )
        .first();

      await dropdownButton.waitFor({ state: "visible", timeout: 15000 });
      await dropdownButton.click();

      // Wait for the dropdown options to appear
      await page.waitForTimeout(500);

      for (const option of expectedOptions) {
        const optionLocator = page
          .getByRole("option", { name: new RegExp(`^${option}$`, "i") })
          .or(
            page
              .locator(
                `[role="menuitem"], [role="listitem"], li, [role="option"]`,
              )
              .filter({ hasText: new RegExp(`^${option}$`, "i") }),
          )
          .first();

        await expect(optionLocator).toBeVisible({
          timeout: 5000,
        });
      }
    },
  );

  test(
    "3 Validate that the default selected period is 7 days",
    { tag: "@medium" },
    async ({ page }) => {
      const dropdownButton = page
        .locator(
          'button[aria-haspopup="listbox"], button[aria-haspopup="menu"], [role="combobox"], [data-testid*="date-range"], [data-testid*="period"], [data-testid*="time-range"]',
        )
        .first();

      await dropdownButton.waitFor({ state: "visible", timeout: 15000 });

      // Verify the default selected value shows "7 days" (UI may render in uppercase)
      await expect(dropdownButton).toContainText("7", {
        ignoreCase: true,
        timeout: 8000,
      });
    },
  );

  test(
    "4 Validate that the user is able to click on each period in a Drop-down and get valid results",
    { tag: "@critical" },
    async ({ page }) => {
      // Check current area — if it doesn't match Production, open the dropdown and select it
      const areaSpan = page.locator('span:has-text("Area")').first();
      await areaSpan.waitFor({ state: "visible", timeout: 10000 });

      const currentAreaText = await areaSpan
        .locator("..")
        .textContent()
        .catch(() => "");

      if (!currentAreaText?.toLowerCase().includes(AREA.toLowerCase())) {
        await areaSpan.click({ force: true });
        await page.waitForTimeout(400);

        const areaSearch = page.locator('input[placeholder="Search"]').last();
        await areaSearch.waitFor({ state: "visible", timeout: 5000 });
        await areaSearch.fill(AREA);
        await page.waitForTimeout(500);

        // If the area doesn't exist in this environment, close the dropdown and continue
        const noAreaAvailable = page.locator("text=No Area Available");
        const areaNotFound = await noAreaAvailable
          .isVisible({ timeout: 2000 })
          .catch(() => false);

        if (areaNotFound) {
          console.warn(
            `⚠️ Area "${AREA}" not found in this environment — continuing with currently selected area`,
          );
          await page.keyboard.press("Escape");
          await page.waitForTimeout(300);
        } else {
          await page
            .locator('[role="menuitem"]')
            .filter({ hasText: new RegExp(`^${AREA}$`, "i") })
            .first()
            .click();
          await page.waitForTimeout(400);

          // Apply the selection
          await page.locator('button:has-text("APPLY")').first().click();
          await page.waitForLoadState("networkidle");
        }
      }

      const periods = ["7 days", "30 days", "90 days", "1 year", "ALL"];

      const dropdownButton = page
        .locator(
          'button[aria-haspopup="listbox"], button[aria-haspopup="menu"], [role="combobox"], [data-testid*="date-range"], [data-testid*="period"], [data-testid*="time-range"]',
        )
        .first();

      await dropdownButton.waitFor({ state: "visible", timeout: 15000 });

      for (const period of periods) {
        // Open the dropdown
        await dropdownButton.click();
        await page.waitForTimeout(400);

        // Click the desired period option (case-insensitive)
        const option = page
          .getByRole("option", { name: new RegExp(`^${period}$`, "i") })
          .or(
            page
              .locator(
                `[role="menuitem"], [role="listitem"], li, [role="option"]`,
              )
              .filter({ hasText: new RegExp(`^${period}$`, "i") }),
          )
          .first();

        await option.waitFor({ state: "visible", timeout: 5000 });
        await option.click();
        await page.waitForLoadState("networkidle");

        // Verify the dropdown now reflects the selected period (UI renders in uppercase)
        await expect(dropdownButton).toContainText(period, {
          ignoreCase: true,
          timeout: 8000,
        });

        // Verify stat cards are visible as valid results
        const statCard = page
          .locator("text=SEARCH REVENUE")
          .or(page.locator("text=SEARCH PERFORMANCE"))
          .or(page.locator("text=VISITORS"))
          .or(page.locator("text=AVERAGE ORDER VALUE"))
          .first();
        await expect(statCard).toBeVisible({ timeout: 10000 });
      }
    },
  );

  test(
    "5 Validate that the user is able to see today's date section",
    { tag: "@medium" },
    async ({ page }) => {
      // 1. Verify the TODAY header is visible
      const todayHeader = page
        .getByText(/^today$/i)
        .or(page.locator("text=TODAY"))
        .first();
      await expect(todayHeader).toBeVisible({ timeout: 10000 });

      // 2. Verify a date string matching the format "Mon DD, YYYY" is visible
      //    e.g. "Sep 23, 2024" or "Jul 13, 2026"
      const datePattern =
        /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2},\s+\d{4}$/i;
      const dateText = page.locator("text=" + new Date().getFullYear()).first();
      await expect(dateText).toBeVisible({ timeout: 10000 });

      // Additional check: the visible text matches the expected date pattern
      const allDateCandidates = await page
        .locator("*")
        .filter({ hasText: datePattern })
        .all();
      const matchFound = allDateCandidates.length > 0;
      expect(
        matchFound,
        `Expected a date in "Mon DD, YYYY" format to be visible on the page`,
      ).toBe(true);
    },
  );

  test(
    "6 Validate that the user is able to see 4 chart windows - SEARCH REVENUE, SEARCH PERFORMANCE, VISITORS, AVERAGE ORDER VALUE",
    { tag: "@critical" },
    async ({ page }) => {
      // Ensure area is set to Production
      const areaSpan = page.locator('span:has-text("Area")').first();
      await areaSpan.waitFor({ state: "visible", timeout: 10000 });

      const currentAreaText = await areaSpan
        .locator("..")
        .textContent()
        .catch(() => "");

      if (!currentAreaText?.toLowerCase().includes(AREA.toLowerCase())) {
        await areaSpan.click({ force: true });
        await page.waitForTimeout(400);

        const areaSearch = page.locator('input[placeholder="Search"]').last();
        await areaSearch.waitFor({ state: "visible", timeout: 5000 });
        await areaSearch.fill(AREA);
        await page.waitForTimeout(500);

        const noAreaAvailable = page.locator("text=No Area Available");
        const areaNotFound = await noAreaAvailable
          .isVisible({ timeout: 2000 })
          .catch(() => false);

        if (areaNotFound) {
          console.warn(
            `⚠️ Area "${AREA}" not found in this environment — continuing with currently selected area`,
          );
          await page.keyboard.press("Escape");
          await page.waitForTimeout(300);
        } else {
          await page
            .locator('[role="menuitem"]')
            .filter({ hasText: new RegExp(`^${AREA}$`, "i") })
            .first()
            .click();
          await page.waitForTimeout(400);

          await page.locator('button:has-text("APPLY")').first().click();
          await page.waitForLoadState("networkidle");
        }
      }

      // Verify all 4 chart windows are visible
      const chartTitles = [
        "SEARCH REVENUE",
        "SEARCH PERFORMANCE",
        "VISITORS",
        "AVERAGE ORDER VALUE",
      ];

      for (const title of chartTitles) {
        await expect(page.locator(`text=${title}`).first()).toBeVisible({
          timeout: 10000,
        });
      }
    },
  );

  test(
    "7 Validate that the user is able to see the table with Top Searches and Top Null Searches tabs and see the list of searches if there is some data",
    { tag: "@high" },
    async ({ page }) => {
      // Ensure area is set to Production
      const areaSpan = page.locator('span:has-text("Area")').first();
      await areaSpan.waitFor({ state: "visible", timeout: 10000 });

      const currentAreaText = await areaSpan
        .locator("..")
        .textContent()
        .catch(() => "");

      if (!currentAreaText?.toLowerCase().includes(AREA.toLowerCase())) {
        await areaSpan.click({ force: true });
        await page.waitForTimeout(400);

        const areaSearch = page.locator('input[placeholder="Search"]').last();
        await areaSearch.waitFor({ state: "visible", timeout: 5000 });
        await areaSearch.fill(AREA);
        await page.waitForTimeout(500);

        const noAreaAvailable = page.locator("text=No Area Available");
        const areaNotFound = await noAreaAvailable
          .isVisible({ timeout: 2000 })
          .catch(() => false);

        if (areaNotFound) {
          console.warn(
            `⚠️ Area "${AREA}" not found in this environment — continuing with currently selected area`,
          );
          await page.keyboard.press("Escape");
          await page.waitForTimeout(300);
        } else {
          await page
            .locator('[role="menuitem"]')
            .filter({ hasText: new RegExp(`^${AREA}$`, "i") })
            .first()
            .click();
          await page.waitForTimeout(400);

          await page.locator('button:has-text("APPLY")').first().click();
          await page.waitForLoadState("networkidle");
        }
      }

      // Verify the Top Searches tab is visible and active by default
      const topSearchesTab = page
        .getByRole("tab", { name: /top searches/i })
        .or(
          page
            .locator('button, [role="tab"]')
            .filter({ hasText: /^top searches$/i }),
        )
        .first();
      await expect(topSearchesTab).toBeVisible({ timeout: 10000 });

      // Verify the Top Null Searches tab is visible
      const topNullSearchesTab = page
        .getByRole("tab", { name: /top null searches/i })
        .or(
          page
            .locator('button, [role="tab"]')
            .filter({ hasText: /^top null searches$/i }),
        )
        .first();
      await expect(topNullSearchesTab).toBeVisible({ timeout: 10000 });

      // Wait a few seconds for data to load
      await page.waitForTimeout(3000);

      // Scroll the Top Searches tab into view and click it
      await topSearchesTab.scrollIntoViewIfNeeded();
      await topSearchesTab.click();
      await page.waitForTimeout(2000);

      // Each data row contains all four metric labels: REVENUE, SEARCHES, ORDERS, CTR
      const topSearchesRows = page
        .locator("div, li")
        .filter({ hasText: /REVENUE/ })
        .filter({ hasText: /SEARCHES/ })
        .filter({ hasText: /ORDERS/ });
      const topSearchesRowCount = await topSearchesRows.count();
      if (topSearchesRowCount > 0) {
        await expect(topSearchesRows.first()).toBeVisible({ timeout: 5000 });
        console.log(`✅ Top Searches: ${topSearchesRowCount} row(s) found`);
      } else {
        console.log("ℹ️ Top Searches: no data available");
      }

      // Switch to Top Null Searches tab and check for data rows
      await topNullSearchesTab.scrollIntoViewIfNeeded();
      await topNullSearchesTab.click();
      await page.waitForTimeout(2000);

      const topNullRows = page
        .locator("div, li")
        .filter({ hasText: /REVENUE/ })
        .filter({ hasText: /SEARCHES/ })
        .filter({ hasText: /ORDERS/ });
      const topNullRowCount = await topNullRows.count();
      if (topNullRowCount > 0) {
        await expect(topNullRows.first()).toBeVisible({ timeout: 5000 });
        console.log(`✅ Top Null Searches: ${topNullRowCount} row(s) found`);
      } else {
        console.log("ℹ️ Top Null Searches: no data available");
      }
    },
  );

  test(
    "8 Validate that the user is able to click on Top Searches and Top Null Searches tab and see 'No data available' for each tab if there is NO data",
    { tag: "@high" },
    async ({ page }) => {
      // Ensure area is set to marcinautomation (expected to have no search data)
      const areaSpan = page.locator('span:has-text("Area")').first();
      await areaSpan.waitFor({ state: "visible", timeout: 10000 });

      const currentAreaText = await areaSpan
        .locator("..")
        .textContent()
        .catch(() => "");

      if (
        !currentAreaText?.toLowerCase().includes(AREA_NO_DATA.toLowerCase())
      ) {
        await areaSpan.click({ force: true });
        await page.waitForTimeout(400);

        const areaSearch = page.locator('input[placeholder="Search"]').last();
        await areaSearch.waitFor({ state: "visible", timeout: 5000 });
        await areaSearch.fill(AREA_NO_DATA);
        await page.waitForTimeout(500);

        await page
          .locator('[role="menuitem"]')
          .filter({ hasText: new RegExp(`^${AREA_NO_DATA}$`, "i") })
          .first()
          .click();
        await page.waitForTimeout(400);

        await page.locator('button:has-text("APPLY")').first().click();
        await page.waitForLoadState("networkidle");
      }

      // Wait for the page to settle
      await page.waitForTimeout(3000);

      // Verify Top Searches tab is visible and click it
      const topSearchesTab = page
        .getByRole("tab", { name: /top searches/i })
        .or(
          page
            .locator('button, [role="tab"]')
            .filter({ hasText: /^top searches$/i }),
        )
        .first();
      await expect(topSearchesTab).toBeVisible({ timeout: 10000 });
      await topSearchesTab.scrollIntoViewIfNeeded();
      await topSearchesTab.click();
      await page.waitForTimeout(2000);

      // Verify "No data available" is shown for Top Searches
      const noDataTop = page
        .locator("text=No data available")
        .or(page.locator("text=No Data Available"))
        .or(page.locator("text=no data available"))
        .first();
      await expect(noDataTop).toBeVisible({ timeout: 10000 });

      // Verify Top Null Searches tab is visible and click it
      const topNullSearchesTab = page
        .getByRole("tab", { name: /top null searches/i })
        .or(
          page
            .locator('button, [role="tab"]')
            .filter({ hasText: /^top null searches$/i }),
        )
        .first();
      await expect(topNullSearchesTab).toBeVisible({ timeout: 10000 });
      await topNullSearchesTab.scrollIntoViewIfNeeded();
      await topNullSearchesTab.click();
      await page.waitForTimeout(2000);

      // Verify "No data available" is shown for Top Null Searches
      const noDataNull = page
        .locator("text=No data available")
        .or(page.locator("text=No Data Available"))
        .or(page.locator("text=no data available"))
        .first();
      await expect(noDataNull).toBeVisible({ timeout: 10000 });
    },
  );

  test(
    "9 Validate that the user can see Rules button in the table",
    { tag: "@high" },
    async ({ page }) => {
      // Ensure area is set to marcinautomation
      const areaSpan = page.locator('span:has-text("Area")').first();
      await areaSpan.waitFor({ state: "visible", timeout: 10000 });

      const currentAreaText = await areaSpan
        .locator("..")
        .textContent()
        .catch(() => "");

      if (
        !currentAreaText?.toLowerCase().includes(AREA_NO_DATA.toLowerCase())
      ) {
        await areaSpan.click({ force: true });
        await page.waitForTimeout(400);

        const areaSearch = page.locator('input[placeholder="Search"]').last();
        await areaSearch.waitFor({ state: "visible", timeout: 5000 });
        await areaSearch.fill(AREA_NO_DATA);
        await page.waitForTimeout(500);

        await page
          .locator('[role="menuitem"]')
          .filter({ hasText: new RegExp(`^${AREA_NO_DATA}$`, "i") })
          .first()
          .click();
        await page.waitForTimeout(400);

        await page.locator('button:has-text("APPLY")').first().click();
        await page.waitForLoadState("networkidle");
      }

      // Verify the Rules button is visible in the table
      const rulesButton = page
        .getByRole("button", { name: /^rules$/i })
        .or(page.getByRole("link", { name: /^rules$/i }))
        .or(page.locator("button, a").filter({ hasText: /^rules$/i }))
        .first();

      await expect(rulesButton).toBeVisible({ timeout: 10000 });
    },
  );

  test(
    "10 Validate that the user is able to click on Rules button",
    { tag: "@low" },
    async ({ page }) => {
      // Ensure area is set to marcinautomation
      const areaSpan = page.locator('span:has-text("Area")').first();
      await areaSpan.waitFor({ state: "visible", timeout: 10000 });

      const currentAreaText = await areaSpan
        .locator("..")
        .textContent()
        .catch(() => "");

      if (
        !currentAreaText?.toLowerCase().includes(AREA_NO_DATA.toLowerCase())
      ) {
        await areaSpan.click({ force: true });
        await page.waitForTimeout(400);

        const areaSearch = page.locator('input[placeholder="Search"]').last();
        await areaSearch.waitFor({ state: "visible", timeout: 5000 });
        await areaSearch.fill(AREA_NO_DATA);
        await page.waitForTimeout(500);

        await page
          .locator('[role="menuitem"]')
          .filter({ hasText: new RegExp(`^${AREA_NO_DATA}$`, "i") })
          .first()
          .click();
        await page.waitForTimeout(400);

        await page.locator('button:has-text("APPLY")').first().click();
        await page.waitForLoadState("networkidle");
      }

      // Click the Rules button
      const rulesButton = page
        .getByRole("button", { name: /^rules$/i })
        .or(page.getByRole("link", { name: /^rules$/i }))
        .or(page.locator("button, a").filter({ hasText: /^rules$/i }))
        .first();

      await rulesButton.waitFor({ state: "visible", timeout: 10000 });
      await rulesButton.click();

      // Verify navigation to the Rules page
      await page.waitForLoadState("networkidle");
      await expect(page).toHaveURL(/rules/i, { timeout: 10000 });
    },
  );

  test(
    "11 Validate that the user is redirected to the main Rule page after clicking on Rules button",
    { tag: "@low" },
    async ({ page }) => {
      // Ensure area is set to marcinautomation
      const areaSpan = page.locator('span:has-text("Area")').first();
      await areaSpan.waitFor({ state: "visible", timeout: 10000 });

      const currentAreaText = await areaSpan
        .locator("..")
        .textContent()
        .catch(() => "");

      if (
        !currentAreaText?.toLowerCase().includes(AREA_NO_DATA.toLowerCase())
      ) {
        await areaSpan.click({ force: true });
        await page.waitForTimeout(400);

        const areaSearch = page.locator('input[placeholder="Search"]').last();
        await areaSearch.waitFor({ state: "visible", timeout: 5000 });
        await areaSearch.fill(AREA_NO_DATA);
        await page.waitForTimeout(500);

        await page
          .locator('[role="menuitem"]')
          .filter({ hasText: new RegExp(`^${AREA_NO_DATA}$`, "i") })
          .first()
          .click();
        await page.waitForTimeout(400);

        await page.locator('button:has-text("APPLY")').first().click();
        await page.waitForLoadState("networkidle");
      }

      // Click the Rules button
      const rulesButton = page
        .getByRole("button", { name: /^rules$/i })
        .or(page.getByRole("link", { name: /^rules$/i }))
        .or(page.locator("button, a").filter({ hasText: /^rules$/i }))
        .first();

      await rulesButton.waitFor({ state: "visible", timeout: 10000 });
      await rulesButton.click();
      await page.waitForLoadState("networkidle");

      // Verify the user lands on the main Rules page
      await expect(page).toHaveURL(/\/rules\b/i, { timeout: 10000 });

      // Verify the Rules page content is visible (title text + CREATE button)
      await expect(page.locator("text=Rules").first()).toBeVisible({
        timeout: 10000,
      });
      await expect(
        page
          .getByRole("button", { name: /^create$/i })
          .or(page.getByRole("link", { name: /^create$/i }))
          .first(),
      ).toBeVisible({ timeout: 10000 });
    },
  );
});
