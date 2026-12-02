import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { randomUUID } from "crypto";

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
  await page
    .getByRole("textbox", { name: /search/i })
    .first()
    .fill("");
  await expect(categoryRows(page).first()).toBeVisible({ timeout: 15000 });
  await page.waitForTimeout(1000);
}

/** Data rows of the Category Hierarchies grid (excludes the header row). */
function categoryRows(page: Page) {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
}

/** Row whose Name cell is exactly `name`. */
function rowByName(page: Page, name: string) {
  return categoryRows(page)
    .filter({ has: page.getByRole("gridcell", { name, exact: true }) })
    .first();
}

/** Random lowercase-alpha string. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

/** Total count from the "ALL (N)" tab. */
async function allTabCount(page: Page): Promise<number> {
  const text = await page
    .getByRole("tab", { name: /^all \(\d+\)$/i })
    .innerText();
  return Number(text.match(/\d+/)![0]);
}

/** Creates a Category Hierarchy through the UI and returns to the list. */
async function createCategory(page: Page, name: string) {
  await goToCategories(page);
  await page
    .getByRole("link", { name: /^create$/i })
    .or(page.getByRole("button", { name: /^create$/i }))
    .first()
    .click();
  await page.waitForURL(/_create|\/create/, { timeout: 20000 });
  await page.locator('input[name="name"]').fill(name);
  const rootId = randomUUID();
  const lines = [
    {
      id: rootId,
      name: "Automation Root",
      displayName: "Automation Root",
      urlAddress: "https://www.example.com/root",
      hidden: false,
      metadata: {},
    },
    {
      id: randomUUID(),
      parentId: rootId,
      name: "Automation Child",
      displayName: "Automation Child",
      urlAddress: "https://www.example.com/child",
      hidden: false,
      metadata: {},
    },
  ];
  await page.locator("#upload-ndjson-file").setInputFiles({
    name: "categories.ndjson",
    mimeType: "application/x-ndjson",
    buffer: Buffer.from(lines.map((l) => JSON.stringify(l)).join("\n") + "\n"),
  });
  await page.waitForTimeout(500);
  await page
    .getByRole("button", { name: /^create$/i })
    .last()
    .click();
  await expect(
    page.getByText(/create megamenu.*completed/i).first(),
  ).toBeVisible({ timeout: 30000 });
  await page.waitForURL((u) => !/_create|\/create/.test(u.toString()), {
    timeout: 20000,
  });
  console.log(`➕ Created category hierarchy "${name}"`);
}

/** Filters the list by `name` and opens the Delete dialog for its row. */
async function openDeleteDialog(page: Page, name: string) {
  await page
    .getByRole("textbox", { name: /search/i })
    .first()
    .fill(name);
  await page.waitForTimeout(1000);
  const row = rowByName(page, name);
  await row.waitFor({ state: "visible", timeout: 10000 });
  await row.hover();
  await row.getByRole("button", { name: /more options/i }).click();
  await page
    .getByRole("menuitem", { name: /^delete$/i })
    .first()
    .click();
  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible({ timeout: 5000 });
  return dialog;
}

/** Deletes the hierarchy with the given name via "..." -> Delete, if it exists. */
async function deleteCategoryIfExists(page: Page, name: string) {
  await goToCategories(page);
  await page
    .getByRole("textbox", { name: /search/i })
    .first()
    .fill(name);
  await page.waitForTimeout(1000);
  const row = rowByName(page, name);
  if (!(await row.isVisible())) return;
  await row.getByRole("button", { name: /more options/i }).click();
  await page.getByRole("menuitem", { name: /^delete$/i }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^delete$/i })
    .click();
  // Wait for the API call to finish before leaving the page.
  await expect(
    page.getByText(/delete mega menu.*completed/i).first(),
  ).toBeVisible({ timeout: 20000 });
  console.log(`🧹 Deleted category hierarchy "${name}"`);
}

test.describe("Categories — Delete", () => {
  test.setTimeout(120000);

  /** Hierarchies created by the current test; any still present are deleted in afterEach. */
  let created: string[] = [];

  test.afterEach(async ({ page }) => {
    test.setTimeout(test.info().timeout + 60000);
    for (const name of created) {
      await deleteCategoryIfExists(page, name).catch((e) =>
        console.log(`⚠️ Cleanup of "${name}" failed: ${e}`),
      );
    }
    created = [];
  });

  test("CAT-D-1 Validate that the user is able to see Delete btn after clicking on '...'", async ({
    page,
  }) => {
    await goToCategories(page);
    const firstRow = categoryRows(page).first();
    await firstRow.hover();
    await firstRow.getByRole("button", { name: /more options/i }).click();

    await expect(
      page.getByRole("menuitem", { name: /^delete$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("CAT-D-2 Validate that the Delete Category Hierarchy pop-up has the correct components", async ({
    page,
  }) => {
    await goToCategories(page);
    const name = (
      await categoryRows(page).first().getByRole("gridcell").first().innerText()
    ).trim();
    const dialog = await openDeleteDialog(page, name);

    await expect(
      dialog.getByText(/^delete category hierarchy$/i).first(),
    ).toBeVisible();
    await expect(dialog).toContainText(
      `Are you sure you want to delete ${name}?`,
    );
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: /^delete$/i }),
    ).toBeVisible();
  });

  test("CAT-D-3 Validate that clicking CANCEL closes the pop-up and the hierarchy is not deleted", async ({
    page,
  }) => {
    await goToCategories(page);
    const name = (
      await categoryRows(page).first().getByRole("gridcell").first().innerText()
    ).trim();
    const dialog = await openDeleteDialog(page, name);

    await dialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(dialog).toBeHidden({ timeout: 5000 });
    await expect(rowByName(page, name)).toBeVisible();
  });

  test("CAT-D-4 Validate that the user is able to delete a Category Hierarchy", async ({
    page,
  }) => {
    const name = `cc-cat-${randAlpha(6)}`;
    created.push(name);
    await createCategory(page, name);
    await goToCategories(page);
    const totalBefore = await allTabCount(page);

    const dialog = await openDeleteDialog(page, name);
    await dialog.getByRole("button", { name: /^delete$/i }).click();

    await expect(
      page
        .getByText(new RegExp(`delete mega menu ${name}.*completed`, "i"))
        .first(),
    ).toBeVisible({ timeout: 20000 });
    await expect(rowByName(page, name)).toBeHidden({ timeout: 15000 });

    await goToCategories(page);
    expect(await allTabCount(page)).toBe(totalBefore - 1);
    await page
      .getByRole("textbox", { name: /search/i })
      .first()
      .fill(name);
    await page.waitForTimeout(1000);
    await expect(rowByName(page, name)).toHaveCount(0);
  });
});
