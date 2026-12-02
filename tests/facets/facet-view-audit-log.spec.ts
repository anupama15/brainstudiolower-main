import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Opens the Facets list page for the test collection/area.
 *  Both envs use collection "productsClothing" and area "marcinautomation".
 *  The area is always "marcinautomation" (same convention as the rules tests).
 *  The Facets page lives under /merchandising/navigations/{collection}/{area}. */
async function goToFacets(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/navigations/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});

  // Check if the correct area is already selected; if not, select marcinautomation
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
    await page.waitForLoadState("networkidle").catch(() => {});

    await page
      .locator('button:has-text("APPLY"):not([disabled])')
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
  }
  await page.waitForTimeout(1500);
}

/** Returns the property names already used by existing facets (text before " ("). */
async function getUsedPropertyNames(page: Page): Promise<string[]> {
  const rows = page.locator('[role="grid"] [role="rowgroup"] [role="row"]');
  const count = await rows.count();
  const used: string[] = [];
  for (let i = 0; i < count; i++) {
    const cells = rows.nth(i).locator('[role="gridcell"]');
    if ((await cells.count()) < 3) continue;
    const cell = (await cells.nth(3).innerText()).trim();
    const prop = cell.split(" (")[0].trim();
    if (prop) used.push(prop);
  }
  return used;
}

