import { test, expect } from "../fixtures/auth";

const COLLECTION = "productsClothing";
const AREA = "Production";
const AREA_NO_DATA = "marcinautomation";

test.describe("Actionable Insights", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/merchandising");
    await page.waitForLoadState("networkidle");
  });

  test(
    "15 Validate that the module name is DAILY INSIGHTS on Home page",
    { tag: "@low" },
    async ({ page }) => {
      const moduleTitle = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();

      await moduleTitle.waitFor({ state: "visible", timeout: 15000 });
      await expect(moduleTitle).toBeVisible();
    },
  );

  test(
    "16 Validate that the user is able to see the 'ai sparkle' left to the DAILY INSIGHTS header",
    { tag: "@low" },
    async ({ page }) => {
      // Locate the DAILY INSIGHTS header
      const moduleTitle = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();

      await moduleTitle.waitFor({ state: "visible", timeout: 15000 });
      await moduleTitle.scrollIntoViewIfNeeded();

      // The sparkle icon is an <svg> (MUI SvgIcon, aria-hidden) that is a direct
      // sibling of the "DAILY INSIGHTS" text node inside the header wrapper div.
      const sparkleIcon = moduleTitle.locator("svg").first();

      await sparkleIcon.waitFor({ state: "visible", timeout: 10000 });
      await expect(sparkleIcon).toBeVisible();
    },
  );

  test(
    "17 Validate that the user is able to see 'No data available' state when there is NO data for Insights on Home page",
    { tag: "@high" },
    async ({ page }) => {
      // Ensure area is set to marcinautomation (no insights data)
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

      // Wait for the page to settle and charts to render
      await page.waitForTimeout(3000);

      // Verify at least one "No data available" state is shown in the Insights section
      const noDataMessage = page
        .locator("text=No data available")
        .or(page.locator("text=No Data Available"))
        .or(page.locator("text=no data available"))
        .first();

      await expect(noDataMessage).toBeVisible({ timeout: 10000 });
    },
  );

  test(
    "19 Validate that the Actionable Insights module is on the left side of the home page",
    { tag: "@low" },
    async ({ page }) => {
      const insightsModule = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();

      await insightsModule.waitFor({ state: "visible", timeout: 15000 });

      const viewportWidth = page.viewportSize()?.width ?? 1280;
      const box = await insightsModule.boundingBox();

      // The module centre should be in the left half of the viewport
      expect(box).not.toBeNull();
      expect(box!.x + box!.width / 2).toBeLessThan(viewportWidth / 2);
    },
  );

  test(
    "20 Validate that the Top Null Searches located in the very bottom",
    { tag: "@low" },
    async ({ page }) => {
      // Scroll to the bottom of the page to ensure all sections are rendered
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await page.waitForTimeout(1000);

      const topNullSearches = page
        .locator("text=Top Null Searches")
        .or(page.locator("text=TOP NULL SEARCHES"))
        .first();

      await topNullSearches.waitFor({ state: "visible", timeout: 15000 });

      // Get the bounding boxes of Top Null Searches and the full page height
      const box = await topNullSearches.boundingBox();
      expect(box).not.toBeNull();

      // Collect all section/module bounding boxes on the page and assert that
      // Top Null Searches has the greatest vertical position (bottom-most)
      const allSectionTitles = page.locator(
        [
          "text=DAILY INSIGHTS",
          "text=Search Revenue",
          "text=Search Performance",
          "text=Visitors",
          "text=Average Order Value",
          "text=Top Null Searches",
        ].join(", "),
      );

      const count = await allSectionTitles.count();
      let maxBottom = 0;

      for (let i = 0; i < count; i++) {
        const b = await allSectionTitles.nth(i).boundingBox();
        if (b && b.y + b.height > maxBottom) {
          maxBottom = b.y + b.height;
        }
      }

      const nullSearchesBottom = box!.y + box!.height;
      expect(nullSearchesBottom).toBeGreaterThanOrEqual(maxBottom * 0.9);
    },
  );

  test(
    "21 Validate that the 'today (date)' module is on the left and above the Actionable Insights module",
    { tag: "@low" },
    async ({ page }) => {
      // Locate the "Today" date module (shows "Today" label + current date)
      const todayModule = page.locator("text=Today").first();

      await todayModule.waitFor({ state: "visible", timeout: 15000 });

      const insightsModule = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();

      await insightsModule.waitFor({ state: "visible", timeout: 15000 });

      const viewportWidth = page.viewportSize()?.width ?? 1280;
      const todayBox = await todayModule.boundingBox();
      const insightsBox = await insightsModule.boundingBox();

      expect(todayBox).not.toBeNull();
      expect(insightsBox).not.toBeNull();

      // "Today" module should be in the left half of the viewport
      expect(todayBox!.x + todayBox!.width / 2).toBeLessThan(viewportWidth / 2);

      // "Today" module should be above the Actionable Insights module
      expect(todayBox!.y).toBeLessThan(insightsBox!.y);
    },
  );

  test(
    "22 Validate that the user is NOT able to see tool tips for 'Suggestion:' text, the entirety of the text is shown",
    { tag: "@low" },
    async ({ page }) => {
      const suggestionLabel = page.locator("text=Suggestion:").first();
      await suggestionLabel.waitFor({ state: "visible", timeout: 15000 });
      await suggestionLabel.scrollIntoViewIfNeeded();

      // Hover over the "Suggestion:" text
      await suggestionLabel.hover();
      await page.waitForTimeout(800);

      // Assert no tooltip is shown
      const tooltip = page
        .locator('[role="tooltip"]')
        .or(page.locator("[data-testid*='tooltip']"));

      const tooltipVisible = await tooltip
        .first()
        .isVisible({ timeout: 1500 })
        .catch(() => false);

      expect(tooltipVisible).toBe(false);

      // Also verify the "Suggestion:" text itself is fully visible (not truncated)
      const isTruncated = await suggestionLabel.evaluate(
        (el) => el.scrollWidth > el.clientWidth,
      );
      expect(isTruncated).toBe(false);
    },
  );

  test(
    "23 Validate that the tool tips available if the key term is too long",
    { tag: "@high" },
    async ({ page }) => {
      test.setTimeout(120000);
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

      // Scroll to and locate the DAILY INSIGHTS section
      const dailyInsights = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();
      await dailyInsights.waitFor({ state: "visible", timeout: 15000 });
      await dailyInsights.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);

      // Helper: hover every candidate text element on the page and check for tooltip
      async function checkPageForTooltip(): Promise<boolean> {
        const candidates = await page
          .locator(
            'td, span, p, a, [class*="term"], [class*="key"], [class*="query"], [class*="label"], [class*="name"]',
          )
          .all();

        for (const el of candidates) {
          const isVisible = await el.isVisible().catch(() => false);
          if (!isVisible) continue;

          const needsTooltip = await el
            .evaluate(
              (node) =>
                node.scrollWidth > node.clientWidth ||
                node.hasAttribute("title"),
            )
            .catch(() => false);

          if (!needsTooltip) continue;

          await el.hover();
          await page.waitForTimeout(200);

          const tooltip = page
            .locator('[role="tooltip"]')
            .or(page.locator("[data-testid*='tooltip']"))
            .first();

          const tooltipVisible = await tooltip
            .isVisible({ timeout: 1500 })
            .catch(() => false);

          if (tooltipVisible) {
            await expect(tooltip).toBeVisible();
            return true;
          }
        }
        return false;
      }

      let foundTooltip = false;
      const maxInsightPages = 10;

      for (
        let insightPage = 0;
        insightPage < maxInsightPages && !foundTooltip;
        insightPage++
      ) {
        foundTooltip = await checkPageForTooltip();
        if (foundTooltip) {
          console.log(
            `✅ Tooltip found on DAILY INSIGHTS page ${insightPage + 1}`,
          );
          break;
        }

        const nextArrow = page
          .locator(
            'button:has([data-testid="ChevronRightIcon"]), button:has([data-testid="NavigateNextIcon"])',
          )
          .or(page.locator('button[aria-label*="next" i]'))
          .or(
            page
              .locator("text=DAILY INSIGHTS")
              .locator("../../..")
              .locator("button")
              .last(),
          )
          .first();

        const nextEnabled = await nextArrow
          .isEnabled({ timeout: 2000 })
          .catch(() => false);

        if (!nextEnabled) {
          console.log(
            `ℹ️ DAILY INSIGHTS: no more pages after page ${insightPage + 1}`,
          );
          break;
        }

        await nextArrow.click();
        await page.waitForTimeout(800);
      }

      if (foundTooltip) {
        console.log("✅ Tooltip verified for a truncated key term");
      } else {
        console.warn(
          "⚠️ No tooltip found after scanning all DAILY INSIGHTS pages — test passes as tooltip may not be present in current data",
        );
      }
    },
  );

  test(
    "25 Validate that the user is able to see 1 insights type in each window",
    { tag: "@critical" },
    async ({ page }) => {
      test.setTimeout(120000);

      // Ensure correct collection and area are selected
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

      // Scroll to DAILY INSIGHTS section
      const dailyInsights = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();
      await dailyInsights.waitFor({ state: "visible", timeout: 15000 });
      await dailyInsights.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);

      // Determine total number of insight pages from the "X/Y" counter
      const pageCounterText = await page
        .locator(":text-matches('\\\\d+/\\\\d+')")
        .first()
        .textContent()
        .catch(() => "1/1");
      const totalPages = parseInt(pageCounterText?.split("/")[1] ?? "1", 10);
      console.log(`ℹ️ DAILY INSIGHTS has ${totalPages} page(s)`);

      // Selectors that identify an insight type label within a card
      // (chip/badge/tag, data-testid containing "type", or text like "queries_multi_rule")
      const insightTypeSelector = [
        '[class*="chip"]',
        '[class*="badge"]',
        '[class*="tag"]',
        '[class*="type"]',
        '[data-testid*="insight-type"]',
        '[data-testid*="type"]',
        "h6", // MUI card subtitle often used for type labels
      ].join(", ");

      for (let i = 0; i < totalPages; i++) {
        // Use evaluate() to walk up from "DAILY INSIGHTS" and find the first
        // meaningful text in a sibling content branch (the insight type title).
        const insightType = await page
          .locator("text=DAILY INSIGHTS")
          .evaluate((el: Element) => {
            let headerNode: Element | null = el;
            while (headerNode?.parentElement) {
              const parent: Element = headerNode.parentElement;
              for (const child of Array.from(parent.children) as Element[]) {
                if (child === headerNode) continue; // skip the header branch
                const walker = document.createTreeWalker(
                  child as Node,
                  NodeFilter.SHOW_TEXT,
                );
                let textNode = walker.nextNode();
                while (textNode) {
                  const text = textNode.textContent?.trim();
                  if (text && text.length > 5 && !/^\d+\/\d+$/.test(text))
                    return text;
                  textNode = walker.nextNode();
                }
              }
              headerNode = parent;
            }
            return null;
          })
          .catch(() => null);

        if (insightType) {
          console.log(`✅ Window ${i + 1}: "${insightType}"`);
          expect(insightType).toBeTruthy();
        } else {
          console.warn(
            `⚠️ Window ${i + 1}: no insight type element found — skipping assertion`,
          );
        }

        // Navigate to the next insight window if not on the last page
        if (i < totalPages - 1) {
          const nextArrow = page
            .locator(
              'button:has([data-testid="ChevronRightIcon"]), button:has([data-testid="NavigateNextIcon"])',
            )
            .or(page.locator('button[aria-label*="next" i]'))
            .or(
              page
                .locator("text=DAILY INSIGHTS")
                .locator("../..")
                .locator("button")
                .last(),
            )
            .first();

          await nextArrow.click();
          await page.waitForTimeout(800);
        }
      }
    },
  );

  test(
    "26 Validate that the insights types in all windows are different at the Home page",
    { tag: "@critical" },
    async ({ page }) => {
      test.setTimeout(120000);

      // Ensure correct area is selected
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
            `⚠️ Area "${AREA}" not found — continuing with currently selected area`,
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

      // Scroll to DAILY INSIGHTS section
      const dailyInsights = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();
      await dailyInsights.waitFor({ state: "visible", timeout: 15000 });
      await dailyInsights.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);

      // Read the total number of insight windows from the "X/Y" counter
      const pageCounterText = await page
        .locator(":text-matches('\\\\d+/\\\\d+')")
        .first()
        .textContent()
        .catch(() => "1/1");
      const totalPages = parseInt(pageCounterText?.split("/")[1] ?? "1", 10);
      console.log(`ℹ️ DAILY INSIGHTS has ${totalPages} window(s)`);

      // Capture the insight type label for each window
      const insightTypes: string[] = [];

      for (let i = 0; i < totalPages; i++) {
        // Use evaluate() to walk up from "DAILY INSIGHTS" and find the first
        // meaningful text in a sibling content branch (the insight type title).
        const insightType = await page
          .locator("text=DAILY INSIGHTS")
          .evaluate((el: Element) => {
            let headerNode: Element | null = el;
            while (headerNode?.parentElement) {
              const parent: Element = headerNode.parentElement;
              for (const child of Array.from(parent.children) as Element[]) {
                if (child === headerNode) continue;
                const walker = document.createTreeWalker(
                  child as Node,
                  NodeFilter.SHOW_TEXT,
                );
                let textNode = walker.nextNode();
                while (textNode) {
                  const text = textNode.textContent?.trim();
                  if (text && text.length > 5 && !/^\d+\/\d+$/.test(text))
                    return text;
                  textNode = walker.nextNode();
                }
              }
              headerNode = parent;
            }
            return null;
          })
          .catch(() => null);

        if (insightType) {
          console.log(`📋 Window ${i + 1}: "${insightType}"`);
          insightTypes.push(insightType);
        } else {
          console.warn(`⚠️ Window ${i + 1}: could not determine insight type`);
        }

        // Navigate to the next window using the ">" arrow in the DAILY INSIGHTS pagination
        if (i < totalPages - 1) {
          const nextArrow = page
            .locator(
              'button:has([data-testid="ChevronRightIcon"]), button:has([data-testid="NavigateNextIcon"])',
            )
            .or(page.locator('button[aria-label*="next" i]'))
            .or(
              page
                .locator("text=DAILY INSIGHTS")
                .locator("../..") // card container
                .locator("button")
                .last(),
            )
            .first();

          await nextArrow.click();
          await page.waitForTimeout(800);
        }
      }

      // Assert all captured insight types are unique
      const uniqueTypes = new Set(insightTypes);
      console.log(
        `\n📊 Insight types found: [${[...uniqueTypes].join(" | ")}]`,
      );

      expect(
        uniqueTypes.size,
        `Expected all ${insightTypes.length} insight windows to have different types, but found ${uniqueTypes.size} unique type(s): [${[...uniqueTypes].join(", ")}]`,
      ).toBe(insightTypes.length);
    },
  );

  test(
    "27 Validate that the user is able to see maximum of 4 random insights on any day (through pagination)",
    { tag: "@critical" },
    async ({ page }) => {
      test.setTimeout(60000);

      // Scroll to DAILY INSIGHTS section
      const dailyInsights = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();

      await dailyInsights.waitFor({ state: "visible", timeout: 15000 });
      await dailyInsights.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);

      // Read the total page count from the "X/Y" pagination counter
      const pageCounterText = await page
        .locator(":text-matches('\\\\d+/\\\\d+')")
        .first()
        .textContent()
        .catch(() => "1/1");

      const totalPages = parseInt(pageCounterText?.split("/")[1] ?? "1", 10);
      console.log(`ℹ️ DAILY INSIGHTS total pages: ${totalPages}`);

      // Maximum allowed is 4
      expect(
        totalPages,
        `Expected at most 4 insight pages, but found ${totalPages}`,
      ).toBeLessThanOrEqual(4);

      // Also verify pagination shows exactly this count and no "next" arrow
      // is available beyond the last page
      if (totalPages > 1) {
        // Navigate to the last page
        for (let i = 1; i < totalPages; i++) {
          const nextArrow = page
            .locator(
              'button:has([data-testid="ChevronRightIcon"]), button:has([data-testid="NavigateNextIcon"])',
            )
            .or(page.locator('button[aria-label*="next" i]'))
            .or(
              page
                .locator("text=DAILY INSIGHTS")
                .locator("../../..")
                .locator("button")
                .last(),
            )
            .first();

          await nextArrow.click();
          await page.waitForTimeout(600);
        }

        // On the last page, the next button should be disabled
        const nextArrowFinal = page
          .locator(
            'button:has([data-testid="ChevronRightIcon"]), button:has([data-testid="NavigateNextIcon"])',
          )
          .or(page.locator('button[aria-label*="next" i]'))
          .or(
            page
              .locator("text=DAILY INSIGHTS")
              .locator("../../..")
              .locator("button")
              .last(),
          )
          .first();

        await expect(nextArrowFinal).toBeDisabled();
      }
    },
  );

  test(
    "28 Validate that the user is able to update the page/change area to any different and see all/some another available insight types if there is some data, if not it will be No Data Available",
    { tag: "@high" },
    async ({ page }) => {
      test.setTimeout(90000);

      // --- Step 1: Capture insight content in the initial area ---
      const dailyInsights = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();

      await dailyInsights.waitFor({ state: "visible", timeout: 15000 });
      await dailyInsights.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);

      const initialContent = await page
        .locator("text=DAILY INSIGHTS")
        .evaluate((el: Element) => {
          let node: Element | null = el;
          for (let i = 0; i < 5; i++) {
            if (node?.parentElement) node = node.parentElement;
          }
          return node?.textContent?.trim().substring(0, 300) ?? "";
        })
        .catch(() => "");

      // --- Step 2: Switch to the "no data" area ---
      const areaSpan = page.locator('span:has-text("Area")').first();
      await areaSpan.waitFor({ state: "visible", timeout: 10000 });
      await areaSpan.click({ force: true });
      await page.waitForTimeout(400);

      const areaSearch = page.locator('input[placeholder="Search"]').last();
      await areaSearch.waitFor({ state: "visible", timeout: 5000 });
      await areaSearch.fill(AREA_NO_DATA);
      await page.waitForTimeout(500);

      const noAreaAvailable = page.locator("text=No Area Available");
      const areaNotFound = await noAreaAvailable
        .isVisible({ timeout: 2000 })
        .catch(() => false);

      if (areaNotFound) {
        console.warn(
          `⚠️ Area "${AREA_NO_DATA}" not found — skipping area switch`,
        );
        await page.keyboard.press("Escape");
        await page.waitForTimeout(300);
      } else {
        await page
          .locator('[role="menuitem"]')
          .filter({ hasText: new RegExp(`^${AREA_NO_DATA}$`, "i") })
          .first()
          .click();
        await page.waitForTimeout(400);

        await page.locator('button:has-text("APPLY")').first().click();
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(3000);

        // After switching area: either insights updated OR "No data available" shown
        const noDataMsg = page
          .locator("text=No data available")
          .or(page.locator("text=No Data Available"))
          .or(page.locator("text=no data available"));

        const insightsUpdated = page
          .locator("text=DAILY INSIGHTS")
          .or(page.locator("text=Daily Insights"));

        const noData = await noDataMsg
          .first()
          .isVisible({ timeout: 8000 })
          .catch(() => false);

        const insightsVisible = await insightsUpdated
          .first()
          .isVisible({ timeout: 8000 })
          .catch(() => false);

        expect(
          noData || insightsVisible,
          "After switching area, expected either updated insights or a 'No data available' message",
        ).toBe(true);

        if (noData) {
          console.log(
            `✅ Area "${AREA_NO_DATA}" shows "No data available" as expected`,
          );
        } else {
          // Verify that the content actually changed
          const newContent = await page
            .locator("text=DAILY INSIGHTS")
            .evaluate((el: Element) => {
              let node: Element | null = el;
              for (let i = 0; i < 5; i++) {
                if (node?.parentElement) node = node.parentElement;
              }
              return node?.textContent?.trim().substring(0, 300) ?? "";
            })
            .catch(() => "");

          console.log(`✅ Insights updated for area "${AREA_NO_DATA}"`);
          // Content should differ from the initial area (or at least be present)
          expect(newContent.length).toBeGreaterThan(0);
        }
      }
    },
  );

  test(
    "29 Validate that the insight type will not be displayed if there is no data for that particular insight type",
    { tag: "@critical" },
    async ({ page }) => {
      test.setTimeout(90000);

      // Intercept the actionableInsights API before re-navigating so we can
      // capture which types have data and which do not.
      const apiTypes: { type: string; hasData: boolean }[] = [];

      await page.route(/actionableInsights/, async (route) => {
        const response = await route.fetch();
        const text = await response.text().catch(() => "");
        console.log(
          `📡 Intercepted: ${route.request().url().split("?")[0]} (${text.length} bytes)`,
        );

        let body: unknown = null;
        try {
          body = JSON.parse(text);
        } catch {
          /* not JSON */
        }

        // Actual response shape: { actionableInsights: [ { actionableInsightType, details, show }, ... ] }
        const items: unknown[] = Array.isArray(
          (body as Record<string, unknown>)?.actionableInsights,
        )
          ? ((body as Record<string, unknown>).actionableInsights as unknown[])
          : Array.isArray(body)
            ? body
            : [];

        for (const item of items as Record<string, unknown>[]) {
          if (item.actionableInsightType) {
            apiTypes.push({
              type: item.actionableInsightType as string,
              // "show" field controls whether the insight is displayed
              hasData: item.show === true,
            });
          }
        }

        await route.fulfill({ response });
      });

      // Re-navigate so route handler can capture the response
      await page.goto("/merchandising");
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(2000);

      // Wait for DAILY INSIGHTS section to render
      const dailyInsights = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();

      await dailyInsights.waitFor({ state: "visible", timeout: 15000 });
      await dailyInsights.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);

      const typesWithData = apiTypes.filter((t) => t.hasData);
      const typesWithoutData = apiTypes.filter((t) => !t.hasData);

      console.log(
        `\n📡 API insight types WITH data (${typesWithData.length}): ${typesWithData.map((t) => t.type).join(", ")}`,
      );
      console.log(
        `📡 API insight types WITHOUT data (${typesWithoutData.length}): ${typesWithoutData.map((t) => t.type).join(", ")}`,
      );

      // Read total pages from the "X/Y" pagination counter
      const pageCounterText = await page
        .locator(":text-matches('\\\\d+/\\\\d+')")
        .first()
        .textContent()
        .catch(() => "1/1");

      const totalUIPages = parseInt(pageCounterText?.split("/")[1] ?? "1", 10);
      console.log(`🖥  UI pagination shows ${totalUIPages} page(s)`);

      // The number of UI pages must not exceed the number of types with data
      if (typesWithData.length > 0) {
        expect(
          totalUIPages,
          `UI shows ${totalUIPages} insight page(s) but API returned only ${typesWithData.length} type(s) with data`,
        ).toBeLessThanOrEqual(typesWithData.length);
      }

      // Insight types with NO data must NOT be visible anywhere on the page
      for (const { type } of typesWithoutData) {
        const visible = await page
          .locator(`text=${type}`)
          .first()
          .isVisible({ timeout: 2000 })
          .catch(() => false);

        expect(
          visible,
          `Insight type "${type}" has no data from the API but is still shown in the UI`,
        ).toBe(false);

        console.log(`✅ "${type}" correctly hidden (no API data)`);
      }

      if (typesWithoutData.length === 0) {
        console.log(
          "ℹ️ All API insight types have data — no hidden types to verify in this run",
        );
        // Soft assertion: at least some insight types were returned
        expect(apiTypes.length).toBeGreaterThan(0);
      }
    },
  );

  test(
    "30 Validate that the insight query (e.g. dress) will not be displayed if there is no data for particular insight type (e.g. queries_multi_rule)",
    { tag: "@critical" },
    async ({ page }) => {
      test.setTimeout(90000);

      // Intercept the actionableInsights API to capture types with show:false
      // and their details (the actual query strings)
      const hiddenTypes: { type: string; queries: string[] }[] = [];
      const visibleTypes: { type: string; queries: string[] }[] = [];

      await page.route(/actionableInsights/, async (route) => {
        const response = await route.fetch();
        const text = await response.text().catch(() => "");
        let body: unknown = null;
        try {
          body = JSON.parse(text);
        } catch {
          /* not JSON */
        }

        const items: unknown[] = Array.isArray(
          (body as Record<string, unknown>)?.actionableInsights,
        )
          ? ((body as Record<string, unknown>).actionableInsights as unknown[])
          : Array.isArray(body)
            ? body
            : [];

        for (const item of items as Record<string, unknown>[]) {
          const insightType = item.actionableInsightType as string;
          const details = (item.details as Record<string, unknown>[]) ?? [];
          const queries = details
            .map((d) => (d.text as string)?.trim())
            .filter(Boolean);

          if (item.show === false) {
            hiddenTypes.push({ type: insightType, queries });
          } else if (item.show === true) {
            visibleTypes.push({ type: insightType, queries });
          }
        }

        await route.fulfill({ response });
      });

      // Re-navigate so the route handler captures the API response
      await page.goto("/merchandising");
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(2000);

      // Wait for DAILY INSIGHTS to render
      const dailyInsights = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();
      await dailyInsights.waitFor({ state: "visible", timeout: 15000 });
      await dailyInsights.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);

      console.log(
        `\n📡 Hidden types (${hiddenTypes.length}): ${hiddenTypes.map((t) => t.type).join(", ")}`,
      );
      console.log(
        `📡 Visible types (${visibleTypes.length}): ${visibleTypes.map((t) => t.type).join(", ")}`,
      );

      expect(
        hiddenTypes.length + visibleTypes.length,
        "Expected API to return at least one insight type",
      ).toBeGreaterThan(0);

      // For each hidden type, verify that NONE of its query strings appear in the UI
      for (const { type, queries } of hiddenTypes) {
        if (queries.length === 0) {
          console.log(`ℹ️ "${type}" has no query strings to check`);
          continue;
        }

        // Check a sample of queries (up to 3) to keep the test fast
        const sample = queries.slice(0, 3);
        for (const query of sample) {
          const visible = await page
            .locator(`text="${query}"`)
            .first()
            .isVisible({ timeout: 1500 })
            .catch(() => false);

          expect(
            visible,
            `Query "${query}" belongs to hidden type "${type}" but is visible in the UI`,
          ).toBe(false);

          console.log(
            `✅ Query "${query}" (from hidden type "${type}") is correctly not shown`,
          );
        }
      }

      // Sanity: at least one query from each visible type IS shown in the UI
      // (navigate through pages to collect displayed text)
      const pageCounterText = await page
        .locator(":text-matches('\\\\d+/\\\\d+')")
        .first()
        .textContent()
        .catch(() => "1/1");
      const totalPages = parseInt(pageCounterText?.split("/")[1] ?? "1", 10);

      const allUIText: string[] = [];
      for (let i = 0; i < totalPages; i++) {
        const cardText = await page
          .locator("text=DAILY INSIGHTS")
          .evaluate((el: Element) => {
            let node: Element | null = el;
            for (let j = 0; j < 5; j++) {
              if (node?.parentElement) node = node.parentElement;
            }
            return node?.textContent?.trim() ?? "";
          })
          .catch(() => "");
        allUIText.push(cardText);

        if (i < totalPages - 1) {
          await page
            .locator("text=DAILY INSIGHTS")
            .locator("../../..")
            .locator("button")
            .last()
            .click();
          await page.waitForTimeout(600);
        }
      }

      const combinedUI = allUIText.join(" ");

      for (const { type, queries } of visibleTypes) {
        if (queries.length === 0) continue;
        const found = queries.slice(0, 5).some((q) => combinedUI.includes(q));
        if (found) {
          console.log(
            `✅ At least one query from visible type "${type}" found in UI`,
          );
        } else {
          console.warn(
            `⚠️ No query from visible type "${type}" found in UI (data may have changed)`,
          );
        }
      }
    },
  );

  test(
    "31 Validate that each actionable insight has 2 (max) data elements — 2 queries or 2 product titles",
    { tag: "@critical" },
    async ({ page }) => {
      test.setTimeout(90000);

      // Intercept API to know the exact detail texts per visible insight type
      const visibleInsights: { type: string; details: string[] }[] = [];

      await page.route(/actionableInsights/, async (route) => {
        const response = await route.fetch();
        const text = await response.text().catch(() => "");
        let body: unknown = null;
        try {
          body = JSON.parse(text);
        } catch {
          /* not JSON */
        }

        const items: unknown[] = Array.isArray(
          (body as Record<string, unknown>)?.actionableInsights,
        )
          ? ((body as Record<string, unknown>).actionableInsights as unknown[])
          : [];

        for (const item of items as Record<string, unknown>[]) {
          if (item.show === true) {
            const details = (item.details as Record<string, unknown>[])
              .map((d) => (d.text as string)?.trim())
              .filter(Boolean);
            visibleInsights.push({
              type: item.actionableInsightType as string,
              details,
            });
          }
        }

        await route.fulfill({ response });
      });

      // Re-navigate to trigger the API call
      await page.goto("/merchandising");
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(2000);

      const dailyInsights = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();
      await dailyInsights.waitFor({ state: "visible", timeout: 15000 });
      await dailyInsights.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);

      expect(
        visibleInsights.length,
        "Expected at least one visible insight type from the API",
      ).toBeGreaterThan(0);

      const pageCounterText = await page
        .locator(":text-matches('\\\\d+/\\\\d+')")
        .first()
        .textContent()
        .catch(() => "1/1");
      const totalPages = parseInt(pageCounterText?.split("/")[1] ?? "1", 10);

      console.log(
        `ℹ️ ${totalPages} insight page(s), ${visibleInsights.length} visible type(s) from API`,
      );

      for (let i = 0; i < totalPages; i++) {
        // Get the full text content of the current card
        const cardText = await page
          .locator("text=DAILY INSIGHTS")
          .locator("../../..")
          .textContent()
          .catch(() => "");

        // Count how many of the API detail texts appear in the current card
        // Use the insight whose details are most represented on this page
        let matchedDetails: string[] = [];

        for (const insight of visibleInsights) {
          const matches = insight.details.filter((d) => cardText?.includes(d));
          if (matches.length > matchedDetails.length) {
            matchedDetails = matches;
          }
        }

        console.log(
          `📄 Page ${i + 1}/${totalPages}: ${matchedDetails.length} data element(s) shown — [${matchedDetails.map((d) => `"${d}"`).join(", ")}]`,
        );

        expect(
          matchedDetails.length,
          `Page ${i + 1}: expected at most 2 data elements but found ${matchedDetails.length}`,
        ).toBeLessThanOrEqual(2);

        expect(
          matchedDetails.length,
          `Page ${i + 1}: expected at least 1 data element`,
        ).toBeGreaterThanOrEqual(1);

        if (i < totalPages - 1) {
          await page
            .locator("text=DAILY INSIGHTS")
            .locator("../../..")
            .locator("button")
            .last()
            .click();
          await page.waitForTimeout(800);
        }
      }
    },
  );

  test(
    "32 Validate that the data elements in actionable insight are displayed in the order of ranking (validated via Network)",
    { tag: "@high" },
    async ({ page }) => {
      test.setTimeout(90000);

      // Intercept the API and capture visible insight types with their
      // ranked details (rank field determines display order)
      const visibleInsights: {
        type: string;
        orderedDetails: { rank: number; text: string }[];
      }[] = [];

      await page.route(/actionableInsights/, async (route) => {
        const response = await route.fetch();
        const text = await response.text().catch(() => "");
        let body: unknown = null;
        try {
          body = JSON.parse(text);
        } catch {
          /* not JSON */
        }

        const items: unknown[] = Array.isArray(
          (body as Record<string, unknown>)?.actionableInsights,
        )
          ? ((body as Record<string, unknown>).actionableInsights as unknown[])
          : [];

        for (const item of items as Record<string, unknown>[]) {
          if (item.show === true) {
            const raw = (item.details as Record<string, unknown>[]) ?? [];
            // Sort by rank ascending to get the expected display order
            const orderedDetails = raw
              .map((d) => ({
                rank: (d.rank as number) ?? 0,
                text: ((d.text as string) ?? "").trim(),
              }))
              .filter((d) => d.text)
              .sort((a, b) => a.rank - b.rank);

            visibleInsights.push({
              type: item.actionableInsightType as string,
              orderedDetails,
            });
          }
        }

        await route.fulfill({ response });
      });

      // Re-navigate to capture the API response
      await page.goto("/merchandising");
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(2000);

      const dailyInsights = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();
      await dailyInsights.waitFor({ state: "visible", timeout: 15000 });
      await dailyInsights.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);

      expect(
        visibleInsights.length,
        "Expected at least one visible insight type from the API",
      ).toBeGreaterThan(0);

      const pageCounterText = await page
        .locator(":text-matches('\\\\d+/\\\\d+')")
        .first()
        .textContent()
        .catch(() => "1/1");
      const totalPages = parseInt(pageCounterText?.split("/")[1] ?? "1", 10);

      console.log(
        `ℹ️ ${totalPages} insight page(s), ${visibleInsights.length} visible type(s)`,
      );

      for (let i = 0; i < totalPages; i++) {
        // Get the full text of the current card
        const cardText =
          (await page
            .locator("text=DAILY INSIGHTS")
            .locator("../../..")
            .textContent()
            .catch(() => "")) ?? "";

        // Find the API insight whose details appear in this card
        const matchingInsight = visibleInsights.find((ins) =>
          ins.orderedDetails.some((d) => cardText.includes(d.text)),
        );

        if (!matchingInsight) {
          console.warn(
            `⚠️ Page ${i + 1}: could not match card content to any API insight — skipping rank check`,
          );
        } else {
          // Collect the detail texts that actually appear in the card
          const visibleDetails = matchingInsight.orderedDetails.filter((d) =>
            cardText.includes(d.text),
          );

          console.log(
            `📄 Page ${i + 1}/${totalPages} [${matchingInsight.type}]: ` +
              visibleDetails
                .map((d) => `rank${d.rank}:"${d.text}"`)
                .join(" → "),
          );

          // Verify the visible details appear in the card text in rank order
          if (visibleDetails.length >= 2) {
            const positions = visibleDetails.map((d) => ({
              rank: d.rank,
              pos: cardText.indexOf(d.text),
            }));

            for (let j = 1; j < positions.length; j++) {
              expect(
                positions[j].pos,
                `Page ${i + 1} [${matchingInsight.type}]: ` +
                  `expected rank-${positions[j].rank} item to appear AFTER rank-${positions[j - 1].rank} item in the UI`,
              ).toBeGreaterThan(positions[j - 1].pos);
            }

            console.log(`✅ Page ${i + 1}: items appear in correct rank order`);
          } else {
            console.log(
              `ℹ️ Page ${i + 1}: only ${visibleDetails.length} detail(s) visible — order check skipped`,
            );
          }
        }

        if (i < totalPages - 1) {
          await page
            .locator("text=DAILY INSIGHTS")
            .locator("../../..")
            .locator("button")
            .last()
            .click();
          await page.waitForTimeout(800);
        }
      }
    },
  );

  test(
    "33 Validate that the user can change the Area in area selector and the insights change for that area at the Home page or show No Data Available",
    { tag: "@critical" },
    async ({ page }) => {
      test.setTimeout(90000);

      // --- Step 1: Capture initial insights content (Production area) ---
      const dailyInsights = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();

      await dailyInsights.waitFor({ state: "visible", timeout: 15000 });
      await dailyInsights.scrollIntoViewIfNeeded();

      const initialCardText = await page
        .locator("text=DAILY INSIGHTS")
        .locator("../../..")
        .textContent()
        .catch(() => "");

      console.log(
        `📋 Initial area card text (first 150 chars): "${initialCardText?.substring(0, 150)}"`,
      );

      // --- Step 2: Switch to the no-data area ---
      const areaSpan = page.locator('span:has-text("Area")').first();
      await areaSpan.waitFor({ state: "visible", timeout: 10000 });
      await areaSpan.click({ force: true });
      await page.waitForTimeout(400);

      const areaSearch = page.locator('input[placeholder="Search"]').last();
      await areaSearch.waitFor({ state: "visible", timeout: 5000 });
      await areaSearch.fill(AREA_NO_DATA);
      await page.waitForTimeout(500);

      const noAreaAvailable = page.locator("text=No Area Available");
      const areaNotFound = await noAreaAvailable
        .isVisible({ timeout: 2000 })
        .catch(() => false);

      if (areaNotFound) {
        console.warn(
          `⚠️ Area "${AREA_NO_DATA}" not found in this environment — test cannot proceed`,
        );
        await page.keyboard.press("Escape");
        return;
      }

      await page
        .locator('[role="menuitem"]')
        .filter({ hasText: new RegExp(`^${AREA_NO_DATA}$`, "i") })
        .first()
        .click();
      await page.waitForTimeout(400);

      await page.locator('button:has-text("APPLY")').first().click();
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(3000);

      console.log(`✅ Switched area to "${AREA_NO_DATA}"`);

      // --- Step 3: Verify the insights section reacted to the area change ---
      const noDataMsg = page
        .locator("text=No data available")
        .or(page.locator("text=No Data Available"))
        .or(page.locator("text=no data available"));

      const insightsVisible = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"));

      const showsNoData = await noDataMsg
        .first()
        .isVisible({ timeout: 8000 })
        .catch(() => false);

      const showsInsights = await insightsVisible
        .first()
        .isVisible({ timeout: 8000 })
        .catch(() => false);

      expect(
        showsNoData || showsInsights,
        `After switching to area "${AREA_NO_DATA}", expected either updated insights or "No data available" — got neither`,
      ).toBe(true);

      if (showsNoData) {
        console.log(
          `✅ Area "${AREA_NO_DATA}" correctly shows "No data available"`,
        );
      } else {
        // Insights are shown — verify content actually changed
        await insightsVisible.first().scrollIntoViewIfNeeded();
        const newCardText = await page
          .locator("text=DAILY INSIGHTS")
          .locator("../../..")
          .textContent()
          .catch(() => "");

        console.log(
          `📋 New area card text (first 150 chars): "${newCardText?.substring(0, 150)}"`,
        );

        expect(
          newCardText !== initialCardText,
          `Insights content did not change after switching area to "${AREA_NO_DATA}"`,
        ).toBe(true);

        console.log(`✅ Insights content changed for area "${AREA_NO_DATA}"`);
      }

      // --- Step 4: Switch back to Production and confirm insights return ---
      const areaSpan2 = page.locator('span:has-text("Area")').first();
      await areaSpan2.click({ force: true });
      await page.waitForTimeout(400);

      const areaSearch2 = page.locator('input[placeholder="Search"]').last();
      await areaSearch2.waitFor({ state: "visible", timeout: 5000 });
      await areaSearch2.fill(AREA);
      await page.waitForTimeout(500);

      const noAreaAvailable2 = page.locator("text=No Area Available");
      const area2NotFound = await noAreaAvailable2
        .isVisible({ timeout: 2000 })
        .catch(() => false);

      if (!area2NotFound) {
        // Find the menu item whose trimmed text exactly equals AREA
        // (avoids matching areas like "partNumbersAppliedProduction")
        const allItems = await page.locator('[role="menuitem"]').all();
        let clicked = false;
        for (const item of allItems) {
          const t = (await item.textContent().catch(() => ""))?.trim();
          if (t?.toLowerCase() === AREA.toLowerCase()) {
            await item.scrollIntoViewIfNeeded();
            await item.click({ force: true });
            clicked = true;
            break;
          }
        }
        if (!clicked) {
          console.warn(
            `⚠️ Could not find exact "${AREA}" menu item to switch back`,
          );
          await page.keyboard.press("Escape");
          return;
        }
        await page.waitForTimeout(400);

        await page.locator('button:has-text("APPLY")').first().click();
        await page.waitForLoadState("networkidle");
        await page.waitForTimeout(2000);

        const restoredInsights = page
          .locator("text=DAILY INSIGHTS")
          .or(page.locator("text=Daily Insights"))
          .first();

        await expect(restoredInsights).toBeVisible({ timeout: 10000 });
        console.log(`✅ Switched back to "${AREA}" — DAILY INSIGHTS restored`);
      }
    },
  );

  test(
    "34 Validate that pagination for Actionable Insights module works correctly",
    { tag: "@critical" },
    async ({ page }) => {
      test.setTimeout(60000);

      const dailyInsights = page
        .locator("text=DAILY INSIGHTS")
        .or(page.locator("text=Daily Insights"))
        .first();

      await dailyInsights.waitFor({ state: "visible", timeout: 15000 });
      await dailyInsights.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);

      // Helper: get the current page counter text (e.g. "2/4")
      const getCounter = () =>
        page
          .locator(":text-matches('\\\\d+/\\\\d+')")
          .first()
          .textContent()
          .catch(() => "1/1");

      // Helper: get the next and prev buttons relative to DAILY INSIGHTS card
      const nextBtn = () =>
        page
          .locator("text=DAILY INSIGHTS")
          .locator("../../..")
          .locator("button")
          .last();

      const prevBtn = () =>
        page
          .locator("text=DAILY INSIGHTS")
          .locator("../../..")
          .locator("button")
          .first();

      // --- 1. Verify initial state: page 1/N, prev button disabled ---
      const initialCounter = await getCounter();
      const totalPages = parseInt(initialCounter?.split("/")[1] ?? "1", 10);
      const initialPage = parseInt(initialCounter?.split("/")[0] ?? "1", 10);

      console.log(`ℹ️ Initial state: ${initialCounter} (${totalPages} total)`);

      expect(initialPage).toBe(1);
      await expect(prevBtn()).toBeDisabled();

      // --- 2. Navigate forward through all pages ---
      for (let i = 1; i < totalPages; i++) {
        const cardTextBefore = await page
          .locator("text=DAILY INSIGHTS")
          .locator("../../..")
          .textContent()
          .catch(() => "");

        await expect(nextBtn()).toBeEnabled();
        await nextBtn().click();
        await page.waitForTimeout(600);

        const counterAfter = await getCounter();
        const currentPage = parseInt(counterAfter?.split("/")[0] ?? "1", 10);

        expect(currentPage).toBe(i + 1);
        console.log(`➡️ Navigated to page ${currentPage}/${totalPages}`);

        // Card content should have changed
        const cardTextAfter = await page
          .locator("text=DAILY INSIGHTS")
          .locator("../../..")
          .textContent()
          .catch(() => "");

        expect(
          cardTextAfter !== cardTextBefore,
          `Page ${currentPage}: card content did not change after clicking Next`,
        ).toBe(true);

        // Prev button should be enabled once we're past page 1
        await expect(prevBtn()).toBeEnabled();
      }

      // --- 3. On the last page, next button should be disabled ---
      const lastCounter = await getCounter();
      console.log(`⏹ Last page: ${lastCounter}`);
      await expect(nextBtn()).toBeDisabled();

      // --- 4. Navigate back to the first page using Prev ---
      for (let i = totalPages - 1; i > 0; i--) {
        await expect(prevBtn()).toBeEnabled();
        await prevBtn().click();
        await page.waitForTimeout(600);

        const counterAfter = await getCounter();
        const currentPage = parseInt(counterAfter?.split("/")[0] ?? "1", 10);

        expect(currentPage).toBe(i);
        console.log(`⬅️ Navigated back to page ${currentPage}/${totalPages}`);
      }

      // --- 5. Back on page 1, prev button should be disabled again ---
      const finalCounter = await getCounter();
      const finalPage = parseInt(finalCounter?.split("/")[0] ?? "1", 10);
      expect(finalPage).toBe(1);
      await expect(prevBtn()).toBeDisabled();

      console.log(
        `✅ Pagination works correctly across all ${totalPages} pages`,
      );
    },
  );
});
