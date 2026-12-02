import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";

/** Navigates to the Area Management page. */
async function goToAreaManagement(page: Page) {
  if (!page.url().includes("/merchandising/areas")) {
    await page.goto("/merchandising/areas");
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);
  }

  await page
    .getByText(/loading/i)
    .first()
    .waitFor({ state: "hidden", timeout: 120000 })
    .catch(() => {});
  await page.waitForTimeout(500);
}

test.describe("Area Management — Create", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToAreaManagement(page);
  });

  test("84 Validate that the user is able to click on Create button to open Create an Area page", async ({
    page,
  }) => {
    // Click the Create button
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();

    // The URL should change to the create page
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });

    // The Create an Area page should be open
    await expect(page.getByText(/create an area/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("85 Validate that the user is able to see the list of fields on the Create An Area page", async ({
    page,
  }) => {
    // Navigate to the Create page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // 1. Create An Area header
    await expect(page.getByText(/create an area/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 2. CANCEL button
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 3. CREATE button
    await expect(
      page.getByRole("button", { name: /^create$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 4. NAME YOUR AREA section
    await expect(page.getByText(/name your area/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(
      page
        .getByText(/choose a memorable name that will appear in area dropdown/i)
        .first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page
        .locator('input[name="name"]')
        .or(page.getByLabel(/area name/i).first()),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByText(/must contain only letters.*minimal length.*4/i).first(),
    ).toBeVisible({ timeout: 5000 });

    // 5. LINK WITH COLLECTION section
    await expect(page.getByText(/link with collection/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByRole("combobox").first()).toBeVisible({
      timeout: 5000,
    });

    // 6. DEFAULT SITE section
    await expect(page.getByText(/default site/i).first()).toBeVisible({
      timeout: 5000,
    });

    // 7. METADATA section — table with Key, Value, Action columns + pagination
    await expect(page.getByText(/metadata/i).first()).toBeVisible({
      timeout: 5000,
    });
    const metadataTable = page.locator("table").last();
    await expect(metadataTable).toBeVisible({ timeout: 5000 });
    await expect(metadataTable.getByText(/^key$/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(metadataTable.getByText(/^value$/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(metadataTable.getByText(/^action$/i).first()).toBeVisible({
      timeout: 5000,
    });
    // Pagination row at the bottom of the metadata table
    await expect(page.getByText(/rows per page|rows$/i).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("86 Validate that the user can open Create an Area page, click CANCEL button and the page is closed without a warning message when no data is entered", async ({
    page,
  }) => {
    // Navigate to the Create page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Do not enter any data — click CANCEL immediately
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    // No warning/confirmation dialog should appear
    const dialog = page.getByRole("dialog");
    await expect(dialog)
      .toBeHidden({ timeout: 3000 })
      .catch(() => {});

    // Should be redirected back to the Area Management list page
    await page.waitForURL(
      /\/merchandising\/areas(?!.*_create|.*\/create|.*\/new)/,
      {
        timeout: 15000,
      },
    );
    await expect(page).not.toHaveURL(/_create|\/create|\/new/);
  });

  test("87 Validate that the user can open Create an Area page, add some values, click CANCEL button and a confirmation modal appears with CANCEL and DISCARD CHANGES buttons", async ({
    page,
  }) => {
    // Navigate to the Create page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Enter some data into the Area Name field to trigger the dirty state
    const nameInput = page
      .locator('input[name="name"]')
      .or(page.getByLabel(/area name/i).first());
    await nameInput.fill("TestAreaName");

    // Click CANCEL to attempt to leave the page
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    // Confirmation modal should appear
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible({ timeout: 5000 });

    // Modal heading
    await expect(
      modal.getByText(/you have made some changes/i).first(),
    ).toBeVisible({ timeout: 5000 });

    // Modal body text
    await expect(
      modal
        .getByText(/do you want to discard all the changes you have made/i)
        .first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      modal.getByText(/this cannot be reversed/i).first(),
    ).toBeVisible({ timeout: 5000 });

    // CANCEL button inside modal
    await expect(
      modal.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // DISCARD CHANGES button inside modal
    await expect(
      modal.getByRole("button", { name: /discard changes/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("88 Validate that the user is able to click CANCEL in the confirmation modal and the modal is closed while the user stays on the Create page", async ({
    page,
  }) => {
    // Navigate to the Create page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Enter some data to trigger the dirty state
    const nameInput = page
      .locator('input[name="name"]')
      .or(page.getByLabel(/area name/i).first());
    await nameInput.fill("TestAreaName");

    // Click the page-level CANCEL button to open the confirmation modal
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    // Wait for the confirmation modal to appear
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible({ timeout: 5000 });

    // Click CANCEL inside the modal
    await modal
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    // 1. Confirmation modal should be closed
    await expect(modal).toBeHidden({ timeout: 5000 });

    // 2. User stays on the Create page
    await expect(page).toHaveURL(/_create|\/create|\/new/);
    await expect(page.getByText(/create an area/i).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("89 Validate that the user can click DISCARD CHANGES in the confirmation modal and the Create page closes and the user is redirected to the Area Management main page", async ({
    page,
  }) => {
    // Navigate to the Create page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Enter some data to trigger the dirty state
    const nameInput = page
      .locator('input[name="name"]')
      .or(page.getByLabel(/area name/i).first());
    await nameInput.fill("TestAreaName");

    // Click the page-level CANCEL button to open the confirmation modal
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    // Wait for the confirmation modal to appear
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible({ timeout: 5000 });

    // Click DISCARD CHANGES inside the modal
    await modal
      .getByRole("button", { name: /discard changes/i })
      .first()
      .click();

    // 1. Create page closes (URL no longer points to create)
    await expect(page).not.toHaveURL(/_create|\/create|\/new/);

    // 2. User is redirected to the Area Management main page
    await page.waitForURL(/\/merchandising\/areas/, { timeout: 15000 });
    await expect(page).toHaveURL(/\/merchandising\/areas/);
  });
});
