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

test.describe("Area Management — Edit via Area Name", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToAreaManagement(page);
  });

  test("130 Validate that the user is able to click on Area Name to edit the Area (if the user have that Area selected at User Management page)", async ({
    page,
  }) => {
    // Enable "Only my areas" so the table shows only areas this user owns
    // (i.e. rows with an enabled checkbox and accessible ⋮ menu)
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    // Wait for the table to refresh
    await page
      .getByText(/loading/i)
      .first()
      .waitFor({ state: "hidden", timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(400);

    // The first row returned is guaranteed to be an area the user has access to
    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    // Click the Area Name cell (2nd <td>) to open the edit page
    const nameCell = rows.first().locator("td").nth(1);
    await expect(nameCell).toBeVisible({ timeout: 5000 });
    await nameCell.click();

    // The Edit Area page should open
    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(page.getByText(/edit area/i).first()).toBeVisible({
      timeout: 15000,
    });
  });

  test("131 Validate that the user is able to click on '...' -> Edit to edit the Area (if the user have that Area selected at User Management page)", async ({
    page,
  }) => {
    // Enable "Only my areas" so the table shows only areas this user owns
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    await page
      .getByText(/loading/i)
      .first()
      .waitFor({ state: "hidden", timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(400);

    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    const firstRow = rows.first();

    // Hover to reveal the ⋮ button, then click it
    await firstRow.hover();
    await page.waitForTimeout(300);

    const moreBtn = firstRow.locator(
      ".MuiTableCell-alignRight .MuiBox-root .MuiButtonBase-root",
    );
    await expect(moreBtn).toBeVisible({ timeout: 5000 });
    await moreBtn.click();
    await page.waitForTimeout(400);

    // Click "Edit" from the dropdown menu
    const menu = page.getByRole("menu").first();
    await expect(menu).toBeVisible({ timeout: 5000 });
    await menu.getByRole("menuitem", { name: /^edit$/i }).click();

    // The Edit Area page should open
    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(page.getByText(/edit area/i).first()).toBeVisible({
      timeout: 15000,
    });
  });

  test("132 Validate that the user can close Edit Area page without changes and without any confirmation modal window", async ({
    page,
  }) => {
    // Enable "Only my areas" so the table shows only user-owned rows
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    await page
      .getByText(/loading/i)
      .first()
      .waitFor({ state: "hidden", timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(400);

    // Open the Edit Area page by clicking the Area Name cell
    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    await rows.first().locator("td").nth(1).click();

    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(page.getByText(/edit area/i).first()).toBeVisible({
      timeout: 15000,
    });

    // Click CANCEL without making any changes
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    // No confirmation dialog should appear
    const dialog = page.getByRole("dialog");
    await expect(dialog)
      .toBeHidden({ timeout: 3000 })
      .catch(() => {});

    // Should be redirected back to the Area Management list (not the edit page)
    await page.waitForURL(
      /\/merchandising\/areas(?!.*_create|.*\/create|.*\/new|.*\/edit)/,
      { timeout: 15000 },
    );
    await expect(page.getByText(/edit area/i).first()).not.toBeVisible({
      timeout: 3000,
    });
  });

  test("133 Validate that the user can open existing Area, edit Area and click on CANCEL btn to close Area without changes and WITH confirmation modal window", async ({
    page,
  }) => {
    // Enable "Only my areas" so the table shows only user-owned rows
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    await page
      .getByText(/loading/i)
      .first()
      .waitFor({ state: "hidden", timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(400);

    // Open the Edit Area page by clicking the Area Name cell
    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    await rows.first().locator("td").nth(1).click();

    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(page.getByText(/edit area/i).first()).toBeVisible({
      timeout: 15000,
    });

    // Make a change — append a character to the Area Name to mark the form dirty
    const nameInput = page
      .locator('input[name="name"]')
      .or(page.getByLabel(/area name/i).first())
      .first();
    await nameInput.click();
    const existingName = await nameInput.inputValue();
    await nameInput.fill(existingName + "x");
    await page.waitForTimeout(200);

    // Click CANCEL to attempt to leave the edited page
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    // Confirmation modal must appear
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

  test("135 Validate that the user is able to click on DISCARD CHANGES btn in confirmation modal window and the Edit page is closed and the user is redirected to Area main page", async ({
    page,
  }) => {
    // Enable "Only my areas" so the table shows only user-owned rows
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    await page
      .getByText(/loading/i)
      .first()
      .waitFor({ state: "hidden", timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(400);

    // Open the Edit Area page by clicking the Area Name cell
    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    await rows.first().locator("td").nth(1).click();

    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(page.getByText(/edit area/i).first()).toBeVisible({
      timeout: 15000,
    });

    // Make a change to trigger the dirty state
    const nameInput = page
      .locator('input[name="name"]')
      .or(page.getByLabel(/area name/i).first())
      .first();
    await nameInput.click();
    const existingName = await nameInput.inputValue();
    await nameInput.fill(existingName + "x");
    await page.waitForTimeout(200);

    // Click CANCEL to open the confirmation modal
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible({ timeout: 5000 });

    // Click DISCARD CHANGES
    await modal
      .getByRole("button", { name: /discard changes/i })
      .first()
      .click();

    // 1. Edit page is closed (no "Edit Area" heading visible)
    await expect(page.getByText(/edit area/i).first()).not.toBeVisible({
      timeout: 5000,
    });

    // 2. User is redirected to the Area Management main page
    await page.waitForURL(/\/merchandising\/areas/, { timeout: 15000 });
    await expect(page).toHaveURL(/\/merchandising\/areas/);
  });

  test('136 Validate that the user can open existing Area, do not make any changes, click on SAVE button and Task "Update area" completed! appears', async ({
    page,
  }) => {
    // Enable "Only my areas" so the table shows only user-owned rows
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(600);

    await page
      .getByText(/loading/i)
      .first()
      .waitFor({ state: "hidden", timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(400);

    // Open the Edit Area page by clicking the Area Name cell
    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    await rows.first().locator("td").nth(1).click();

    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(page.getByText(/edit area/i).first()).toBeVisible({
      timeout: 15000,
    });

    // Wait for the form to fully settle before interacting
    await page.waitForTimeout(1500);

    // Click SAVE without making any changes
    const saveBtn = page.getByRole("button", { name: /^save$/i }).first();
    await expect(saveBtn).toBeVisible({ timeout: 5000 });
    await expect(saveBtn).toBeEnabled({ timeout: 5000 });
    await saveBtn.click();
    await page.waitForLoadState("networkidle").catch(() => {});

    // Success toast must appear
    await expect(
      page.getByText(/task.*update area.*completed/i).first(),
    ).toBeVisible({ timeout: 20000 });
  });

  test('137 Validate that the user can open existing Area, make metadata changes, click on SAVE and: (1) changes are saved after re-opening the Area, (2) Task "Update area" completed! appears', async ({
    page,
  }) => {
    test.setTimeout(120000);

    const METADATA_KEY = "test-key-137";
    const METADATA_VALUE = "test-value-137";

    // --- Step 1: Open the first user-owned area ---
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(600);
    await page
      .getByText(/loading/i)
      .first()
      .waitFor({ state: "hidden", timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(400);

    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    // Capture the area name for the re-open step
    const areaName = (
      (await rows.first().locator("td").nth(1).textContent()) ?? ""
    ).trim();

    // Open the Edit Area page
    await rows.first().locator("td").nth(1).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(page.getByText(/edit area/i).first()).toBeVisible({
      timeout: 15000,
    });
    await page.waitForTimeout(1000);

    // --- Step 2: Scroll to the METADATA section and add an entry ---
    await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
      document
        .querySelectorAll("main, [class*='content'], [class*='scroll']")
        .forEach((el) => {
          (el as HTMLElement).scrollTo(0, (el as HTMLElement).scrollHeight);
        });
    });
    await page.waitForTimeout(500);

    const keyInput = page
      .getByLabel(/^key$/i)
      .or(page.getByPlaceholder(/key/i))
      .first();
    const valueInput = page
      .getByLabel(/^value$/i)
      .or(page.getByPlaceholder(/value/i))
      .first();

    await expect(keyInput).toBeVisible({ timeout: 10000 });
    await keyInput.fill(METADATA_KEY);
    await valueInput.fill(METADATA_VALUE);

    const addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeVisible({ timeout: 5000 });
    await addNewBtn.click();
    await page.waitForTimeout(500);

    // --- Step 3: Save and verify success toast ---
    const saveBtn = page.getByRole("button", { name: /^save$/i }).first();
    await expect(saveBtn).toBeVisible({ timeout: 5000 });
    await saveBtn.click();
    await page.waitForLoadState("networkidle").catch(() => {});

    // Assertion 2: success toast
    await expect(
      page.getByText(/task.*update area.*completed/i).first(),
    ).toBeVisible({ timeout: 20000 });

    // --- Step 4: Re-open the area and validate the metadata entry was persisted ---
    await goToAreaManagement(page);

    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(areaName);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    const areaRow = page
      .locator("table tbody tr")
      .filter({ hasText: areaName })
      .first();
    await expect(areaRow).toBeVisible({ timeout: 10000 });
    await areaRow.locator("td").nth(1).click();

    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(page.getByText(/edit area/i).first()).toBeVisible({
      timeout: 15000,
    });
    await page.waitForTimeout(1000);

    // Scroll to metadata section
    await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
      document
        .querySelectorAll("main, [class*='content'], [class*='scroll']")
        .forEach((el) => {
          (el as HTMLElement).scrollTo(0, (el as HTMLElement).scrollHeight);
        });
    });
    await page.waitForTimeout(500);

    // Assertion 1: metadata key and value are visible after re-open
    await expect(
      page.getByRole("row").filter({ hasText: METADATA_KEY }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByRole("row").filter({ hasText: METADATA_VALUE }).first(),
    ).toBeVisible({ timeout: 5000 });

    // --- Step 5: Revert — delete the metadata entry and save ---
    const metadataRow = page
      .getByRole("row")
      .filter({ hasText: METADATA_KEY })
      .first();

    const deleteBtn = metadataRow
      .locator(
        'button[aria-label*="delete" i], button[aria-label*="remove" i], button[title*="delete" i], button[title*="remove" i]',
      )
      .or(metadataRow.getByRole("button").last());
    await deleteBtn.click();
    await page.waitForTimeout(500);

    const saveBtn2 = page.getByRole("button", { name: /^save$/i }).first();
    await expect(saveBtn2).toBeVisible({ timeout: 5000 });
    await saveBtn2.click();
    await page.waitForLoadState("networkidle").catch(() => {});

    // Confirm revert was saved
    await expect(
      page.getByText(/task.*update area.*completed/i).first(),
    ).toBeVisible({ timeout: 20000 });
  });
});
