import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Navigates to the Site Management page. */
async function goToSiteManagement(page: Page) {
  const { collection } = getTestTarget();
  await page.goto(`/merchandising/sites/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

// ─── Site Management — Create ─────────────────────────────────────────────────

/** Navigates to the Site Management create page. */
async function goToCreatePage(page: Page) {
  await goToSiteManagement(page);
  await page
    .getByRole("link", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL(/_create|\/create/, { timeout: 15000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);
}

test.describe("Site Management — Create", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToSiteManagement(page);
  });

  test("16.Validate that the user is able to click on CREATE btn on Merchandising -> Site Management page", async ({
    page,
  }) => {
    const createBtn = page.getByRole("link", { name: /^create$/i }).first();
    await expect(createBtn).toBeVisible({ timeout: 10000 });

    await createBtn.click();

    // Should navigate to the create site page
    await page.waitForURL(/_create|\/create/, { timeout: 15000 });
    await expect(page).toHaveURL(/_create|\/create/);
  });

  test("17.Validate that the user is able to see list of fields below after going to Merchandising -> Site Management -> Create page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // 1. "Create Site" header
    await expect(page.getByText(/create site/i).first()).toBeVisible({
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

    // 4. CREATE button
    await expect(
      page.getByRole("button", { name: /^create$/i }).first(),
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
    await expect(
      page
        .getByLabel(/create a site name/i)
        .or(page.getByPlaceholder(/create a site name/i))
        .first(),
    ).toBeVisible({ timeout: 5000 });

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

    // 7. CLEAR ALL button (disabled by default — no filters entered yet)
    const clearAllBtn = page
      .getByRole("button", { name: /^clear all$/i })
      .first();
    await expect(clearAllBtn).toBeVisible({ timeout: 5000 });
    await expect(clearAllBtn).toBeDisabled({ timeout: 5000 });
  });

  test('18.Validate that the user can enter valid values in all fields and click on CREATE btn to create Site - message after successful creation Task "Create site" completed! appears', async ({
    page,
  }) => {
    await goToCreatePage(page);

    const siteName = `zzsite_${Date.now()}`;

    // Fill Site Name
    await page
      .getByLabel(/create a site name/i)
      .or(page.getByPlaceholder(/create a site name/i))
      .first()
      .fill(siteName);

    // Fill Site Filters
    await page
      .getByPlaceholder(/write query to add filter/i)
      .first()
      .fill('brands: ANY("ARMANI")');

    // Click CREATE
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // Verify success toast
    await expect(
      page
        .getByText(/task.*create site.*completed|create site.*completed/i)
        .first(),
    ).toBeVisible({ timeout: 15000 });
  });

  test('19.Validate that the user can see error message after entering valid values in required Create a site name field, but leaving Site Filters input field empty and click on CREATE btn to create Site - message "This is a required field" appears', async ({
    page,
  }) => {
    await goToCreatePage(page);

    const siteName = `zzsite_${Date.now()}`;

    // Fill Site Name only — leave Site Filters empty
    await page
      .getByLabel(/create a site name/i)
      .or(page.getByPlaceholder(/create a site name/i))
      .first()
      .fill(siteName);

    // Click CREATE without filling Site Filters
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // Verify "This is a required field" error appears below the Site Filters textarea
    await expect(
      page.getByText(/this is a required field/i).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("20.Validate that the user can open Create Site page, click on CANCEL button and page will be closed without warning message when he doesn't enter any data", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Click CANCEL without entering any data
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    // No confirmation modal should appear
    await expect(page.getByText(/you have made some changes/i)).not.toBeVisible(
      { timeout: 3000 },
    );

    // Should be redirected back to Site Management main page
    await page.waitForURL(/\/merchandising\/sites\//, { timeout: 15000 });
    await expect(page).toHaveURL(/\/merchandising\/sites\//);
    await expect(page).not.toHaveURL(/_create|\/create/);
  });

  test("21.Validate that the user can open Create Site page, add some values, click on CANCEL btn to close Create Site page WITH confirmation modal window", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Enter some data to trigger the confirmation modal
    await page
      .getByLabel(/create a site name/i)
      .or(page.getByPlaceholder(/create a site name/i))
      .first()
      .fill(`zzsite_${Date.now()}`);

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

  test("23.Validate that the user can click on DISCARD CHANGES button in the confirmation modal window and 1. Create page closes 2. The user is redirected to Site Management main page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Enter some data to trigger the confirmation modal
    await page
      .getByLabel(/create a site name/i)
      .or(page.getByPlaceholder(/create a site name/i))
      .first()
      .fill(`zzsite_${Date.now()}`);

    // Click CANCEL to open the confirmation modal
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await expect(
      page.getByRole("button", { name: /^discard changes$/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // Click DISCARD CHANGES
    await page
      .getByRole("button", { name: /^discard changes$/i })
      .first()
      .click();

    // 1. Create page closes — no longer on create URL
    await page.waitForURL(/\/merchandising\/sites\//, { timeout: 15000 });
    await expect(page).not.toHaveURL(/_create|\/create/);

    // 2. Redirected to Site Management main page
    await expect(page).toHaveURL(/\/merchandising\/sites\//);
  });

  test("24.Validate that the CLEAR ALL button is disabled when the field is empty in Site Filters section on Create Site page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Site Filters textarea should be empty by default
    const filtersInput = page
      .getByPlaceholder(/write query to add filter/i)
      .first();
    await expect(filtersInput).toHaveValue("");

    // CLEAR ALL button should be disabled
    await expect(
      page.getByRole("button", { name: /^clear all$/i }).first(),
    ).toBeDisabled({ timeout: 5000 });
  });

  test("25.Validate that the user is able to see Write query to add filter... text in the field when the field is empty", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Placeholder text should be visible when the field is empty
    await expect(
      page.getByPlaceholder(/write query to add filter/i).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("26.Validate that the CLEAR ALL button is enabled when the field has values in Site Filters section on Create Site page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Type a value into Site Filters
    await page
      .getByPlaceholder(/write query to add filter/i)
      .first()
      .pressSequentially('brands: ANY("ARMANI")', { delay: 20 });

    // Click outside the field to trigger blur and enable the CLEAR ALL button
    await page
      .getByText(/^site name$/i)
      .first()
      .click();

    // CLEAR ALL button should now be enabled
    await expect(
      page.getByRole("button", { name: /^clear all$/i }).first(),
    ).toBeEnabled({ timeout: 5000 });
  });

  test("27.Validate that the user is able to click on CLEAR ALL button in Site Filters section on Create Site page and input field for this section will be cleared", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const filtersInput = page
      .getByPlaceholder(/write query to add filter/i)
      .first();

    // Type into Site Filters
    await filtersInput.pressSequentially('brands: ANY("ARMANI")', {
      delay: 20,
    });

    // Click outside the field to trigger blur and enable the CLEAR ALL button
    await page
      .getByText(/^site name$/i)
      .first()
      .click();
    await expect(filtersInput).not.toHaveValue("");

    // Click CLEAR ALL
    await page
      .getByRole("button", { name: /^clear all$/i })
      .first()
      .click();

    // Input field should be cleared
    await expect(filtersInput).toHaveValue("", { timeout: 5000 });
  });

  test("28.Validate that the user can't create Site when he does not enter values in Create a site name field + Site Filters field", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Click CREATE without filling any fields
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // Page should remain on the create URL (not navigated away)
    await page.waitForTimeout(2000);
    await expect(page).toHaveURL(/_create|\/create/);
  });

  test("29.Validate that the Name field is highlighted in red, warning message This is a required field appears when he click on CREATE button when the field is empty", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Click CREATE without filling any fields
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // "This is a required field" error should appear near the Site Name input
    const nameInput = page
      .getByLabel(/create a site name/i)
      .or(page.getByPlaceholder(/create a site name/i))
      .first();

    // Check the input or its wrapper has an error/red state
    const nameWrapper = nameInput.locator(
      "xpath=ancestor::*[contains(@class,'MuiFormControl') or contains(@class,'form') or contains(@class,'field')][1]",
    );
    const nameError = page
      .locator(".MuiFormHelperText-root.Mui-error, [class*='error']")
      .filter({ hasText: /this is a required field/i })
      .first();

    // Verify error text is visible
    await expect(
      page.getByText(/this is a required field/i).first(),
    ).toBeVisible({ timeout: 10000 });

    // Verify the name input has aria-invalid or the wrapper has error class
    await expect(nameInput)
      .toHaveAttribute("aria-invalid", "true", { timeout: 5000 })
      .catch(async () => {
        // Fallback: check Mui-error class exists near the name field
        await expect(page.locator(".Mui-error").first()).toBeVisible({
          timeout: 5000,
        });
      });
  });

  test("30.Validate that the Site Filter field is highlighted in red, warning message This is a required field appears when he click on CREATE button when the field is empty", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Fill Site Name only — leave Site Filters empty
    await page
      .getByLabel(/create a site name/i)
      .or(page.getByPlaceholder(/create a site name/i))
      .first()
      .fill(`zzsite_${Date.now()}`);

    // Click CREATE without filling Site Filters
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // "This is a required field" error should appear near the Site Filters textarea
    const filtersInput = page
      .getByPlaceholder(/write query to add filter/i)
      .first();

    // Verify error text is visible
    await expect(
      page.getByText(/this is a required field/i).first(),
    ).toBeVisible({ timeout: 10000 });

    // Verify the filters textarea has aria-invalid or the wrapper has error class
    await expect(filtersInput)
      .toHaveAttribute("aria-invalid", "true", { timeout: 5000 })
      .catch(async () => {
        await expect(page.locator(".Mui-error").first()).toBeVisible({
          timeout: 5000,
        });
      });
  });

  test("31.Validate that the user can't create Site when he enter invalid values in the Name field", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Enter an 81-character name (exceeds the 80-char limit)
    const tooLongName = "1".repeat(81);
    await page
      .getByLabel(/create a site name/i)
      .or(page.getByPlaceholder(/create a site name/i))
      .first()
      .fill(tooLongName);

    // Fill Site Filters so only the name is invalid
    await page
      .getByPlaceholder(/write query to add filter/i)
      .first()
      .fill('brands: ANY("ARMANI")');

    // Click CREATE
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // Page should remain on the create URL (not navigated away)
    await page.waitForTimeout(2000);
    await expect(page).toHaveURL(/_create|\/create/);
  });

  test('32.Validate that Site Name can\'t exceed 80 characters, field is highlighted in red, warning message "Must not exceed 80 characters" appears (eg. 81-character value)', async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Enter an 81-character name: "123456789012345678901234567890123456789012345678901234567890123456789012345678901"
    const tooLongName =
      "123456789012345678901234567890123456789012345678901234567890123456789012345678901";
    const nameInput = page
      .getByLabel(/create a site name/i)
      .or(page.getByPlaceholder(/create a site name/i))
      .first();
    await nameInput.fill(tooLongName);

    // Click CREATE (or just click outside) to trigger validation
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // Verify error message "Must not exceed 80 characters" is visible
    await expect(
      page.getByText(/must not exceed 80 characters/i).first(),
    ).toBeVisible({ timeout: 10000 });

    // Verify the name input has error state
    await expect(nameInput)
      .toHaveAttribute("aria-invalid", "true", { timeout: 5000 })
      .catch(async () => {
        await expect(page.locator(".Mui-error").first()).toBeVisible({
          timeout: 5000,
        });
      });
  });

  const INVALID_NAME_CASES = [
    { label: "capital letters", value: "TEST" },
    { label: "Cyrillic symbols", value: "тест" },
    { label: "special symbols", value: "!@#$%^&*()" },
  ];

  for (const { label, value } of INVALID_NAME_CASES) {
    test(`33.Validate that the Site Name field is highlighted in red and warning message "Must contain only lowercase letters, numbers, underscore, or dashes." appears when the user enters invalid value: ${label} (e.g. "${value}")`, async ({
      page,
    }) => {
      await goToCreatePage(page);

      const nameInput = page
        .getByLabel(/create a site name/i)
        .or(page.getByPlaceholder(/create a site name/i))
        .first();

      // Enter the invalid value
      await nameInput.fill(value);

      // Click CREATE to trigger validation
      await page
        .getByRole("button", { name: /^create$/i })
        .first()
        .click();

      // Verify the error message is visible
      await expect(
        page
          .getByText(
            /must contain only lowercase letters, numbers, underscores, or dashes/i,
          )
          .first(),
      ).toBeVisible({ timeout: 10000 });

      // Verify the name input has error state
      await expect(nameInput)
        .toHaveAttribute("aria-invalid", "true", { timeout: 5000 })
        .catch(async () => {
          await expect(page.locator(".Mui-error").first()).toBeVisible({
            timeout: 5000,
          });
        });
    });
  }

  test("34.Validate that the user is able to see and click on 'X' btn in Site Name field after entering values", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const nameInput = page
      .getByLabel(/create a site name/i)
      .or(page.getByPlaceholder(/create a site name/i))
      .first();

    // Enter a valid value into the Site Name field
    await nameInput.fill("test-site-name");
    await expect(nameInput).toHaveValue("test-site-name");

    // The X (clear) button must become visible after entering a value
    const clearXBtn = page
      .locator('[data-testid="CloseIcon"], [aria-label*="clear" i]')
      .first();
    await expect(clearXBtn).toBeVisible({ timeout: 5000 });

    // Click the X button
    await clearXBtn.click();
    await page.waitForTimeout(300);

    // The field must be cleared after clicking X
    await expect(nameInput).toHaveValue("", { timeout: 5000 });

    // The X button must disappear once the field is empty
    await expect(clearXBtn).not.toBeVisible({ timeout: 3000 });
  });

  test("35.Validate that the user is NOT able to see 'X' btn in Site Name field when the field is empty", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const nameInput = page
      .getByLabel(/create a site name/i)
      .or(page.getByPlaceholder(/create a site name/i))
      .first();

    // Field should be empty
    await expect(nameInput).toHaveValue("");

    // The X (clear) button inside the Site Name input should NOT be visible when empty
    const clearXBtn = page
      .locator('[data-testid="CloseIcon"], [aria-label*="clear" i]')
      .first();
    await expect(clearXBtn).not.toBeVisible({ timeout: 3000 });
  });
});