/** Creates one facet with a distinct (unused) property name. */
async function createFacet(page: Page) {
  const usedProps = await getUsedPropertyNames(page);

  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);

  const propInput = page.locator('input[type="text"]').first();
  await propInput.click();
  await page.waitForTimeout(1000);

  const options = page.getByRole("option");
  await expect(options.first()).toBeVisible({ timeout: 10000 });
  const optionCount = await options.count();
  let chosenProp = "";
  for (let i = 0; i < optionCount; i++) {
    const prop = (await options.nth(i).innerText()).split(" (")[0].trim();
    if (prop && !usedProps.includes(prop)) {
      await options.nth(i).click();
      chosenProp = prop;
      break;
    }
  }
  expect(chosenProp, "an unused property name should be available").not.toBe(
    "",
  );

  await page.locator('input[name="name"]').fill(`cc-facet-${Date.now()}`);
  await page.getByRole("button", { name: "CREATE" }).click();
  await expect(page).not.toHaveURL(/_create/, { timeout: 30000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Guarantees at least one facet exists, creating one if the list is empty. */
async function ensureFacetExists(page: Page) {
  const isEmpty = await page
    .getByText("No data available")
    .first()
    .isVisible()
    .catch(() => false);
  if (isEmpty) {
    console.log("ℹ️ No facets found — creating one");
    await createFacet(page);
    await goToFacets(page);
  }
}

/** Edits + saves the first facet so it has at least one audit-log entry.
 *  Returns the facet's new Display Name. */
async function updateFirstFacet(page: Page): Promise<string> {
  const firstRow = page
    .locator('[role="grid"] [role="rowgroup"] [role="row"]')
    .first();
  await firstRow.hover();
  await firstRow.getByRole("button").last().click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await expect(page).toHaveURL(/[?&]id=\d+/, { timeout: 20000 });
  await expect(page.getByText("Edit Facet", { exact: true })).toBeVisible({
    timeout: 10000,
  });

  const nameInput = page.locator('input[name="name"]');
  // Replace the value (bounded length) so SAVE is enabled and an event is logged
  const newName = `cc-audit-${Math.floor(Math.random() * 100000)}`;
  await nameInput.fill(newName);
  await page.getByRole("button", { name: "SAVE" }).click();
  await expect(page.getByText('Task "Update facet" completed!')).toBeVisible({
    timeout: 20000,
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
  return newName;
}

/** Opens the first facet's "..." menu and clicks "View Audit Log".
 *  Returns the facet's Display Name (the part inside parentheses). */
async function openAuditLogForFirstFacet(page: Page): Promise<string> {
  const firstRow = page
    .locator('[role="grid"] [role="rowgroup"] [role="row"]')
    .first();
  const cellText = (
    await firstRow.locator('[role="gridcell"]').nth(3).innerText()
  ).trim();
  const displayName = cellText.match(/\(([^)]+)\)/)?.[1] ?? cellText;

  await firstRow.hover();
  await page.waitForTimeout(300);
  await firstRow.getByRole("button").last().click();
  await page.getByRole("menuitem", { name: /view audit log/i }).click();
  await page.waitForLoadState("networkidle").catch(() => {});
  return displayName;
}

/** The audit-log table (uniquely identified by its "Timestamp" column). */
function auditTable(page: Page): Locator {
  return page
    .locator("table")
    .filter({ has: page.getByRole("columnheader", { name: "Timestamp" }) })
    .first();
}

/** The audit-log panel container (innermost div holding VIEW MORE LOGS + table). */
function auditPanel(page: Page): Locator {
  return page
    .locator("div")
    .filter({ has: page.getByRole("button", { name: /view more logs/i }) })
    .filter({ has: page.getByRole("columnheader", { name: "Timestamp" }) })
    .last();
}

test.describe("Facet View Audit Log", () => {
  test.setTimeout(150000);

  test.beforeEach(async ({ page }) => {
    await goToFacets(page);
    await ensureFacetExists(page);
  });

  test('15[CC] Validate that the user can open Audit log via clicking on "..." -> View Audit Log', async ({
    page,
  }) => {
    // Open the audit log via the row "..." menu
    await openAuditLogForFirstFacet(page);

    // The Audit Log panel is open: its table and VIEW MORE LOGS button are shown
    await expect(
      page.getByRole("columnheader", { name: "Timestamp" }),
    ).toBeVisible({ timeout: 15000 });
    await expect(
      page.getByRole("button", { name: /view more logs/i }),
    ).toBeVisible({ timeout: 10000 });
  });

  test("16[CC] Validate that the user is able to see View Audit Log pop-up window with all components", async ({
    page,
  }) => {
    // Guarantee the facet has at least one audit entry, then open its audit log
    await updateFirstFacet(page);
    const displayName = await openAuditLogForFirstFacet(page);

    const panel = auditPanel(page);
    const table = auditTable(page);

    // [Facet Name] text
    await expect(page.getByText(displayName).first()).toBeVisible({
      timeout: 15000,
    });

    // VIEW MORE LOGS button
    await expect(
      panel.getByRole("button", { name: /view more logs/i }),
    ).toBeVisible({ timeout: 10000 });

    // Search line (input inside the panel)
    await expect(panel.locator("input").first()).toBeVisible({
      timeout: 10000,
    });

    // Table with all required columns
    for (const column of [
      "Timestamp",
      "ID",
      "Name",
      "Type",
      "Action",
      "Email",
      "Comment",
    ]) {
      await expect(
        page.getByRole("columnheader", {
          name: new RegExp(`^${column}$`, "i"),
        }),
      ).toBeVisible({ timeout: 10000 });
    }

    // Records with last actions — at least one data row (with a timestamp year)
    await expect(table.locator("tbody tr").first()).toContainText(/\d{4}/, {
      timeout: 15000,
    });

    // Pagination (scoped to the panel)
    await expect(panel.getByText("Rows", { exact: true }).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(
      panel.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      panel.getByText(/^Page$/, { exact: true }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(panel.getByText(/^of\s+\d+$/).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("17[CC] Validate that the user is able to click on VIEW MORE LOGS btn to see all logs for BS", async ({
    page,
  }) => {
    await openAuditLogForFirstFacet(page);

    // Click VIEW MORE LOGS — navigates to the business-wide Audit Log page
    await page.getByRole("button", { name: /view more logs/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});

    // The full Audit Log page opened
    await expect(page).toHaveURL(/\/merchandising\/auditLog\//, {
      timeout: 15000,
    });
    await expect(
      page.getByRole("heading", { name: /^audit log$/i }),
    ).toBeVisible({ timeout: 10000 });

    // The full log still exposes the same columns and shows records
    await expect(
      page.getByRole("columnheader", { name: "Timestamp" }),
    ).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/\d+\s+Audit Events/i).first()).toBeVisible({
      timeout: 10000,
    });
  });
});
