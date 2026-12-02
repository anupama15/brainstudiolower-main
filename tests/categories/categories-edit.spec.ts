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

/** Random lowercase-alpha string. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

/** Builds a newline-delimited JSON category hierarchy with one root and one child. */
function ndjson(rootName: string, childName: string): Buffer {
  const rootId = randomUUID();
  const lines = [
    {
      id: rootId,
      name: rootName,
      displayName: rootName,
      urlAddress: "https://www.example.com/root",
      hidden: false,
      metadata: {},
    },
    {
      id: randomUUID(),
      parentId: rootId,
      name: childName,
      displayName: childName,
      urlAddress: "https://www.example.com/child",
      hidden: false,
      metadata: {},
    },
  ];
  return Buffer.from(lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
}

/** Attaches a file to the hidden `.ndjson` input of the upload section. */
async function attachFile(page: Page, buffer: Buffer) {
  await page.locator("#upload-ndjson-file").setInputFiles({
    name: "categories.ndjson",
    mimeType: "application/x-ndjson",
    buffer,
  });
  await page.waitForTimeout(500);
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
  await attachFile(page, ndjson("Automation Root", "Automation Child"));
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

/** Opens the Edit page of the hierarchy with the given name by clicking its Name cell. */
async function openEdit(page: Page, name: string) {
  await goToCategories(page);
  await page
    .getByRole("textbox", { name: /search/i })
    .first()
    .fill(name);
  await page.waitForTimeout(1000);
  await categoryRows(page).getByText(name, { exact: true }).first().click();
  await waitForEditPage(page);
}

async function waitForEditPage(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect(
    page.getByText(/^edit category hierarchy$/i).first(),
  ).toBeVisible({ timeout: 20000 });
  await expect(page.locator('input[name="name"]')).toBeVisible({
    timeout: 15000,
  });
}

/** Deletes the hierarchy with the given name via "..." -> Delete, if it exists. */
async function deleteCategoryIfExists(page: Page, name: string) {
  await goToCategories(page);
  await page
    .getByRole("textbox", { name: /search/i })
    .first()
    .fill(name);
  await page.waitForTimeout(1000);
  const row = categoryRows(page)
    .filter({ has: page.getByRole("gridcell", { name, exact: true }) })
    .first();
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

test.describe("Categories — Edit", () => {
  test.setTimeout(120000);

  /** Hierarchies created by the current test; deleted in afterEach. */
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

  test("CAT-E-1 Validate that the user is able to open the Edit page via '...' -> Edit", async ({
    page,
  }) => {
    await goToCategories(page);
    const firstRow = categoryRows(page).first();
    const name = (
      await firstRow.getByRole("gridcell").first().innerText()
    ).trim();
    await firstRow.hover();
    await firstRow.getByRole("button", { name: /more options/i }).click();
    await page
      .getByRole("menuitem", { name: /^edit$/i })
      .first()
      .click();

    await waitForEditPage(page);
    await expect(page.locator('input[name="name"]')).toHaveValue(name);
  });

  test("CAT-E-2 Validate that the Edit page has the correct components", async ({
    page,
  }) => {
    const name = `cc-cat-${randAlpha(6)}`;
    created.push(name);
    await createCategory(page, name);
    await openEdit(page, name);

    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible();
    await expect(page.getByText(/^mega menu name$/i).first()).toBeVisible();
    await expect(
      page.getByText(/^upload a new category hierarchy$/i).first(),
    ).toBeVisible();
    await expect(
      page.getByText(/^view and edit category hierarchy$/i).first(),
    ).toBeVisible({ timeout: 15000 });
    await expect(
      page.getByRole("button", { name: /add new category/i }),
    ).toBeVisible();
    await expect(
      page.getByText(/select a category to see details\./i),
    ).toBeVisible();
  });

  test("CAT-E-3 Validate that the Name field is disabled on the Edit page", async ({
    page,
  }) => {
    await goToCategories(page);
    const name = (
      await categoryRows(page).first().getByRole("gridcell").first().innerText()
    ).trim();
    await categoryRows(page).first().getByText(name, { exact: true }).click();
    await waitForEditPage(page);

    const input = page.locator('input[name="name"]');
    await expect(input).toHaveValue(name);
    await expect(input).toBeDisabled();
  });

  test("CAT-E-4 Validate that the upload section is collapsed by default and can be expanded", async ({
    page,
  }) => {
    const name = `cc-cat-${randAlpha(6)}`;
    created.push(name);
    await createCategory(page, name);
    await openEdit(page, name);

    const fileInput = page.locator("#upload-ndjson-file");
    await expect(fileInput).toHaveCount(0);

    await page
      .getByText(/^upload a new category hierarchy$/i)
      .first()
      .click();
    await expect(fileInput).toHaveCount(1, { timeout: 5000 });
    await expect(
      page.getByText(/add newline json file/i).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("group").getByRole("button").first(),
    ).toHaveText(/^replace$/i);

    await page
      .getByText(/^upload a new category hierarchy$/i)
      .first()
      .click();
    await expect(fileInput).toHaveCount(0, { timeout: 5000 });
  });

  test("CAT-E-5 Validate that the category tree shows the uploaded categories", async ({
    page,
  }) => {
    const name = `cc-cat-${randAlpha(6)}`;
    created.push(name);
    await createCategory(page, name);
    await openEdit(page, name);

    const tree = page.getByRole("tree");
    const root = tree.getByRole("treeitem", { name: /automation root/i });
    await expect(root).toBeVisible({ timeout: 15000 });

    // Expand root to reveal its child.
    await root.locator(".node-title").first().click();
    await expect(
      tree.getByRole("treeitem", { name: /automation child/i }),
    ).toBeVisible({ timeout: 10000 });
  });

  test("CAT-E-6 Validate that selecting a category shows its details", async ({
    page,
  }) => {
    const name = `cc-cat-${randAlpha(6)}`;
    created.push(name);
    await createCategory(page, name);
    await openEdit(page, name);

    const root = page
      .getByRole("tree")
      .getByRole("treeitem", { name: /automation root/i });
    await expect(root).toBeVisible({ timeout: 15000 });
    await root.locator(".node-title").first().click();

    await expect(
      page.getByText(/select a category to see details\./i),
    ).toBeHidden({ timeout: 10000 });
    await expect(
      page.getByText("https://www.example.com/root").first(),
    ).toBeVisible({ timeout: 15000 });
  });

  test("CAT-E-7 Validate that the CANCEL button returns to the Category Hierarchies list", async ({
    page,
  }) => {
    await goToCategories(page);
    await categoryRows(page).first().getByRole("gridcell").first().click();
    await waitForEditPage(page);

    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await expect(page.getByText(/^category hierarchies$/i).first()).toBeVisible(
      { timeout: 20000 },
    );
    await expect(page.getByRole("grid").first()).toBeVisible();
  });

  test("CAT-E-8 Validate that the user is able to replace the hierarchy with a new file", async ({
    page,
  }) => {
    const name = `cc-cat-${randAlpha(6)}`;
    created.push(name);
    await createCategory(page, name);
    await openEdit(page, name);

    await page
      .getByText(/^upload a new category hierarchy$/i)
      .first()
      .click();
    await attachFile(page, ndjson("Replaced Root", "Replaced Child"));
    await expect(
      page.getByRole("group").getByRole("button").first(),
    ).toHaveText(/^added$/i);
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();

    await expect(
      page.getByText(/update megamenu.*completed/i).first(),
    ).toBeVisible({ timeout: 30000 });

    await openEdit(page, name);
    const tree = page.getByRole("tree");
    await expect(
      tree.getByRole("treeitem", { name: /replaced root/i }),
    ).toBeVisible({ timeout: 15000 });
    await expect(
      tree.getByRole("treeitem", { name: /automation root/i }),
    ).toHaveCount(0);
  });
});
