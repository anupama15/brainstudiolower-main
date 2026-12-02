import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";

/** Navigates to the Category Hierarchies page. */
async function goToCategories(page: Page) {
  await page.goto("/merchandising/categories");
  await page.waitForLoadState("networkidle").catch(() => {});
  const grid = page.getByRole("grid").first();
  // Lower sometimes hangs on the app's "Loading.." spinner; one reload recovers it.
  if (
    !(await grid
      .waitFor({ state: "visible", timeout: 20000 })
      .then(() => true)
      .catch(() => false))
  ) {
    await page.reload();
    await page.waitForLoadState("networkidle").catch(() => {});
    await grid.waitFor({ state: "visible", timeout: 30000 });
  }
  // The grid persists the last search across page loads.
  await searchBox(page).fill("");
  await expect(categoryRows(page).first()).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(1000);
}

/** Data rows of the Category Hierarchies grid (excludes the header row). */
function categoryRows(page: Page) {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
}

/** Name text of a grid row (gridcell 0 = Name). */
async function rowName(page: Page, index: number): Promise<string> {
  return (
    await categoryRows(page)
      .nth(index)
      .getByRole("gridcell")
      .first()
      .innerText()
  ).trim();
}

/** Total count from the "ALL (N)" tab. */
async function allTabCount(page: Page): Promise<number> {
  const text = await page
    .getByRole("tab", { name: /^all \(\d+\)$/i })
    .innerText();
  return Number(text.match(/\d+/)![0]);
}

function searchBox(page: Page) {
  return page.getByRole("textbox", { name: /search/i }).first();
}

