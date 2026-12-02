import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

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

/** Searches for the given area, opens its "..." menu, and clicks View Audit Log.
 *  Waits for the panel to appear. */
async function openAuditLogPanel(page: Page, area: string) {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(area);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);

  const areaRow = page
    .locator("table tbody tr")
    .filter({ hasText: area })
    .first();
  await expect(areaRow).toBeVisible({ timeout: 10000 });

  const moreBtn = areaRow.locator(
    ".MuiTableCell-alignRight .MuiBox-root .MuiButtonBase-root",
  );
  await expect(moreBtn).toBeVisible({ timeout: 5000 });
  await moreBtn.click();
  await page.waitForTimeout(400);

  const menu = page.getByRole("menu").first();
  await expect(menu).toBeVisible({ timeout: 5000 });

  const auditLogItem = menu.getByRole("menuitem", { name: /view audit log/i });
  await expect(auditLogItem).toBeVisible({ timeout: 5000 });
  await auditLogItem.click();
  await page.waitForTimeout(800);

  // Wait for the audit log panel to be ready
  await expect(
    page.getByRole("button", { name: /view more logs/i }),
  ).toBeVisible({ timeout: 10000 });
}

/** The audit-log panel container (div holding VIEW MORE LOGS + Timestamp header). */
function auditPanel(page: Page): Locator {
  return page
    .locator("div")
    .filter({ has: page.getByRole("button", { name: /view more logs/i }) })
    .filter({ has: page.getByRole("columnheader", { name: "Timestamp" }) })
    .last();
}

/** The audit-log table (uniquely identified by its "Timestamp" column). */
function auditTable(page: Page): Locator {
  return page
    .locator("table")
    .filter({ has: page.getByRole("columnheader", { name: "Timestamp" }) })
    .first();
}

