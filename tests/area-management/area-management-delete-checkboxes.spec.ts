import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";

// Collection used when creating temporary areas
const CREATE_AREA_COLLECTION =
  process.env.TEST_ENV === "upper" ? "productionproduct" : "productsClothing";

/** Generates a unique shared prefix (digits → letters a–j). */
function uniquePrefix(): string {
  const ts = Date.now()
    .toString()
    .split("")
    .map((d) => String.fromCharCode(97 + parseInt(d)))
    .join("");
  return `ccdelcbs${ts}`;
}

/** Creates a new area with the given name. */
async function createArea(page: Page, areaName: string) {
  await page
    .getByRole("link", { name: /^create$/i })
    .or(page.getByRole("button", { name: /^create$/i }))
    .first()
    .click();
  await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);

  await page
    .locator('input[name="name"]')
    .or(page.getByLabel(/^name/i).first())
    .first()
    .fill(areaName);
  await page.waitForTimeout(200);

  await page.getByRole("combobox").first().click();
  await page.waitForTimeout(400);
  await page.keyboard.type(CREATE_AREA_COLLECTION);
  await page.waitForTimeout(600);
  const collectionOption = page.getByRole("option", {
    name: CREATE_AREA_COLLECTION,
    exact: true,
  });
  await collectionOption.waitFor({ state: "visible", timeout: 10000 });
  await collectionOption.click();
  await page.waitForTimeout(300);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Re-authenticates to get a fresh session so write controls (checkboxes) become enabled. */
async function reAuthFresh(page: Page) {
  await page.context().clearCookies();
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  await page.goto("/");
  await page.waitForTimeout(1000);

  const loginBtn = page.getByRole("button", { name: /^login$/i });
  if (await loginBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await loginBtn.click();
    await page.waitForTimeout(1000);
  }

  await page.getByRole("textbox", { name: "Tenant" }).fill("gbiqa");
  await page.getByRole("textbox", { name: "Email" }).click();
  await page
    .getByRole("textbox", { name: "Email" })
    .fill(process.env.LOWER_USERNAME || process.env.TEST_EMAIL || "");
  await page.getByRole("button", { name: "Login" }).click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);
  await page
    .getByRole("textbox", { name: "Password" })
    .fill(process.env.LOWER_PASSWORD || process.env.TEST_PASSWORD || "");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .waitForURL("**/merchandising**", { timeout: 60000 })
    .catch(async () => {
      await page.waitForLoadState("networkidle").catch(() => {});
      if (!page.url().includes("merchandising")) {
        await page.goto("/merchandising/areas");
        await page.waitForLoadState("networkidle").catch(() => {});
      }
    });
  if (!page.url().includes("/merchandising/areas")) {
    await page.goto("/merchandising/areas");
    await page.waitForLoadState("networkidle").catch(() => {});
  }
  await page
    .getByText(/loading/i)
    .first()
    .waitFor({ state: "hidden", timeout: 90000 })
    .catch(() => {});
  await page.waitForTimeout(1000);
}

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

