import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Navigates to the Site Management page. */
async function goToSiteManagement(page: Page) {
  const { collection } = getTestTarget();
  await page.goto(`/merchandising/sites/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Apply the collection via the top-bar picker if the data rows haven't loaded yet
  if (
    !(await page
      .getByRole("row")
      .nth(1)
      .isVisible()
      .catch(() => false))
  ) {
    await page
      .getByRole("button", { name: /Collection/i })
      .first()
      .click();
    await page.getByRole("textbox", { name: "Search" }).fill(collection);
    await page.waitForTimeout(300);
    await page
      .getByRole("menuitem", { name: new RegExp(collection, "i") })
      .first()
      .click();
    await page
      .getByRole("row")
      .nth(1)
      .waitFor({ timeout: 30000 })
      .catch(() => {});
    await page.waitForTimeout(500);
  }
}

/** Returns a unique lowercase site name (letters/digits/underscore only). */
function uniqueSiteName(): string {
  return `zzdel_${Date.now()}`;
}

/** Opens the create page, fills name + filters, saves, and returns to the list. */
async function createSite(page: Page, name: string): Promise<void> {
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create|\/create/, { timeout: 15000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);

  const nameInput = page
    .getByLabel(/create a site name/i)
    .or(page.locator('input[name="name"]'))
    .first();
  await nameInput.fill(name);
  await page.waitForTimeout(200);

  await page
    .getByPlaceholder(/write query to add filter/i)
    .first()
    .fill('brands: ANY("ARMANI")');
  await page.waitForTimeout(200);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL(
    (u) => !/_create/.test(u.toString()) && !/\/create/.test(u.toString()),
    { timeout: 20000 },
  );
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Searches for a site by name and returns its (first) table row. */
function siteRow(page: Page, name: string): Locator {
  return page.getByRole("row").filter({ hasText: name }).first();
}

/** Searches for a site by name in the Search box. */
async function searchSite(page: Page, name: string): Promise<void> {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
}

/** Opens the "..." → Delete confirmation modal for the given site. */
async function openDeleteModal(page: Page, name: string): Promise<void> {
  await searchSite(page, name);
  const row = siteRow(page, name);
  await expect(row).toBeVisible({ timeout: 10000 });
  await row.hover();
  await row.getByLabel("More options").click();
  await page.getByRole("menuitem", { name: /^delete$/i }).click();
}

// ─── Site Management — Delete ──────────────────────────────────────────────────

test.describe("Site Management — Delete", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await goToSiteManagement(page);
  });

  test('53.Validate that the user is able to see Delete btn after clicking on "..."', async ({
    page,
  }) => {
    // Open the first data row's "..." action menu (nth(0) is the header row)
    const firstRow = page.getByRole("row").nth(1);
    await expect(firstRow).toBeVisible({ timeout: 15000 });
    await firstRow.hover();

    await firstRow.getByLabel("More options").click();

    // The "Delete" button should be visible in the menu
    await expect(page.getByRole("menuitem", { name: /^delete$/i })).toBeVisible(
      { timeout: 5000 },
    );
  });

  test("54.Validate that the Delete Site pop-up window appears after clicking on Delete btn", async ({
    page,
  }) => {
    const name = uniqueSiteName();
    await createSite(page, name);

    await openDeleteModal(page, name);

    // The Delete Site confirmation pop-up should appear
    await expect(page.getByText(/delete site/i).first()).toBeVisible({
      timeout: 10000,
    });

    // Clean up: close the modal
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await openDeleteModal(page, name);
    await page
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
  });

  test("55.Validate that the Delete Site pop-up window has: Delete Site header, Are you sure you want to delete [siteName]? text, CANCEL btn, DELETE btn", async ({
    page,
  }) => {
    const name = uniqueSiteName();
    await createSite(page, name);

    await openDeleteModal(page, name);

    // 1. Delete Site header
    await expect(page.getByText(/delete site/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 2. "Are you sure you want to delete [siteName]?" text
    await expect(
      page.getByText(
        new RegExp(`are you sure you want to delete.*${name}`, "i"),
      ),
    ).toBeVisible({ timeout: 5000 });

    // 3. CANCEL button
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 4. DELETE button
    await expect(
      page.getByRole("button", { name: /^delete$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // Clean up: delete the throwaway site
    await page
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
  });

  test("56.Validate that the user is able to click on CANCEL btn and this Delete pop-up window will be closed", async ({
    page,
  }) => {
    const name = uniqueSiteName();
    await createSite(page, name);

    await openDeleteModal(page, name);
    await expect(page.getByText(/delete site/i).first()).toBeVisible({
      timeout: 10000,
    });

    // Click CANCEL
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    // The pop-up should be closed
    await expect(page.getByText(/delete site/i)).toHaveCount(0, {
      timeout: 5000,
    });

    // Clean up: delete the throwaway site
    await openDeleteModal(page, name);
    await page
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
  });

  test("57.Validate that the user is able to click on DELETE btn and this site will be deleted", async ({
    page,
  }) => {
    const name = uniqueSiteName();
    await createSite(page, name);

    await openDeleteModal(page, name);

    // Click DELETE
    await page
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});

    // The confirmation pop-up should be closed
    await expect(page.getByText(/delete site/i)).toHaveCount(0, {
      timeout: 10000,
    });
  });

  test('58.Validate that the user is able to see Task "Remove site [siteName]" completed! text after successful deletion', async ({
    page,
  }) => {
    const name = uniqueSiteName();
    await createSite(page, name);

    await openDeleteModal(page, name);
    await page
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    // Success toast: Task "Remove site [siteName]" completed!
    await expect(
      page
        .getByText(new RegExp(`remove site\\s+${name}.*completed`, "i"))
        .first(),
    ).toBeVisible({ timeout: 15000 });
  });

  test("59.Validate that the user is NOT able to see Deleted Site in the table", async ({
    page,
  }) => {
    const name = uniqueSiteName();
    await createSite(page, name);

    await openDeleteModal(page, name);
    await page
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Search for the deleted site — it should no longer be in the table
    await searchSite(page, name);
    await expect(
      page.locator("table tbody tr").filter({ hasText: name }),
    ).toHaveCount(0, { timeout: 10000 });
  });
});
