import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

// Collection used when creating a temporary area (same as marcinautomation)
const CREATE_AREA_COLLECTION =
  process.env.TEST_ENV === "upper" ? "productionproduct" : "productsClothing";

/** Generates a unique all-letter area name (digits → letters a–j). */
function uniqueAreaName(): string {
  const ts = Date.now()
    .toString()
    .split("")
    .map((d) => String.fromCharCode(97 + parseInt(d)))
    .join("");
  return `ccdel${ts}`;
}

/** Navigates to the Area Management page. */
async function goToAreaManagement(page: Page) {
  await page.goto("/merchandising/areas");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Wait for the table to be ready
  await page
    .getByText(/^loading$/i)
    .first()
    .waitFor({ state: "hidden", timeout: 20000 })
    .catch(() => {});
  await page.waitForTimeout(500);
}

/** Creates a new area with the given name and navigates back to Area Management. */
async function createArea(page: Page, areaName: string) {
  await page
    .getByRole("link", { name: /^create$/i })
    .or(page.getByRole("button", { name: /^create$/i }))
    .first()
    .click();
  await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);

  // Fill the Name field
  await page
    .locator('input[name="name"]')
    .or(page.getByLabel(/^name/i).first())
    .first()
    .fill(areaName);
  await page.waitForTimeout(200);

  // Select the Collection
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

  // Submit
  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/**
 * Write controls (⋮ menu) are disabled until a fresh Auth0 session is
 * established. Clear all cookies + storage and log in again so the controls
 * become enabled for the newly-created area.
 */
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
  await page.waitForURL("**/merchandising**", { timeout: 30000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Searches for the given area, opens its "..." menu, and clicks Delete.
 *  Returns the open dialog locator. */
async function openDeleteDialog(page: Page, area: string) {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(area);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);

  const areaRow = page
    .locator("table tbody tr")
    .filter({ hasText: area })
    .first();
  await expect(areaRow).toBeVisible({ timeout: 10000 });

  await areaRow.hover();
  await page.waitForTimeout(300);

  const moreBtn = areaRow.locator(
    ".MuiTableCell-alignRight .MuiBox-root .MuiButtonBase-root",
  );
  await expect(moreBtn).toBeVisible({ timeout: 5000 });
  await expect(moreBtn).toBeEnabled({ timeout: 15000 });
  await moreBtn.click();
  await page.waitForTimeout(400);

  const menu = page.getByRole("menu").first();
  await expect(menu).toBeVisible({ timeout: 5000 });

  const deleteItem = menu.getByRole("menuitem", { name: /^delete$/i });
  await expect(deleteItem).toBeVisible({ timeout: 5000 });
  await deleteItem.click();
  await page.waitForTimeout(500);

  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible({ timeout: 10000 });
  return dialog;
}

test.describe("Area Management — Delete", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToAreaManagement(page);
  });

  test("66 Validate that the Delete Area pop-up window appears after clicking on '...' -> Delete btn", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    const dialog = await openDeleteDialog(page, area);

    await expect(dialog).toBeVisible({ timeout: 5000 });
  });

  test("67 Validate that the Delete Area pop-up window has: Delete Area header, Are you sure text, CANCEL btn, DELETE btn", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    const dialog = await openDeleteDialog(page, area);

    // 1. "Delete Area" header
    await expect(dialog.getByText(/delete area/i).first()).toBeVisible({
      timeout: 5000,
    });

    // 2. "Are you sure you want to delete [AreaName]?" text
    await expect(
      dialog
        .getByText(new RegExp(`are you sure you want to delete.*${area}`, "i"))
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
  });

  test("68 Validate that the user is able to click on CANCEL btn and this Delete pop-up window will be closed", async ({
    page,
  }) => {
    const { area } = getTestTarget();
    const dialog = await openDeleteDialog(page, area);

    await expect(dialog).toBeVisible({ timeout: 5000 });

    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test("69 Validate that the user is able to click on DELETE btn and this Area will be deleted", async ({
    page,
  }) => {
    test.setTimeout(120000);
    const areaName = uniqueAreaName();

    // Create a temporary area then re-auth so write controls become enabled
    await createArea(page, areaName);
    await reAuthFresh(page);
    await goToAreaManagement(page);

    // Open Delete dialog for the newly created area
    const dialog = await openDeleteDialog(page, areaName);
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Confirm deletion
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Dialog must be gone
    await expect(dialog).not.toBeVisible({ timeout: 5000 });

    // The deleted area must no longer appear in the table
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(areaName);
    await page.waitForTimeout(800);
    await expect(
      page.locator("table tbody tr").filter({ hasText: areaName }),
    ).toHaveCount(0, { timeout: 10000 });
  });

  test("70 Validate that the user is able to see 'Remove area [AreaName] completed!' text after successful deletion", async ({
    page,
  }) => {
    test.setTimeout(120000);
    const areaName = uniqueAreaName();

    await createArea(page, areaName);
    await reAuthFresh(page);
    await goToAreaManagement(page);

    const dialog = await openDeleteDialog(page, areaName);
    await expect(dialog).toBeVisible({ timeout: 5000 });

    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    // Success toast / snackbar
    await expect(
      page
        .getByText(new RegExp(`remove area.*${areaName}.*completed`, "i"))
        .first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("71 Validate that the user is NOT able to see the Deleted Area in the table", async ({
    page,
  }) => {
    test.setTimeout(120000);
    const areaName = uniqueAreaName();

    await createArea(page, areaName);
    await reAuthFresh(page);
    await goToAreaManagement(page);

    const dialog = await openDeleteDialog(page, areaName);
    await expect(dialog).toBeVisible({ timeout: 5000 });

    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    // Search for the deleted area — it should no longer appear
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(areaName);
    await page.waitForTimeout(800);
    await expect(
      page.locator("table tbody tr").filter({ hasText: areaName }),
    ).toHaveCount(0, { timeout: 10000 });
  });
});