test.describe("Area Management — Delete via Checkboxes (all / >1)", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToAreaManagement(page);
  });

  test("78 Validate that the Delete Area pop-up window appears after clicking on DELETE button which appears after clicking on more than one checkbox (>1)", async ({
    page,
  }) => {
    // Enable "Only my areas" filter so only owned areas are shown
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Check the first two enabled row checkboxes
    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    await rows.nth(0).getByRole("checkbox").first().click();
    await page.waitForTimeout(300);
    await rows.nth(1).getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    // Toolbar DELETE button should appear — click it
    const deleteBtn = page.getByText(/^DELETE$/i).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    // Delete Area pop-up must appear
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Close without deleting
    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test("78.1 Validate that the Delete Area pop-up window appears after clicking on DELETE button which appears after clicking on Select All checkbox", async ({
    page,
  }) => {
    // Enable "Only my areas" filter so only owned areas are shown
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Click the "Select All" checkbox in the table header — nothing is deleted
    const selectAllCheckbox = page
      .locator("table thead tr")
      .getByRole("checkbox")
      .first();
    await expect(selectAllCheckbox).toBeVisible({ timeout: 10000 });
    await selectAllCheckbox.click();
    await page.waitForTimeout(300);

    // Toolbar DELETE button should appear — click it
    const deleteBtn = page.getByText(/^DELETE$/i).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    // Delete Area pop-up must appear
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Close without deleting
    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test("79 Validate that the Delete Area pop-up window has: Delete Area header, Are you sure text with area names, CANCEL btn, DELETE btn (checkboxes >1 flow)", async ({
    page,
  }) => {
    // Enable "Only my areas" filter so only owned areas are shown
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Read the names of the first two rows (2nd cell = Name column, after the checkbox cell)
    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const areaName1 = (
      (await rows.nth(0).locator("td").nth(1).textContent()) ?? ""
    ).trim();
    const areaName2 = (
      (await rows.nth(1).locator("td").nth(1).textContent()) ?? ""
    ).trim();

    // Check both row checkboxes
    await rows.nth(0).getByRole("checkbox").first().click();
    await page.waitForTimeout(300);
    await rows.nth(1).getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    // Click the toolbar DELETE button
    const deleteBtn = page.getByText(/^DELETE$/i).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // 1. "Delete Area" header
    await expect(dialog.getByText(/delete area/i).first()).toBeVisible({
      timeout: 5000,
    });

    // 2. "Are you sure you want to delete [AreaName1], [AreaName2]...?" text
    await expect(
      dialog
        .getByText(
          new RegExp(
            `are you sure you want to delete.*${areaName1}.*${areaName2}`,
            "i",
          ),
        )
        .first(),
    ).toBeVisible({ timeout: 5000 });

    // 3. CANCEL button
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 4. DELETE button
    await expect(
      dialog.getByRole("button", { name: /^delete$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // Close without deleting
    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test("80 Validate that the user is able to click on CANCEL btn and this Delete pop-up window will be closed (checkboxes >1 flow)", async ({
    page,
  }) => {
    // Enable "Only my areas" filter so only owned areas are shown
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Check the first two row checkboxes
    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    await rows.nth(0).getByRole("checkbox").first().click();
    await page.waitForTimeout(300);
    await rows.nth(1).getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    // Click the toolbar DELETE button
    const deleteBtn = page.getByText(/^DELETE$/i).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Click CANCEL — dialog must close
    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test("81 Validate that the user is able to click on DELETE btn and ALL selected Areas will be deleted (checkboxes >1 flow)", async ({
    page,
  }) => {
    test.setTimeout(300000);

    // Create two fresh areas with a shared prefix
    const prefix = uniquePrefix();
    const areaName1 = `${prefix}a`;
    const areaName2 = `${prefix}b`;

    await createArea(page, areaName1);
    await goToAreaManagement(page);
    await createArea(page, areaName2);

    // Re-auth so write controls (checkboxes) are enabled
    await reAuthFresh(page);
    await goToAreaManagement(page);

    // Enable "Only my areas" and filter to show only the two test areas
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(prefix);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // Check both row checkboxes by area name to avoid nth() pointing at the
    // selection-toolbar row that appears after the first click
    const row1 = page
      .locator("table tbody tr")
      .filter({ hasText: areaName1 })
      .first();
    const row2 = page
      .locator("table tbody tr")
      .filter({ hasText: areaName2 })
      .first();
    await expect(row1).toBeVisible({ timeout: 10000 });
    await expect(row2).toBeVisible({ timeout: 10000 });
    await row1.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);
    await row2.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    // Click the toolbar DELETE button
    const deleteBtn = page.getByText(/^DELETE$/i).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    // Confirm deletion in the dialog
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    // Dialog should close
    await expect(dialog).not.toBeVisible({ timeout: 10000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // Verify both areas are gone from the table
    for (const name of [areaName1, areaName2]) {
      await searchBox.fill(name);
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(800);
      await expect(
        page.locator("table tbody tr").filter({ hasText: name }),
      ).toHaveCount(0, { timeout: 10000 });
    }
  });

  test('82 Validate that the user is able to see Task "Remove area \\"[AreaName1]\\" completed!" and Task "Remove area \\"[AreaName2]\\" completed!" text after successful deletion (checkboxes >1 flow)', async ({
    page,
  }) => {
    test.setTimeout(300000);

    // Create two fresh areas with a shared prefix
    const prefix = uniquePrefix();
    const areaName1 = `${prefix}a`;
    const areaName2 = `${prefix}b`;

    await createArea(page, areaName1);
    await goToAreaManagement(page);
    await createArea(page, areaName2);

    // Re-auth so write controls (checkboxes) are enabled
    await reAuthFresh(page);
    await goToAreaManagement(page);

    // Enable "Only my areas" and filter to show only the two test areas
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(prefix);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // Check both row checkboxes by area name
    const row1 = page
      .locator("table tbody tr")
      .filter({ hasText: areaName1 })
      .first();
    const row2 = page
      .locator("table tbody tr")
      .filter({ hasText: areaName2 })
      .first();
    await expect(row1).toBeVisible({ timeout: 10000 });
    await expect(row2).toBeVisible({ timeout: 10000 });
    await row1.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);
    await row2.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    // Click the toolbar DELETE button and confirm
    const deleteBtn = page.getByText(/^DELETE$/i).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    // Toast notifications must appear for each deleted area
    await expect(
      page.getByText(new RegExp(`remove area.*${areaName1}.*completed`, "i")),
    ).toBeVisible({ timeout: 15000 });
    await expect(
      page.getByText(new RegExp(`remove area.*${areaName2}.*completed`, "i")),
    ).toBeVisible({ timeout: 15000 });
  });

  test("83 Validate that the user is NOT able to see all Deleted Areas in the table after deleting that Areas via several checkbox deletion", async ({
    page,
  }) => {
    test.setTimeout(300000);

    // Create two fresh areas with a shared prefix
    const prefix = uniquePrefix();
    const areaName1 = `${prefix}a`;
    const areaName2 = `${prefix}b`;

    await createArea(page, areaName1);
    await goToAreaManagement(page);
    await createArea(page, areaName2);

    // Re-auth so write controls (checkboxes) are enabled
    await reAuthFresh(page);
    await goToAreaManagement(page);

    // Enable "Only my areas" and filter to show only the two test areas
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(prefix);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // Check both row checkboxes by area name
    const row1 = page
      .locator("table tbody tr")
      .filter({ hasText: areaName1 })
      .first();
    const row2 = page
      .locator("table tbody tr")
      .filter({ hasText: areaName2 })
      .first();
    await expect(row1).toBeVisible({ timeout: 10000 });
    await expect(row2).toBeVisible({ timeout: 10000 });
    await row1.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);
    await row2.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    // Click the toolbar DELETE button and confirm
    const deleteBtn = page.getByText(/^DELETE$/i).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    await expect(dialog).not.toBeVisible({ timeout: 10000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // Re-search for each area and verify neither appears in the table
    for (const name of [areaName1, areaName2]) {
      await searchBox.fill(name);
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(800);
      await expect(
        page.locator("table tbody tr").filter({ hasText: name }),
      ).toHaveCount(0, { timeout: 10000 });
    }
  });
});