test.describe("Categories — Table", () => {
  test.setTimeout(90000);
  // "[N] Category Hierarchies" counter is hidden on narrow viewports.
  test.use({ viewport: { width: 1920, height: 1080 } });

  test("CAT-T-1 Validate that the user is able to open the Category Hierarchies page", async ({
    page,
  }) => {
    await goToCategories(page);

    await expect(page).toHaveURL(/\/merchandising\/categories/);
    await expect(
      page.getByText(/^category hierarchies$/i).first(),
    ).toBeVisible();
    await expect(
      page
        .getByRole("link", { name: /^create$/i })
        .or(page.getByRole("button", { name: /^create$/i }))
        .first(),
    ).toBeVisible();
  });

  test("CAT-T-2 Validate that the Category Hierarchies table has the correct components", async ({
    page,
  }) => {
    await goToCategories(page);

    await expect(
      page.getByRole("tab", { name: /^all \(\d+\)$/i }),
    ).toBeVisible();
    await expect(searchBox(page)).toBeVisible();
    await expect(
      page.getByText(/\d+ category hierarchies/i).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /filters/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("columnheader", { name: /^name/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("columnheader", { name: /last modified/i }),
    ).toBeVisible();
    await expect(page.locator(".MuiDataGrid-footerContainer")).toBeVisible();
  });

  test("CAT-T-3 Validate that the ALL tab count matches the results counter", async ({
    page,
  }) => {
    await goToCategories(page);

    const total = await allTabCount(page);
    expect(total).toBeGreaterThan(0);
    await expect(
      page
        .getByText(new RegExp(`^${total} category hierarchies$`, "i"))
        .first(),
    ).toBeVisible();
  });

  test("CAT-T-4 Validate that each row shows Name, Last Modified and a More options button", async ({
    page,
  }) => {
    await goToCategories(page);

    const firstRow = categoryRows(page).first();
    expect((await rowName(page, 0)).length).toBeGreaterThan(0);
    await expect(firstRow.locator('[data-field="updatedAt"]')).toHaveText(
      /\w{3} \d{2}, \d{4}\s*\d{2}:\d{2}:\d{2}/,
    );
    await expect(
      firstRow.getByRole("button", { name: /more options/i }),
    ).toBeAttached();
  });

  test("CAT-T-5 Validate that the user is able to search a Category Hierarchy by name", async ({
    page,
  }) => {
    await goToCategories(page);
    const name = await rowName(page, 0);

    await searchBox(page).fill(name);
    await page.waitForTimeout(1000);

    const rows = categoryRows(page);
    const count = await rows.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      expect((await rowName(page, i)).toLowerCase()).toContain(
        name.toLowerCase(),
      );
    }
    await expect(
      page.getByText(new RegExp(`^${count} category hierarch`, "i")).first(),
    ).toBeVisible();
  });

  test("CAT-T-6 Validate that searching for a non-existing name shows 'No results found'", async ({
    page,
  }) => {
    await goToCategories(page);

    await searchBox(page).fill(`zz-no-such-hierarchy-${Date.now()}`);
    await page.waitForTimeout(1000);

    await expect(page.getByText(/no results found/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(categoryRows(page)).toHaveCount(0);
  });

  test("CAT-T-7 Validate that clearing the search restores the full list", async ({
    page,
  }) => {
    await goToCategories(page);
    const total = await allTabCount(page);

    await searchBox(page).fill(`zz-no-such-hierarchy-${Date.now()}`);
    await page.waitForTimeout(1000);
    await expect(categoryRows(page)).toHaveCount(0);

    await searchBox(page).fill("");
    await page.waitForTimeout(1000);
    await expect(categoryRows(page).first()).toBeVisible();
    await expect(
      page
        .getByText(new RegExp(`^${total} category hierarchies$`, "i"))
        .first(),
    ).toBeVisible();
  });

  test("CAT-T-8 Validate that the user is able to sort by Name", async ({
    page,
  }) => {
    await goToCategories(page);
    // Accessible name becomes "Name Sort" on hover.
    const header = page.getByRole("columnheader", { name: /^name/i });

    await header.click();
    await page.waitForTimeout(800);
    await expect(header).toHaveAttribute("aria-sort", "ascending");
    const ascFirst = await rowName(page, 0);
    const ascSecond = await rowName(page, 1);
    expect(
      ascFirst.localeCompare(ascSecond, undefined, { sensitivity: "base" }),
    ).toBeLessThanOrEqual(0);

    await header.click();
    await page.waitForTimeout(800);
    await expect(header).toHaveAttribute("aria-sort", "descending");
    const descFirst = await rowName(page, 0);
    const descSecond = await rowName(page, 1);
    expect(
      descFirst.localeCompare(descSecond, undefined, { sensitivity: "base" }),
    ).toBeGreaterThanOrEqual(0);
  });

  test("CAT-T-9 Validate that the user is able to sort by Last Modified", async ({
    page,
  }) => {
    await goToCategories(page);
    const header = page.getByRole("columnheader", { name: /last modified/i });

    await header.click();
    await page.waitForTimeout(800);
    await expect(header).toHaveAttribute("aria-sort", "ascending");

    await header.click();
    await page.waitForTimeout(800);
    await expect(header).toHaveAttribute("aria-sort", "descending");
  });

  test("CAT-T-10 Validate that the FILTERS button opens the filter panel", async ({
    page,
  }) => {
    await goToCategories(page);

    await page
      .getByRole("button", { name: /filters/i })
      .first()
      .click();

    const panel = page.getByRole("tooltip").first();
    await expect(panel).toBeVisible({ timeout: 10000 });
    await expect(panel.getByText(/where/i).first()).toBeVisible();
    await expect(panel.getByPlaceholder("Value")).toBeVisible();
  });

  test("CAT-T-11 Validate that the Name filter 'Contains' narrows the list", async ({
    page,
  }) => {
    await goToCategories(page);
    const name = await rowName(page, 0);

    await page
      .getByRole("button", { name: /filters/i })
      .first()
      .click();
    const panel = page.getByRole("tooltip").first();
    await expect(panel).toBeVisible({ timeout: 10000 });
    await panel.getByPlaceholder("Value").fill(name);
    const apply = panel.getByRole("button", { name: /^apply$/i });
    if (await apply.isVisible()) await apply.click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(1000);

    const rows = categoryRows(page);
    const count = await rows.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      expect((await rowName(page, i)).toLowerCase()).toContain(
        name.toLowerCase(),
      );
    }
  });

  test("CAT-T-12 Validate that the '...' menu shows Edit and Delete options", async ({
    page,
  }) => {
    await goToCategories(page);
    const firstRow = categoryRows(page).first();
    await firstRow.hover();
    await firstRow.getByRole("button", { name: /more options/i }).click();

    await expect(
      page.getByRole("menuitem", { name: /^edit$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("menuitem", { name: /^delete$/i }).first(),
    ).toBeVisible();
  });

  test("CAT-T-13 Validate that the grid shows pagination with the total count", async ({
    page,
  }) => {
    await goToCategories(page);
    const total = await allTabCount(page);
    const footer = page.locator(".MuiDataGrid-footerContainer");

    await expect(footer).toContainText(new RegExp(`of ${total}`));
    expect(await categoryRows(page).count()).toBeLessThanOrEqual(total);
  });

  test("CAT-T-14 Validate that clicking a Category Hierarchy name opens its Edit page", async ({
    page,
  }) => {
    await goToCategories(page);
    const name = await rowName(page, 0);

    await categoryRows(page).first().getByText(name, { exact: true }).click();
    await page.waitForLoadState("networkidle").catch(() => {});

    await expect(
      page.getByText(/^edit category hierarchy$/i).first(),
    ).toBeVisible({ timeout: 20000 });
    await expect(page.locator('input[name="name"]')).toHaveValue(name, {
      timeout: 15000,
    });
  });
});
