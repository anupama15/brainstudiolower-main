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
  await page.waitForTimeout(1000);
}

/** Opens the Create Category Hierarchy page from the list. */
async function goToCreatePage(page: Page) {
  await goToCategories(page);
  await page
    .getByRole("link", { name: /^create$/i })
    .or(page.getByRole("button", { name: /^create$/i }))
    .first()
    .click();
  await page.waitForURL(/_create|\/create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect(page.locator('input[name="name"]')).toBeVisible({
    timeout: 15000,
  });
}

/** Random lowercase-alpha string. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

/** Builds a minimal valid newline-delimited JSON category hierarchy (root + child). */
function validNdjson(): Buffer {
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
  return Buffer.from(lines.map((l) => JSON.stringify(l)).join("\n") + "\n");
}

/** Attaches a file to the hidden `.ndjson` input of the upload section. */
async function attachFile(page: Page, name: string, buffer: Buffer) {
  await page.locator("#upload-ndjson-file").setInputFiles({
    name,
    mimeType: "application/x-ndjson",
    buffer,
  });
  await page.waitForTimeout(500);
}

/** ADD / ADDED button of the upload box (no accessible name, only inner text). */
function uploadButton(page: Page) {
  return page.getByRole("group").getByRole("button").first();
}

/** Submits the Create form. */
async function clickCreate(page: Page) {
  await page
    .getByRole("button", { name: /^create$/i })
    .last()
    .click();
}

/** Data rows of the Category Hierarchies grid. */
function categoryRows(page: Page) {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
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

test.describe("Categories — Create", () => {
  test.setTimeout(90000);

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

  test("CAT-C-1 Validate that the user is able to click on CREATE button", async ({
    page,
  }) => {
    await goToCategories(page);
    const createBtn = page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first();
    await expect(createBtn).toBeVisible({ timeout: 10000 });
    await createBtn.click();

    await page.waitForURL(/_create|\/create/, { timeout: 20000 });
    await expect(page.locator('input[name="name"]')).toBeVisible({
      timeout: 15000,
    });
  });

  test("CAT-C-2 Validate that the Create Category Hierarchy page has the correct components", async ({
    page,
  }) => {
    await goToCreatePage(page);

    await expect(
      page.getByText(/^create category hierarchy$/i).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^create$/i }).last(),
    ).toBeVisible();

    // Name section
    await expect(page.getByText(/^mega menu name$/i).first()).toBeVisible();
    await expect(page.getByLabel(/name \(required\)/i).first()).toBeVisible();
    await expect(
      page.getByText(/permanent field\. cannot be modified after creation\./i),
    ).toBeVisible();

    // Upload section
    await expect(
      page.getByText(/^upload a category hierarchy$/i).first(),
    ).toBeVisible();
    await expect(
      page.getByText(/add newline json file/i).first(),
    ).toBeVisible();
    await expect(uploadButton(page)).toHaveText(/^add$/i);
    await expect(page.locator("#upload-ndjson-file")).toHaveAttribute(
      "accept",
      ".ndjson",
    );
  });

  test("CAT-C-3 Validate that the user is able to type into the Name field", async ({
    page,
  }) => {
    await goToCreatePage(page);
    const name = `cc-cat-${randAlpha(6)}`;
    const input = page.locator('input[name="name"]');
    await input.fill(name);
    await expect(input).toHaveValue(name);
  });

  test("CAT-C-4 Validate that the required field errors appear when no data is entered", async ({
    page,
  }) => {
    await goToCreatePage(page);
    await clickCreate(page);

    await expect(
      page.getByText(/this is a required field/i).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/a file must be added/i).first()).toBeVisible();
    await expect(page).toHaveURL(/_create|\/create/);
  });

  test("CAT-C-5 Validate that the Name field rejects special characters", async ({
    page,
  }) => {
    await goToCreatePage(page);
    const input = page.locator('input[name="name"]');
    await input.fill("invalid@name#!");
    await input.blur();
    await clickCreate(page);

    await expect(
      page
        .getByText(
          /must contain only letters, numbers, spaces, underscores and dashes/i,
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(page).toHaveURL(/_create|\/create/);
  });

  test("CAT-C-6 Validate that the Name field accepts letters, numbers, spaces, underscores and dashes", async ({
    page,
  }) => {
    await goToCreatePage(page);
    const input = page.locator('input[name="name"]');
    await input.fill("Valid name_01-test");
    await input.blur();
    await clickCreate(page);

    await expect(
      page.getByText(
        /must contain only letters, numbers, spaces, underscores and dashes/i,
      ),
    ).toHaveCount(0);
    // File is still missing, so the form stays on the create page.
    await expect(page.getByText(/a file must be added/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("CAT-C-7 Validate that adding a file shows the ADDED state and file added date", async ({
    page,
  }) => {
    await goToCreatePage(page);
    await attachFile(page, "categories.ndjson", validNdjson());

    await expect(uploadButton(page)).toHaveText(/^added$/i, {
      timeout: 10000,
    });
    await expect(page.getByText(/file added:/i).first()).toBeVisible();
    await expect(
      page
        .getByText(/please save the form to complete the file upload/i)
        .first(),
    ).toBeVisible();
  });

  test("CAT-C-8 Validate that the CANCEL button returns to the Category Hierarchies list", async ({
    page,
  }) => {
    await goToCreatePage(page);
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    await page.waitForURL((u) => !/_create|\/create/.test(u.toString()), {
      timeout: 20000,
    });
    await expect(page).toHaveURL(/\/merchandising\/categories/);
    await expect(page.getByText(/^category hierarchies$/i).first()).toBeVisible(
      { timeout: 15000 },
    );
  });

  test("CAT-C-9 Validate that an invalid file is rejected and the hierarchy is not created", async ({
    page,
  }) => {
    await goToCreatePage(page);
    const name = `cc-cat-${randAlpha(6)}`;
    created.push(name);
    await page.locator('input[name="name"]').fill(name);
    await attachFile(
      page,
      "invalid.ndjson",
      Buffer.from("this is not valid json\n"),
    );
    const createResponse = page.waitForResponse(
      (r) =>
        r.request().method() === "POST" && /\/api\/megamenus$/.test(r.url()),
      { timeout: 30000 },
    );
    await clickCreate(page);

    expect((await createResponse).status()).toBe(400);
    await page.waitForTimeout(1500);
    await expect(page).toHaveURL(/_create|\/create/);
  });

  test("CAT-C-10 Validate that uploading an invalid file shows a validation error", async ({
    page,
  }) => {
    // App bug: on API 400 the RTK `unwrap()` throws before `handleInvalidFile` runs,
    // so neither the validation text nor the error toast is shown.
    test.fixme();
    await goToCreatePage(page);
    const name = `cc-cat-${randAlpha(6)}`;
    created.push(name);
    await page.locator('input[name="name"]').fill(name);
    await attachFile(
      page,
      "invalid.ndjson",
      Buffer.from("this is not valid json\n"),
    );
    await clickCreate(page);

    await expect(
      page.getByText(/did not pass validation/i).first(),
    ).toBeVisible({ timeout: 30000 });
    await expect(
      page.getByText(/create megamenu.*failed/i).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("CAT-C-11 Validate that the user is able to create a new Category Hierarchy", async ({
    page,
  }) => {
    await goToCreatePage(page);
    const name = `cc-cat-${randAlpha(6)}`;
    created.push(name);
    await page.locator('input[name="name"]').fill(name);
    await attachFile(page, "categories.ndjson", validNdjson());
    await clickCreate(page);

    await expect(
      page.getByText(/create megamenu.*completed/i).first(),
    ).toBeVisible({ timeout: 30000 });
    await page.waitForURL((u) => !/_create|\/create/.test(u.toString()), {
      timeout: 20000,
    });

    await goToCategories(page);
    await page
      .getByRole("textbox", { name: /search/i })
      .first()
      .fill(name);
    await page.waitForTimeout(1000);
    await expect(
      categoryRows(page).filter({
        has: page.getByRole("gridcell", { name, exact: true }),
      }),
    ).toHaveCount(1, { timeout: 10000 });
  });
});
