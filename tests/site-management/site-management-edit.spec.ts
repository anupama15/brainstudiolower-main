import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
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

// ─── Site Management — Edit ───────────────────────────────────────────────────

/** Opens the Edit Site page by clicking the first site name in the table. */
async function goToEditPage(page: Page) {
  const firstSiteNameCell = page
    .getByRole("row")
    .nth(1)
    .getByRole("gridcell")
    .first();
  await expect(firstSiteNameCell).toBeVisible({ timeout: 15000 });

  const urlBefore = page.url();
  await firstSiteNameCell.click();

  await page.waitForFunction(
    (before) => window.location.href !== before,
    urlBefore,
    { timeout: 15000 },
  );
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect(page.getByText(/edit site/i).first()).toBeVisible({
    timeout: 10000,
  });
}

test.describe("Site Management — Edit", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToSiteManagement(page);
  });

  test("36.Validate that the user is able to click on site Name to open the Edit Site page", async ({
    page,
  }) => {
    // Click the site name cell in the first data row (nth(0) is the header row)
    const firstSiteNameCell = page
      .getByRole("row")
      .nth(1)
      .getByRole("gridcell")
      .first();

    await expect(firstSiteNameCell).toBeVisible({ timeout: 15000 });

    // Record the URL before clicking
    const urlBefore = page.url();
    await firstSiteNameCell.click();

    // Wait for navigation away from the list page
    await page.waitForFunction(
      (before) => window.location.href !== before,
      urlBefore,
      { timeout: 15000 },
    );
    await page.waitForLoadState("networkidle").catch(() => {});

    // "Edit Site" heading should be visible
    await expect(page.getByText(/edit site/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test('37.Validate that the user is able to click on "..." -> Edit to open the Edit Site page', async ({
    page,
  }) => {
    // Open the first data row's "..." action menu and click "Edit"
    const firstRow = page.getByRole("row").nth(1);
    await expect(firstRow).toBeVisible({ timeout: 15000 });
    await firstRow.hover();

    await firstRow.getByLabel("More options").click();
    await page.getByRole("menuitem", { name: "Edit" }).click();

    await page.waitForLoadState("networkidle").catch(() => {});

    // "Edit Site" heading should be visible
    await expect(page.getByText(/edit site/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("38.Validate that the user is able to see list of fields below after going to Merchandising -> Site Management -> Edit page", async ({
    page,
  }) => {
    await goToEditPage(page);

    // 1. "Edit Site" header
    await expect(page.getByText(/edit site/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 2. "i" tooltip with Sites tooltip text
    const SITE_TOOLTIP =
      "Sites define a group of products, which can be the entire or filtered version of the catalog.";
    const infoIcon = page.locator(`[aria-label="${SITE_TOOLTIP}"]`).first();
    await expect(infoIcon).toBeVisible({ timeout: 10000 });
    await infoIcon.hover();
    await expect(page.getByRole("tooltip")).toContainText(SITE_TOOLTIP, {
      timeout: 5000,
    });

    // 3. CANCEL button
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 4. SAVE button
    await expect(
      page.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 5. SITE NAME section
    await expect(page.getByText(/^site name$/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(
      page
        .getByText(/the site name must exactly match the site filter/i)
        .first(),
    ).toBeVisible({ timeout: 5000 });
    // Input field has an existing site name value and "Edit a site name" label
    const siteNameInput = page
      .getByLabel(/edit a site name/i)
      .or(page.getByPlaceholder(/edit a site name/i))
      .first();
    await expect(siteNameInput).toBeVisible({ timeout: 5000 });
    await expect(siteNameInput).not.toHaveValue("");

    // 6. SITE FILTERS section
    await expect(page.getByText(/^site filters$/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(
      page
        .getByText(
          /write out the attributes that will comprise of your prefilter/i,
        )
        .first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByPlaceholder(/write query to add filter/i).first(),
    ).toBeVisible({ timeout: 5000 });

    // 7. CLEAR ALL button
    await expect(
      page.getByRole("button", { name: /^clear all$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("40.Validate that the user can open existing Site, edit Site and click on CANCEL btn to close Site without changes and WITH confirmation modal window", async ({
    page,
  }) => {
    await goToEditPage(page);

    // Edit the Site Filters field to make a change
    const filtersInput = page
      .getByPlaceholder(/write query to add filter/i)
      .first();
    await expect(filtersInput).toBeVisible({ timeout: 5000 });
    await filtersInput.pressSequentially(' OR brands: ANY("ARMANI")', {
      delay: 20,
    });

    // Click CANCEL
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    // Confirmation modal should appear with correct content
    await expect(
      page.getByText(/you have made some changes/i).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page
        .getByText(/do you want to discard all the changes you have made/i)
        .first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByText(/this cannot be reversed/i).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("button", { name: /^discard changes$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test('43.Validate that the user can open existing Site, do not make any changes, click on SAVE button - Task "Update site" completed! message appears', async ({
    page,
  }) => {
    await goToEditPage(page);

    // Make a minimal change (append one letter to the site name) to mark the
    // form dirty, then revert so the saved name stays unchanged
    const siteNameInput = page
      .getByLabel(/edit a site name/i)
      .or(page.getByPlaceholder(/edit a site name/i))
      .first();
    await expect(siteNameInput).toBeVisible({ timeout: 5000 });
    const originalName = await siteNameInput.inputValue();
    await siteNameInput.fill(`${originalName}a`);
    await siteNameInput.fill(originalName);

    // Click SAVE
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();

    // Verify success toast
    await expect(
      page
        .getByText(/task.*update site.*completed|update site.*completed/i)
        .first(),
    ).toBeVisible({ timeout: 15000 });
  });

  test('44.Validate that the user can open existing Site, make some changes, click on SAVE button - changes are saved (persist after re-open) and Task "Update site" completed! message appears', async ({
    page,
  }) => {
    await goToEditPage(page);

    const filtersInput = page
      .getByPlaceholder(/write query to add filter/i)
      .first();
    await expect(filtersInput).toBeVisible({ timeout: 5000 });

    // Capture the original filters so we can restore them afterwards
    const originalFilters = await filtersInput.inputValue();
    const newFilters = 'brands: ANY("ARMANI")';

    // Make a change in the Site Filters field
    await filtersInput.fill(newFilters);

    // Click SAVE
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();

    // 2. Verify success toast
    await expect(
      page
        .getByText(/task.*update site.*completed|update site.*completed/i)
        .first(),
    ).toBeVisible({ timeout: 15000 });

    // 1. Re-open the Site and validate the change was applied
    await goToSiteManagement(page);
    await goToEditPage(page);
    const reopenedFilters = page
      .getByPlaceholder(/write query to add filter/i)
      .first();
    await expect(reopenedFilters).toBeVisible({ timeout: 5000 });
    await expect(reopenedFilters).toHaveValue(newFilters, { timeout: 5000 });

    // Restore the original filters to keep the test data clean
    await reopenedFilters.fill(originalFilters);
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await expect(
      page
        .getByText(/task.*update site.*completed|update site.*completed/i)
        .first(),
    ).toBeVisible({ timeout: 15000 });
  });

  test("45.Validate that the CLEAR ALL button is disabled when the field is empty in Site Filters section on Edit Site page", async ({
    page,
  }) => {
    await goToEditPage(page);

    // Clear the Site Filters field
    const filtersInput = page
      .getByPlaceholder(/write query to add filter/i)
      .first();
    await expect(filtersInput).toBeVisible({ timeout: 5000 });
    await filtersInput.fill("");

    // Click outside the field to trigger blur
    await page
      .getByText(/^site name$/i)
      .first()
      .click();

    // CLEAR ALL button should be disabled when the field is empty
    await expect(
      page.getByRole("button", { name: /^clear all$/i }).first(),
    ).toBeDisabled({ timeout: 5000 });
  });

  test("46.Validate that the user is able to see Write query to add filter... text in the field when the field is empty on Edit Site page", async ({
    page,
  }) => {
    await goToEditPage(page);

    // Clear the Site Filters field
    const filtersInput = page
      .getByPlaceholder(/write query to add filter/i)
      .first();
    await expect(filtersInput).toBeVisible({ timeout: 5000 });
    await filtersInput.fill("");

    // Placeholder text should be visible when the field is empty
    await expect(filtersInput).toHaveValue("");
    await expect(filtersInput).toBeVisible({ timeout: 5000 });
  });

  test('50.Validate that Site Name can\'t exceed 80 characters, field is highlighted in red, warning message "Must not exceed 80 characters" appears (eg. 81-character value)', async ({
    page,
  }) => {
    await goToEditPage(page);

    // Enter an 81-character name (exceeds the 80-char limit)
    const tooLongName =
      "123456789012345678901234567890123456789012345678901234567890123456789012345678901";
    const nameInput = page
      .getByLabel(/edit a site name/i)
      .or(page.getByPlaceholder(/edit a site name/i))
      .first();
    await nameInput.fill(tooLongName);

    // Click outside the field to trigger validation
    await page
      .getByText(/^site filters$/i)
      .first()
      .click();

    // Verify error message "Must not exceed 80 characters" is visible
    await expect(
      page.getByText(/must not exceed 80 characters/i).first(),
    ).toBeVisible({ timeout: 10000 });

    // Verify the name input has error state (red highlight)
    await expect(nameInput)
      .toHaveAttribute("aria-invalid", "true", { timeout: 5000 })
      .catch(async () => {
        await expect(page.locator(".Mui-error").first()).toBeVisible({
          timeout: 5000,
        });
      });
  });

  test('51.Validate that the user is able to see and click on "X" btn in Site Name field after entering values', async ({
    page,
  }) => {
    await goToEditPage(page);

    const nameInput = page
      .getByLabel(/edit a site name/i)
      .or(page.getByPlaceholder(/edit a site name/i))
      .first();
    await expect(nameInput).toBeVisible({ timeout: 5000 });

    // Enter a value into the Site Name field
    await nameInput.fill("test-site-edit");
    await expect(nameInput).toHaveValue("test-site-edit");

    // The X (clear) button must become visible after entering a value
    const clearXBtn = page.getByRole("button", { name: /clear site name/i });
    await expect(clearXBtn).toBeVisible({ timeout: 5000 });

    // Click the X button
    await clearXBtn.click();
    await page.waitForTimeout(300);

    // The field must be cleared
    await expect(nameInput).toHaveValue("", { timeout: 5000 });

    // The X button must disappear once the field is empty
    await expect(clearXBtn).toHaveCount(0, { timeout: 3000 });
  });

  test('52.Validate that the user is NOT able to see "X" btn in Site Name field when the field is empty', async ({
    page,
  }) => {
    await goToEditPage(page);

    // Clear the Site Name field
    const nameInput = page
      .getByLabel(/edit a site name/i)
      .or(page.getByPlaceholder(/edit a site name/i))
      .first();
    await expect(nameInput).toBeVisible({ timeout: 5000 });
    await nameInput.fill("");

    // The "X" (Clear site name) button should NOT be visible when empty
    await expect(
      page.getByRole("button", { name: /clear site name/i }),
    ).toHaveCount(0, { timeout: 5000 });
  });
});
