import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

async function ensureCollectionAndArea(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/rules/${collection}/${area}`);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForLoadState("networkidle");

  const pageContent = await page.content();
  if (!pageContent.includes(area)) {
    const areaDropdown = page
      .locator(
        '[data-testid="area-select"], [aria-label*="area" i], [aria-label*="Area" i]',
      )
      .first();
    await areaDropdown.click();
    await page.waitForTimeout(500);

    const searchInput = page.locator('input[placeholder="Search"]').last();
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

const CC_TEST_RULE = "cc-audit-log-rule";

async function ensureAtLeastOneRule(page: Page) {
  await page.waitForSelector("text=Rules", { timeout: 10000 });
  await page.waitForLoadState("networkidle");

  const rowCount = await page.getByRole("row").count();

  if (rowCount <= 1) {
    console.log("⚠️ No rules found — creating a temporary rule...");
    await page.click("text=CREATE", { timeout: 10000 });
    await page.waitForSelector(
      'input[placeholder*="Name"], input[name*="name"]',
      { timeout: 10000 },
    );
    await page
      .locator('input[placeholder*="Name"], input[name*="name"]')
      .first()
      .fill(CC_TEST_RULE);
    await page.click('button:has-text("REVIEW")', { timeout: 10000 });
    await page.click('button:has-text("SAVE")', { timeout: 10000 });
    await page.waitForURL(/merchandising\/rules/, { timeout: 10000 });
    await page
      .getByRole("row", { name: new RegExp(CC_TEST_RULE, "i") })
      .waitFor({ timeout: 10000 });
    console.log(`✅ Temporary rule "${CC_TEST_RULE}" created.`);
  }
}

async function deleteRuleByName(page: Page, name: string) {
  const row = page.getByRole("row", { name: new RegExp(name, "i") }).first();
  if ((await row.count()) > 0) {
    await row.hover();
    await row.locator("button").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page.getByRole("button", { name: /delete/i }).click();
    console.log(`🗑️ Rule "${name}" deleted.`);
    await page.waitForLoadState("networkidle");
  }
}

test.describe("Rule Audit Log", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test('15 [CC] Validate that the user can open Audit log via clicking on "..." -> View Audit Log', async ({
    page,
  }) => {
    // Step 1: Ensure at least one rule exists
    await ensureAtLeastOneRule(page);

    // Step 2: Hover the first rule row to reveal the "..." button
    const firstRow = page.getByRole("row").nth(1);
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    await firstRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = firstRow.locator("button").last();
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // Step 3: Click "View Audit Log" in the context menu
    await page
      .getByRole("menuitem", { name: /view audit log/i })
      .waitFor({ state: "visible", timeout: 5000 });
    await page.getByRole("menuitem", { name: /view audit log/i }).click();
    await page.waitForLoadState("networkidle");

    // Step 4: Assert the Audit Log panel / page opened
    await expect(page.getByText(/audit log/i).first()).toBeVisible({
      timeout: 10000,
    });

    // Step 5: Cleanup
    await deleteRuleByName(page, CC_TEST_RULE);
  });

  test("16 [CC] Validate that the user is able to see View Audit Log pop-up window with all components", async ({
    page,
  }) => {
    // Step 1: Ensure at least one rule exists
    await ensureAtLeastOneRule(page);

    // Step 2: Capture the rule name before opening the menu
    const firstRow = page.getByRole("row").nth(1);
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    const rowText = ((await firstRow.textContent()) ?? "").trim();

    // Step 3: Hover the first row, open "..." menu and click "View Audit Log"
    await firstRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = firstRow.locator("button").last();
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    await page
      .getByRole("menuitem", { name: /view audit log/i })
      .waitFor({ state: "visible", timeout: 5000 });
    await page.getByRole("menuitem", { name: /view audit log/i }).click();
    await page.waitForLoadState("networkidle");

    // Step 4: Assert all components of the Audit Log panel are visible

    // [Rule Name] text
    await expect(page.getByText(/audit log/i).first()).toBeVisible({
      timeout: 10000,
    });

    // VIEW MORE LOGS button
    await expect(
      page.getByRole("button", { name: /view more logs/i }),
    ).toBeVisible({ timeout: 10000 });

    // Search input
    await expect(
      page
        .locator(
          'input[placeholder*="search" i], input[type="search"], input[aria-label*="search" i]',
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });

    // Table with all required columns
    const columnHeaders = [
      "Timestamp",
      "ID",
      "Name",
      "Type",
      "Action",
      "Email",
      "Comment",
    ];
    for (const column of columnHeaders) {
      await expect(
        page.getByRole("columnheader", { name: new RegExp(column, "i") }),
      ).toBeVisible({ timeout: 10000 });
    }

    // Records — at least one data row exists in the table
    const dataRows = page.getByRole("row").nth(1);
    await expect(dataRows).toBeVisible({ timeout: 10000 });

    // Pagination bar — scroll every overflow container to the bottom to reveal it
    await page.evaluate(() => {
      document.querySelectorAll("*").forEach((el) => {
        const htmlEl = el as HTMLElement;
        if (htmlEl.scrollHeight > htmlEl.clientHeight + 10) {
          htmlEl.scrollTo(0, htmlEl.scrollHeight);
        }
      });
    });
    await page.waitForTimeout(500);

    // "Rows" label next to the rows-per-page dropdown (values: 24, 36, 120)
    await expect(page.getByText("Rows", { exact: true }).first()).toBeVisible({
      timeout: 10000,
    });

    // "X - Y of Z" range text e.g. "1 - 23 of 23"
    await expect(
      page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first(),
    ).toBeVisible({ timeout: 10000 });

    // "Page" label next to the current-page dropdown
    await expect(page.getByText(/^Page$/, { exact: true }).first()).toBeVisible(
      { timeout: 10000 },
    );

    // "of N" total-pages text e.g. "of 1"
    await expect(page.getByText(/^of\s+\d+$/).first()).toBeVisible({
      timeout: 10000,
    });

    // Navigation arrows: << (first), < (prev), > (next), >> (last)
    // Find the pagination bar — the nearest div that has BOTH the "Rows" label AND buttons
    const paginationBar = page
      .locator("div")
      .filter({ has: page.getByText("Rows", { exact: true }) })
      .filter({ has: page.getByRole("button") })
      .first();

    // The bar contains: [rows-dropdown] [page-dropdown] [<<] [<] [>] [>>]
    // The last 4 buttons are the navigation arrows
    const allBtns = paginationBar.getByRole("button");
    const btnCount = await allBtns.count();
    expect(btnCount).toBeGreaterThanOrEqual(4);

    const firstPageBtn = allBtns.nth(btnCount - 4); // <<
    const prevPageBtn = allBtns.nth(btnCount - 3); // <
    const nextPageBtn = allBtns.nth(btnCount - 2); // >
    const lastPageBtn = allBtns.nth(btnCount - 1); // >>

    await expect(firstPageBtn).toBeVisible({ timeout: 10000 });
    await expect(prevPageBtn).toBeVisible({ timeout: 10000 });
    await expect(nextPageBtn).toBeVisible({ timeout: 10000 });
    await expect(lastPageBtn).toBeVisible({ timeout: 10000 });

    // When only one page: all four arrows disabled.
    // When multiple pages: next/last arrows enabled.
    const rangeText = await paginationBar
      .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
      .first()
      .textContent();
    const rangeMatch = rangeText?.match(/(\d+)\s*-\s*(\d+)\s+of\s+(\d+)/);
    if (rangeMatch) {
      const [, from, to, total] = rangeMatch.map(Number);
      const isSinglePage = from === 1 && to === total;
      if (isSinglePage) {
        await expect(firstPageBtn).toBeDisabled({ timeout: 5000 });
        await expect(prevPageBtn).toBeDisabled({ timeout: 5000 });
        await expect(nextPageBtn).toBeDisabled({ timeout: 5000 });
        await expect(lastPageBtn).toBeDisabled({ timeout: 5000 });
      } else {
        await expect(nextPageBtn).toBeEnabled({ timeout: 5000 });
        await expect(lastPageBtn).toBeEnabled({ timeout: 5000 });
      }
    }

    // Step 5: Cleanup
    await deleteRuleByName(page, CC_TEST_RULE);
  });
});
