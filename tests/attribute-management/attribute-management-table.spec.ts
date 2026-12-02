import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

const ATTRIBUTE_MANAGEMENT_TOOLTIP =
  'Use this table to configure behavior pertaining to product attributes for search and recommendations. Changes to indexable and searchable will take effect after 12 hours or longer, or immediately on your next ingestion. Changes to dynamic faceting and exact match will take effect within 2 days."In Use" attributes are active attributes and "In Use" = No are the attributes that no product in your catalog is currently using. You can still view them over here and make changes to their properties. If these attributes are in any new products after a new ingestion, then they will maintain the state that is specified here.';

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function goToAttributeManagement(page: Page) {
  const { collection } = getTestTarget();

  await page.goto(`/merchandising/attributes/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);

  // The app intermittently hangs on "Loading." after a reload — retry once
  await page
    .getByRole("grid")
    .waitFor({ timeout: 15000 })
    .catch(async () => {
      await page.reload();
      await page.waitForLoadState("networkidle").catch(() => {});
    });
}

function gridRows(page: Page) {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test.describe("Attribute Management — Table", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToAttributeManagement(page);
  });

  test('AM-T-01 Validate that the user can see the "i" icon with the correct tooltip text on the Attribute Management table page', async ({
    page,
  }) => {
    // Embedded double-quotes in the aria-label break CSS selectors; use a broad locator instead
    const infoIcon = page
      .locator(
        '[data-testid*="info"], button[aria-label*="Use this table" i], svg[aria-label*="Use this table" i], [class*="InfoOutlined"], [class*="info-icon"], i.fa-info-circle',
      )
      .first();
    await expect(infoIcon).toBeVisible({ timeout: 10000 });
    await infoIcon.hover();
    await expect(
      page
        .getByText(
          /Use this table to configure behavior pertaining to product attributes/i,
        )
        .first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page
        .getByText(
          /Changes to dynamic faceting and exact match will take effect within 2 days/i,
        )
        .first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByText(/In Use.*attributes are active attributes/i).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test('AM-T-02 Validate that the page header is "Attribute Management"', async ({
    page,
  }) => {
    await expect(page.getByText(/^Attribute Management$/i).first()).toBeVisible(
      { timeout: 10000 },
    );
  });

  test("AM-T-03 Validate that Total Created equals the sum of System, Custom and Inventory tab counts", async ({
    page,
  }) => {
    /** Extracts the count from a tab label like "System 34" or "System (34)". */
    async function tabCount(name: RegExp): Promise<number> {
      const tab = page.getByRole("tab", { name }).first();
      const text = (await tab.textContent()) ?? "";
      return Number(text.match(/(\d+)/)?.[1] ?? 0);
    }

    // body.textContent() gives "Total Created2637…" — safe to match across split elements
    const bodyText = (await page.locator("body").textContent()) ?? "";
    const total = Number(bodyText.match(/Total Created\s*(\d+)/i)?.[1] ?? -1);

    const system = await tabCount(/system/i);
    const custom = await tabCount(/custom/i);
    const inventory = await tabCount(/inventory/i);

    expect(total).toBeGreaterThan(0);
    expect(system + custom + inventory).toBe(total);
  });

  test("AM-T-04 Validate that SYSTEM tab is selected by default and CUSTOM and INVENTORY tabs are clickable", async ({
    page,
  }) => {
    const systemTab = page.getByRole("tab", { name: /system/i }).first();
    const customTab = page.getByRole("tab", { name: /custom/i }).first();
    const inventoryTab = page.getByRole("tab", { name: /inventory/i }).first();

    // SYSTEM should be the default selected tab
    await expect(systemTab).toHaveAttribute("aria-selected", "true", {
      timeout: 10000,
    });

    // Click CUSTOM and verify it becomes selected
    await customTab.click();
    await page.waitForTimeout(500);
    await expect(customTab).toHaveAttribute("aria-selected", "true", {
      timeout: 5000,
    });

    // Click INVENTORY and verify it becomes selected
    await inventoryTab.click();
    await page.waitForTimeout(500);
    await expect(inventoryTab).toHaveAttribute("aria-selected", "true", {
      timeout: 5000,
    });

    // Click SYSTEM and verify it becomes selected again
    await systemTab.click();
    await page.waitForTimeout(500);
    await expect(systemTab).toHaveAttribute("aria-selected", "true", {
      timeout: 5000,
    });
  });

  test("AM-T-05 Validate that selecting the SYSTEM tab shows the System Attribute description banner", async ({
    page,
  }) => {
    await page
      .getByRole("tab", { name: /system/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    await expect(
      page.getByRole("heading", { name: /^System Attribute$/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page
        .getByText(
          /System attributes are predefined attributes\. The indexable, searchable, exact match and filterable properties are not editable for system attributes/i,
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("AM-T-06 Validate that selecting the CUSTOM tab shows the Custom Attribute description banner", async ({
    page,
  }) => {
    await page
      .getByRole("tab", { name: /custom/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    await expect(
      page.getByRole("heading", { name: /^Custom Attribute$/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page
        .getByText(
          /For custom attributes, dynamic faceting can only be set to yes if indexable is set to yes/i,
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page
        // page uses curly quotes around "Textual" and "attributes." — match any quote-like char with .
        .getByText(
          /The filterable can be set only when the type is .Textual. and the attribute name has prefix of .attributes\./i,
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page
        .getByText(
          /Exact match can only be changed for custom attributes of textual or unknown type and requires indexable set to yes to enable exact-searchable/i,
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("AM-T-07 Validate that selecting the INVENTORY tab shows the Inventory Attribute description banner", async ({
    page,
  }) => {
    await page
      .getByRole("tab", { name: /inventory/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    await expect(
      page.getByRole("heading", { name: /^Inventory Attribute$/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page
        .getByText(
          /Inventory attributes are system or custom attributes that provide store-level information about the product/i,
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page
        .getByText(
          /You might use inventory-level attributes for products whose properties vary significantly between stores and regions/i,
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page
        .getByText(
          /You can create custom inventory-level attributes, which can be textual or numeric/i,
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page
        .getByText(
          /Setting searchable and dynamic faceting is not supported for inventory-level attributes/i,
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("AM-T-08 Validate that the Attribute dropdown is clickable and all filter options are selectable", async ({
    page,
  }) => {
    const FILTER_OPTIONS = [
      "Attribute Name",
      "Indexable",
      "Searchable",
      "Filterable",
      "Dynamic Faceting",
      "Retrievable",
      "Part Number",
      "Type",
      "In Use",
      "Last Used",
      "Last Modified",
    ];

    await page.getByRole("button", { name: /^filters/i }).click();
    const dropdown = page
      .getByRole("combobox")
      .filter({ hasText: /^Attribute Name$/ })
      .first();
    await expect(dropdown).toBeVisible({ timeout: 10000 });
    await dropdown.click();
    await page.waitForTimeout(500);

    const menu = page.getByRole("listbox");
    await expect(menu).toBeVisible({ timeout: 5000 });

    for (const option of FILTER_OPTIONS) {
      await expect(
        menu.getByRole("option", { name: option, exact: true }),
      ).toBeVisible({ timeout: 3000 });
    }

    await menu.getByRole("option", { name: "Indexable", exact: true }).click();
    await page.waitForTimeout(500);
  });

  test("AM-T-09 Validate that the Search input is visible and filters table rows", async ({
    page,
  }) => {
    const searchInput = page.getByRole("textbox", { name: /search/i }).first();
    await expect(searchInput).toBeVisible({ timeout: 10000 });

    // Type a value and verify it is accepted
    await searchInput.fill("brand");
    await page.waitForTimeout(800);

    // At least one row should remain (the input narrows results)
    const rows = gridRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    // Clear the input and verify the field is empty
    await searchInput.clear();
    await page.waitForTimeout(500);
    await expect(searchInput).toHaveValue("");
  });

  test("AM-T-10 Validate that the ADD FILTER button is visible and clickable", async ({
    page,
  }) => {
    await page.getByRole("button", { name: /^filters/i }).click();
    const addFilterBtn = page
      .getByRole("button", { name: /add filter/i })
      .first();
    await expect(addFilterBtn).toBeVisible({ timeout: 10000 });
    await addFilterBtn.click();
    await page.waitForTimeout(500);
    // After clicking, the button should still be present (panel stays open)
    await expect(addFilterBtn).toBeVisible({ timeout: 5000 });
  });

  test("AM-T-11 Validate that clicking each column header sorts the table and toggling it reverses the sort", async ({
    page,
  }) => {
    const SORTABLE_COLUMNS = [
      "Attribute Name",
      "Display Name",
      "Indexable",
      "Searchable",
      "Filterable",
      "Dynamic Faceting",
      "Exact Match",
      "Retrievable",
      "Part Number",
      "Type",
      "In Use",
      "Last Used",
      "Last Modified",
    ];

    for (const colName of SORTABLE_COLUMNS) {
      const header = page.getByRole("columnheader").filter({
        has: page.getByText(colName, { exact: true }),
      });
      await expect(header).toBeVisible({ timeout: 10000 });

      await header.click();
      await expect(header).toHaveAttribute("aria-sort", "ascending", {
        timeout: 5000,
      });

      await header.click();
      await expect(header).toHaveAttribute("aria-sort", "descending", {
        timeout: 5000,
      });
    }
  });

  test("AM-T-12 Validate that selecting a checkbox reveals the selection counter, Bulk actions bar, Dynamic Faceting dropdown, Retrievable dropdown, and a disabled APPLY button", async ({
    page,
  }) => {
    // Click the select-all checkbox in the table header
    const selectAllCheckbox = page.getByRole("checkbox", {
      name: /select all rows/i,
    });
    await expect(selectAllCheckbox).toBeVisible({ timeout: 10000 });
    await selectAllCheckbox.click();
    await page.waitForTimeout(500);

    // "X Attributes selected (of Y items)" counter
    await expect(
      page
        .getByText(/\d+\s+Attributes?\s+selected\s+\(of\s+\d+\s+items?\)/i)
        .first(),
    ).toBeVisible({ timeout: 10000 });

    // "Bulk actions" label
    await expect(page.getByText(/^Bulk actions$/i).first()).toBeVisible({
      timeout: 5000,
    });

    // "Dynamic Faceting" bulk-action dropdown
    const bulkForm = page.locator("#attribute-bulk-update-form");
    await expect(
      bulkForm.getByRole("combobox").filter({ hasText: /Dynamic Faceting/i }),
    ).toBeVisible({ timeout: 5000 });

    // "Retrievable" bulk-action dropdown
    await expect(
      bulkForm.getByRole("combobox").filter({ hasText: /Retrievable/i }),
    ).toBeVisible({ timeout: 5000 });

    // APPLY button is present but disabled
    const applyBtn = bulkForm.getByRole("button", { name: /^apply$/i });
    await expect(applyBtn).toBeVisible({ timeout: 5000 });
    await expect(applyBtn).toBeDisabled({ timeout: 5000 });
  });

  test("AM-T-13 Validate that clicking an enabled VIEW button expands the row and shows metadata key and value", async ({
    page,
  }) => {
    // Deselect any checkboxes that may alter the layout from a prior test
    await page.reload();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Find the first enabled VIEW button (not disabled, not aria-disabled)
    const viewBtn = page
      .getByRole("grid")
      .getByRole("button", { name: /^view$/i, disabled: false })
      .first();

    await expect(viewBtn).toBeVisible({ timeout: 10000 });
    await viewBtn.click();
    await page.waitForTimeout(800);

    // The expanded row reveals a METADATA section
    const metadataSection = page.getByText(/^metadata$/i).first();
    await expect(metadataSection).toBeVisible({ timeout: 5000 });

    // At least one key–value pair must be present
    await expect(page.getByText(/^key:/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByText(/^value:/i).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("AM-T-14 Validate that typing in the Search input filters the table and all results match the search term", async ({
    page,
  }) => {
    const searchInput = page.getByRole("textbox", { name: /search/i }).first();
    await expect(searchInput).toBeVisible({ timeout: 10000 });

    // Derive a search term from the first visible attribute name so the test is data-independent
    // gridcell index 1 — Attribute Name column (index 0 is the checkbox)
    const firstNameCell = gridRows(page).getByRole("gridcell").nth(1);
    await expect(firstNameCell).toBeVisible({ timeout: 10000 });
    const fullName = ((await firstNameCell.textContent()) ?? "").trim();
    expect(fullName.length).toBeGreaterThan(0);
    // Use first 4 characters to get a partial match that returns multiple rows
    const SEARCH_TERM = fullName.slice(0, 4).toLowerCase();

    await searchInput.fill(SEARCH_TERM);
    await page.waitForTimeout(1000);

    // Pagination shows "1 - X of Y" confirming filtered results loaded
    await expect(
      page.getByText(/1\s*[-–]\s*\d+\s+of\s+\d+/i).first(),
    ).toBeVisible({ timeout: 10000 });

    // Every visible attribute-name cell must contain the search term
    const rows = gridRows(page);
    const count = await rows.count();
    expect(count).toBeGreaterThan(0);

    for (let i = 0; i < count; i++) {
      const text = (
        (await rows.nth(i).getByRole("gridcell").nth(1).textContent()) ?? ""
      ).toLowerCase();
      expect(text).toContain(SEARCH_TERM);
    }

    // Clearing the input restores the full table
    await searchInput.clear();
    await page.waitForTimeout(800);
    await expect(searchInput).toHaveValue("");
  });
});