test.describe("Area Management — View Audit Log", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToAreaManagement(page);
  });

  test("60 Validate that clicking on '...' -> View Audit Log btn opens Audit log window", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    await openAuditLogPanel(page, area);

    await expect(
      page.getByRole("button", { name: /view more logs/i }),
    ).toBeVisible({ timeout: 5000 });
    await expect(page.getByText(/audit events/i).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("61 Validate that the user is able to see View Audit Log pop-up window with all required elements", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    await openAuditLogPanel(page, area);

    const panel = auditPanel(page);

    // 1. [Area Name] text visible in the panel header
    await expect(panel.getByText(area).first()).toBeVisible({ timeout: 5000 });

    // 2. VIEW MORE LOGS button
    await expect(
      page.getByRole("button", { name: /view more logs/i }),
    ).toBeVisible({ timeout: 5000 });

    // 3. Search input + "N Audit Events" counter
    await expect(
      page
        .locator(
          'input[placeholder*="search" i], input[type="search"], input[aria-label*="search" i]',
        )
        .first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(page.getByText(/\d+\s*audit events/i).first()).toBeVisible({
      timeout: 5000,
    });

    // 4. Table column headers
    const columnHeaders = [
      "Timestamp",
      "ID",
      "Name",
      "Type",
      "Action",
      "Email",
      "Comment",
    ];
    for (const header of columnHeaders) {
      await expect(
        page.getByRole("columnheader", { name: new RegExp(header, "i") }),
      ).toBeVisible({ timeout: 5000 });
    }

    // 5. Records — at least one data row exists
    await expect(page.getByRole("row").nth(1)).toBeVisible({ timeout: 5000 });

    // 6. Pagination — scroll overflow containers to reveal footer
    await page.evaluate(() => {
      document.querySelectorAll("*").forEach((el) => {
        const htmlEl = el as HTMLElement;
        if (htmlEl.scrollHeight > htmlEl.clientHeight + 10) {
          htmlEl.scrollTo(0, htmlEl.scrollHeight);
        }
      });
    });
    await page.waitForTimeout(500);

    await expect(page.getByText("Rows", { exact: true }).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(
      page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("62 Validate that the user can edit Area, close Area, open Audit log via '...' -> View Audit Log and data about changes appears in Audit Log table", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    const METADATA_KEY = "1";

    // --- Step 1: Open the area's edit page by clicking its name in the table ---
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(area);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    const areaRow = page
      .locator("table tbody tr")
      .filter({ hasText: area })
      .first();
    await expect(areaRow).toBeVisible({ timeout: 10000 });

    const nameCell = areaRow.locator("td").nth(1);
    await nameCell.click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // --- Step 2: Scroll to reveal the METADATA section ---
    // Scroll both body and any inner scrollable containers
    await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
      document
        .querySelectorAll("main, [class*='content'], [class*='scroll']")
        .forEach((el) => {
          (el as HTMLElement).scrollTo(0, (el as HTMLElement).scrollHeight);
        });
    });
    await page.waitForTimeout(500);

    // --- Step 3: Add a metadata entry ---
    const addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeVisible({ timeout: 10000 });
    await addNewBtn.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);

    // MUI TextField uses <label> elements (not placeholder attributes)
    const keyInput = page
      .getByLabel(/^key$/i)
      .or(page.getByPlaceholder(/key/i))
      .first();
    const valueInput = page
      .getByLabel(/^value$/i)
      .or(page.getByPlaceholder(/value/i))
      .first();

    await expect(keyInput).toBeVisible({ timeout: 5000 });
    await keyInput.fill(METADATA_KEY);
    await valueInput.fill("1");

    await addNewBtn.click();
    await page.waitForTimeout(500);

    // --- Step 4: Save the changes ---
    const saveBtn = page
      .getByRole("button", { name: /^save$/i })
      .or(page.getByRole("button", { name: /^update$/i }))
      .first();
    await expect(saveBtn).toBeVisible({ timeout: 5000 });
    await saveBtn.click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // --- Step 5: Navigate back to Area Management and open Audit Log ---
    await goToAreaManagement(page);
    await openAuditLogPanel(page, area);

    // --- Step 6: Verify audit log table has an entry from today ---
    await expect(page.getByRole("row").nth(1)).toBeVisible({ timeout: 10000 });

    const now = new Date();
    const month = now.toLocaleDateString("en-US", { month: "short" });
    const day = now.getDate(); // e.g. 6
    const year = now.getFullYear();
    // Match both "Jul 6, 2026" and "Jul 06, 2026"
    const todayPattern = new RegExp(`${month}\\s+0?${day},\\s+${year}`, "i");
    await expect(auditTable(page).locator("tbody tr").first()).toContainText(
      todayPattern,
      { timeout: 5000 },
    );

    // Most recent row must have non-empty Timestamp and Action cells
    const cells = auditTable(page).locator("tbody tr").first().locator("td");
    await expect(cells.nth(0)).not.toBeEmpty();
    await expect(cells.nth(4)).not.toBeEmpty();

    // --- Step 7: Revert — navigate back to edit area and delete the metadata entry ---
    await goToAreaManagement(page);

    const searchBox2 = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox2.fill(area);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    const areaRow2 = page
      .locator("table tbody tr")
      .filter({ hasText: area })
      .first();
    await expect(areaRow2).toBeVisible({ timeout: 10000 });

    const nameCell2 = areaRow2.locator("td").nth(1);
    await nameCell2.click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Scroll to metadata section and delete our test entry
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);

    const metadataRow = page
      .getByRole("row")
      .filter({ hasText: METADATA_KEY })
      .first();
    await expect(metadataRow).toBeVisible({ timeout: 10000 });

    // Click the delete/remove button in the Action column
    const deleteBtn = metadataRow
      .locator(
        'button[aria-label*="delete" i], button[aria-label*="remove" i], button[title*="delete" i], button[title*="remove" i]',
      )
      .or(metadataRow.getByRole("button").last());
    await deleteBtn.click();
    await page.waitForTimeout(500);

    // Save reverted state
    const saveBtn2 = page
      .getByRole("button", { name: /^save$/i })
      .or(page.getByRole("button", { name: /^update$/i }))
      .first();
    await saveBtn2.click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);
  });

  test('65 Validate that the user is able to click on "X" btn to close Audit Log pop-up window', async ({
    page,
  }) => {
    const { area } = getTestTarget();
    await openAuditLogPanel(page, area);

    // Confirm the panel is open
    await expect(
      page.getByRole("columnheader", { name: "Timestamp" }),
    ).toBeVisible({ timeout: 10000 });

    // The × close element is rendered as role="img" (SVG icon), not a <button>.
    // It is the first img-role element in the audit panel header.
    const panel = auditPanel(page);
    await panel.getByRole("img").first().click({ force: true });
    await page.waitForTimeout(500);

    // The audit log panel should no longer be visible
    await expect(
      page.getByRole("columnheader", { name: "Timestamp" }),
    ).toBeHidden({ timeout: 10000 });
  });
});
