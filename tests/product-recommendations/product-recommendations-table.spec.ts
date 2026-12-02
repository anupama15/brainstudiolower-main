import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getEnvironment } from "../../config/environments";

function getCollection() {
  return getEnvironment() === "upper"
    ? "productionproduct"
    : "productsClothingTest";
}

const PRODUCT_RECOMMENDATIONS_TOOLTIP =
  "Product Recommendations power the carousels for your store. Each product recommendation represents a location where you'll show recommended products to your customers. You can choose the model and apply filters based on product attributes to these recommendation carousels here.";

async function goToProductRecommendations(page: Page) {
  const collection = getCollection();

  await page.goto(`/merchandising/productRecommendations/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

function dataRows(page: Page) {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

test.describe("Product Recommendations table", () => {
  test.setTimeout(90000);
  // "[N] Product Recommendations" counter is hidden below a wide breakpoint
  test.use({ viewport: { width: 1920, height: 1080 } });

  test.beforeEach(async ({ page }) => {
    await goToProductRecommendations(page);
  });

  test("1. Validate that the user can see the 'i' icon with the correct tooltip text on the Product Recommendations page", async ({
    page,
  }) => {
    const infoIcon = page
      .locator(`[aria-label="${PRODUCT_RECOMMENDATIONS_TOOLTIP}"]`)
      .first();
    await expect(infoIcon).toBeVisible({ timeout: 10000 });
    await infoIcon.hover();
    await expect(page.getByRole("tooltip")).toContainText(
      PRODUCT_RECOMMENDATIONS_TOOLTIP,
      { timeout: 5000 },
    );
  });

  test("2. Validate that the user can see the Product Recommendations header", async ({
    page,
  }) => {
    await expect(
      page.getByText("Product Recommendations", { exact: true }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("3. Validate that the user can see the CREATE green button", async ({
    page,
  }) => {
    await expect(
      page.getByRole("link", { name: /create/i }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("4. Validate that the user can see the Search input field with a loop", async ({
    page,
  }) => {
    await expect(
      page.getByRole("textbox", { name: /search/i }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("5. Validate that the user can see [number] Product Recommendations counter next to the Search input field", async ({
    page,
  }) => {
    await expect(
      page.getByText(/\d+\s+Product Recommendations/i).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("6. Validate that the user can see 'Only my product recommendations' text with checkbox", async ({
    page,
  }) => {
    await expect(
      page.getByRole("checkbox", { name: /only my product recommendations/i }),
    ).toBeVisible({ timeout: 10000 });
  });

  test("7. Validate that the user can see 'Recently updated' text with checkbox", async ({
    page,
  }) => {
    await expect(
      page.getByRole("checkbox", { name: /recently updated/i }),
    ).toBeVisible({ timeout: 10000 });
  });

  test("8. Validate that the user can see the FILTERS button", async ({
    page,
  }) => {
    await expect(page.getByRole("button", { name: /^filters$/i })).toBeVisible({
      timeout: 10000,
    });
  });

  test("9. Validate that the user can see the table with columns: checkbox, Name, Model Name, Filter Set, Event Type, Last Modified", async ({
    page,
  }) => {
    const grid = page.getByRole("grid").first();
    await expect(grid).toBeVisible({ timeout: 10000 });
    const headers = grid.getByRole("columnheader");
    await expect(headers.nth(0).getByRole("checkbox")).toBeVisible();
    await expect(headers.nth(1)).toHaveText(/^name$/i);
    await expect(headers.nth(2)).toHaveText(/^model name$/i);
    await expect(headers.nth(3)).toHaveText(/^filter set$/i);
    await expect(headers.nth(4)).toHaveText(/^event type$/i);
    await expect(headers.nth(5)).toHaveText(/last modified/i);
  });

  test("10. Validate that the user can see 'No data available' text with image when there is no data in the table", async ({
    page,
  }) => {
    const grid = page.getByRole("grid").first();
    await expect(grid).toBeVisible({ timeout: 10000 });
    await page.waitForLoadState("networkidle").catch(() => {});

    const hasRows = (await dataRows(page).count()) > 0;

    if (hasRows) {
      // Data exists — nothing to assert, test passes
      return;
    }

    await expect(page.getByText(/no data available/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(grid.locator("img, svg").first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("11. Validate that the user can see rows with data: checkbox, Name, Model Name, Filter Set, Event Type, Last Modified, and actions menu", async ({
    page,
  }) => {
    const firstRow = dataRows(page).first();
    const hasRows = await firstRow
      .waitFor({ state: "visible", timeout: 30000 })
      .then(() => true)
      .catch(() => false);

    if (!hasRows) {
      test.skip(
        true,
        "No product recommendations exist — skipping row structure check",
      );
    }

    const cells = firstRow.getByRole("gridcell");
    // checkbox cell
    await expect(cells.nth(0).getByRole("checkbox")).toBeVisible();
    // Name — must be non-empty
    const name = (await cells.nth(1).innerText()).trim();
    expect(name.length).toBeGreaterThan(0);
    // Model Name cell present
    await expect(cells.nth(2)).toBeVisible();
    // Filter Set cell present
    await expect(cells.nth(3)).toBeVisible();
    // Event Type cell present
    await expect(cells.nth(4)).toBeVisible();
    // Last Modified — must be non-empty
    const lastModified = (await cells.nth(5).innerText()).trim();
    expect(lastModified.length).toBeGreaterThan(0);
    // "..." actions button
    await expect(cells.last().getByRole("button")).toBeVisible();
  });

  test("12. Validate that the user can see the pagination with rows dropdown, range text, page selector and navigation buttons", async ({
    page,
  }) => {
    // "Rows" label
    await expect(page.getByText(/^Rows$/i).first()).toBeVisible({
      timeout: 10000,
    });

    // rows-per-page combobox (e.g. "24") — first combobox on the page
    await expect(page.getByRole("combobox").first()).toBeVisible({
      timeout: 10000,
    });

    // "X - Y of Z" range text
    await expect(
      page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first(),
    ).toBeVisible({ timeout: 10000 });

    // pagination footer of the grid
    const paginationFooter = page
      .locator(".MuiDataGrid-footerContainer")
      .first();
    await expect(paginationFooter).toBeVisible({ timeout: 10000 });
    await expect(paginationFooter.getByText(/^Page:?$/).first()).toBeVisible();

    // "of [N]" total pages text
    await expect(paginationFooter.getByText(/of\s+\d+/).first()).toBeVisible({
      timeout: 10000,
    });

    // navigation buttons: <<  <  >  >>
    const navBtns = paginationFooter.getByRole("button");
    const count = await navBtns.count();
    expect(count).toBeGreaterThanOrEqual(4);
  });
});
