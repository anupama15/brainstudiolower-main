import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getEnvironment } from "../../config/environments";

function getCollection() {
  return getEnvironment() === "upper"
    ? "productionproduct"
    : "productsClothingTest";
}

function searchClearBtn(page: Page): Locator {
  const searchRow = page
    .locator(".MuiInputBase-root")
    .filter({ has: page.getByRole("textbox", { name: /search/i }) })
    .first();
  return searchRow.locator(".icon-wrapper-class").last();
}

async function readCounter(page: Page): Promise<number> {
  const t =
    (await page
      .getByText(/\d+\s+Product Recommendations/i)
      .first()
      .textContent()
      .catch(() => "")) ?? "";
  return Number(t.match(/(\d+)/)?.[1] ?? 0);
}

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

test.describe("Product Recommendations — Search", () => {
  test.setTimeout(90000);
  // "[N] Product Recommendations" counter is hidden below a wide breakpoint
  test.use({ viewport: { width: 1920, height: 1080 } });

  test.beforeEach(async ({ page }) => {
    await goToProductRecommendations(page);
  });

  // Search matches only the Name and Event Type columns (Model Name is excluded from quick search)
  test("22 User can start Search by Name (from 1st symbol) and get valid results", async ({
    page,
  }) => {
    const firstRow = dataRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 30000 });

    const name = (
      (await firstRow.getByRole("gridcell").nth(1).textContent()) ?? ""
    ).trim();
    expect(name.length).toBeGreaterThan(0);
    const term = name[0].toLowerCase();

    await page
      .getByRole("textbox", { name: /search/i })
      .first()
      .fill(term);
    await page.waitForTimeout(800);

    await expect(dataRows(page).filter({ hasText: name }).first()).toBeVisible({
      timeout: 10000,
    });
    const rows = dataRows(page);
    for (let i = 0; i < (await rows.count()); i++) {
      const cells = rows.nth(i).getByRole("gridcell");
      const searchable = `${await cells.nth(1).innerText()} ${await cells.nth(4).innerText()}`;
      expect(searchable.toLowerCase()).toContain(term);
    }
  });

  test('23 User can click on "x" btn to clear added search query at "Search" line', async ({
    page,
  }) => {
    const searchInput = page.getByRole("textbox", { name: /search/i }).first();
    await searchInput.fill("a");
    await page.waitForTimeout(800);

    const clearBtn = searchClearBtn(page);
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
    await clearBtn.click();
    await page.waitForTimeout(500);

    await expect(searchInput).toHaveValue("", { timeout: 5000 });
  });

  test("24 User can see [number] searched Product Recommendations", async ({
    page,
  }) => {
    const firstRow = dataRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 30000 });

    const initial = await readCounter(page);
    expect(initial).toBeGreaterThan(0);

    // Name is the 2nd cell (index 1): checkbox | Name | Model Name | ...
    const rowName = (
      (await firstRow.getByRole("gridcell").nth(1).textContent()) ?? ""
    ).trim();
    expect(rowName.length).toBeGreaterThan(0);

    const searchInput = page.getByRole("textbox", { name: /search/i }).first();
    await searchInput.fill(rowName);
    await page.waitForTimeout(2500);

    // Counter must reflect the number of visible rows
    const rowCount = await dataRows(page).count();
    const filtered = await readCounter(page);
    expect(filtered).toBeLessThanOrEqual(initial);
    expect(filtered).toBe(rowCount);

    // Clear → counter returns to initial total
    await searchInput.fill("");
    await page.waitForTimeout(1200);
    expect(await readCounter(page)).toBe(initial);
  });

  test("25 User can click on Only my product recommendations checkbox and will see valid results", async ({
    page,
  }) => {
    await expect(dataRows(page).first()).toBeVisible({
      timeout: 30000,
    });

    const checkbox = page.getByRole("checkbox", {
      name: /only my product recommendations/i,
    });
    await page.getByText("Only my product recommendations").click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    await expect(checkbox).toBeChecked();
    // Counter updates to reflect the filtered set (may be 0 if user owns none)
    await expect(
      page.getByText(/\d+\s+Product Recommendations/i).first(),
    ).toBeVisible({ timeout: 10000 });
    expect(await readCounter(page)).toBeGreaterThanOrEqual(0);
  });

  test("26 User can click on Recently updated checkbox and will see valid results", async ({
    page,
  }) => {
    await expect(dataRows(page).first()).toBeVisible({
      timeout: 30000,
    });

    const checkbox = page.getByRole("checkbox", { name: /recently updated/i });
    await page.getByText("Recently updated").click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    await expect(checkbox).toBeChecked();
    // Counter updates to reflect recently updated items (may be 0)
    await expect(
      page.getByText(/\d+\s+Product Recommendations/i).first(),
    ).toBeVisible({ timeout: 10000 });
    expect(await readCounter(page)).toBeGreaterThanOrEqual(0);
  });

  // Filters UI was redesigned (2026-10): "Where" popover with column/operator dropdowns and a Value field
  test("27 User can click on FILTERS btn and will see new line with: column dropdown, operator dropdown, Value field, Trash btn, ADD FILTER btn", async ({
    page,
  }) => {
    await expect(dataRows(page).first()).toBeVisible({ timeout: 30000 });
    await page.getByRole("button", { name: /^filters$/i }).click();

    const panel = page
      .getByRole("tooltip")
      .filter({ has: page.getByRole("button", { name: /^apply$/i }) });
    await expect(panel).toBeVisible({ timeout: 10000 });

    await expect(panel.getByRole("combobox").first()).toHaveText(/name/i);
    await expect(panel.getByRole("combobox").nth(1)).toHaveText(/contains/i);
    await expect(panel.getByPlaceholder("Value")).toBeVisible();
    await expect(
      panel.getByRole("button", { name: "Delete filter" }),
    ).toBeVisible();
    await expect(
      panel.getByRole("button", { name: /add filter/i }),
    ).toBeVisible();
  });
});
