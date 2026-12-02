import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";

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
  return `ccdelcb${ts}`;
}

/** Navigates to the Area Management page. */
async function goToAreaManagement(page: Page) {
  const pathname = new URL(page.url()).pathname;
  if (
    pathname !== "/merchandising/areas" &&
    pathname !== "/merchandising/areas/"
  ) {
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

  await page.getByRole("combobox", { name: /select a collection/i }).click();
  await page
    .getByRole("combobox", { name: /select a collection/i })
    .fill(CREATE_AREA_COLLECTION);
  await page.waitForTimeout(600);
  const collectionOption = page.getByRole("option", {
    name: CREATE_AREA_COLLECTION,
    exact: true,
  });
  await collectionOption.waitFor({ state: "visible", timeout: 10000 });
  await collectionOption.click();
  // Wait for the dropdown to fully close after selection
  await page
    .getByRole("option")
    .waitFor({ state: "hidden", timeout: 5000 })
    .catch(() => {});
  await page.waitForTimeout(300);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  // Confirm the form was submitted by waiting for URL to leave the create page.
  // Use waitUntil:'commit' because this is a SPA (pushState navigation, no load event).
  await page.waitForURL(
    (url) => !url.href.includes("_create") && !url.href.includes("/new"),
    { timeout: 20000, waitUntil: "commit" },
  );
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/**
 * Write controls (checkboxes, ⋮ menu) are disabled until a fresh Auth0
 * session is established. Clear all cookies + storage and log in again.
 */
async function reAuthFresh(page: Page) {
  // Preserve non-auth cookies (e.g. cookie-consent) so the banner doesn't
  // reappear and block interactions after the re-login.
  const allCookies = await page.context().cookies();
  const authCookieNames = new Set([
    "auth0",
    "auth0_compat",
    "__cf_bm",
    "did",
    "did_compat",
  ]);
  const nonAuthCookies = allCookies.filter(
    (c) => !authCookieNames.has(c.name) && !c.name.includes("auth0"),
  );
  await page.context().clearCookies();
  if (nonAuthCookies.length > 0) {
    await page.context().addCookies(nonAuthCookies);
  }
  // Only clear auth-related localStorage keys, preserve the rest (e.g. consent state)
  await page.evaluate(() => {
    Object.keys(localStorage)
      .filter((k) => k.includes("auth0") || k.startsWith("@@auth0"))
      .forEach((k) => localStorage.removeItem(k));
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
  // Wait for the app to redirect to merchandising; fall back to manual navigation
  await page
    .waitForURL("**/merchandising**", { timeout: 60000 })
    .catch(async () => {
      await page.waitForLoadState("networkidle").catch(() => {});
      if (!page.url().includes("merchandising")) {
        await page.goto("/merchandising/areas");
        await page.waitForLoadState("networkidle").catch(() => {});
      }
    });
  // Always land on the areas page with loading fully complete before returning
  if (!page.url().includes("/merchandising/areas")) {
    await page.goto("/merchandising/areas");
    await page.waitForLoadState("networkidle").catch(() => {});
  }
  // Wait for the app to finish its initial loading before navigating away
  await page
    .getByText(/loading/i)
    .first()
    .waitFor({ state: "hidden", timeout: 90000 })
    .catch(() => {});
  await page.waitForTimeout(1000);
}

test.describe("Area Management — Delete via Checkbox", () => {
  test.setTimeout(250000);

  test.beforeEach(async ({ page }) => {
    await goToAreaManagement(page);
  });

  test("72 Validate that the Delete Area pop-up window appears after clicking on DELETE button which appears after clicking on the one checkbox", async ({
    page,
  }) => {
    const areaName = uniqueAreaName();

    // Re-auth first so write controls are enabled, then create the test area
    // under the same session to ensure it is visible in the subsequent search.
    await reAuthFresh(page);
    await goToAreaManagement(page);
    await createArea(page, areaName);
    await goToAreaManagement(page);

    // Search for the test area and select it via checkbox
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(areaName);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    const areaRow = page
      .locator("table tbody tr")
      .filter({ hasText: areaName })
      .first();
    await expect(areaRow).toBeVisible({ timeout: 10000 });

    await areaRow.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    // Toolbar DELETE button should appear — click it
    const deleteBtn = page.getByText(/^DELETE$/i).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    // Delete Area pop-up should appear
    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Close the dialog without deleting (CANCEL)
    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await expect(dialog).not.toBeVisible({ timeout: 5000 });

    // ── Cleanup: delete the test area via the ⋮ menu ──────────────────────────
    await areaRow.hover();
    await page.waitForTimeout(300);
    await areaRow
      .locator(".MuiTableCell-alignRight .MuiBox-root .MuiButtonBase-root")
      .click();
    await page.waitForTimeout(400);
    await page.getByRole("menuitem", { name: /^delete$/i }).click();
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: /^delete$/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);
  });

  test("73 Validate that the Delete Area pop-up window has: Delete Area header, Are you sure text, CANCEL btn, DELETE btn (checkbox flow)", async ({
    page,
  }) => {
    const areaName = uniqueAreaName();

    await createArea(page, areaName);
    await reAuthFresh(page);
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

    await areaRow.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    await page
      .getByText(/^DELETE$/i)
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // 1. "Delete Area" header
    await expect(dialog.getByText(/delete area/i).first()).toBeVisible({
      timeout: 5000,
    });

    // 2. "Are you sure you want to delete [AreaName]?" text
    await expect(
      dialog
        .getByText(
          new RegExp(`are you sure you want to delete.*${areaName}`, "i"),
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

    // ── Cleanup: delete the test area via the ⋮ menu ──────────────────────────
    await areaRow.hover();
    await page.waitForTimeout(300);
    await areaRow
      .locator(".MuiTableCell-alignRight .MuiBox-root .MuiButtonBase-root")
      .click();
    await page.waitForTimeout(400);
    await page.getByRole("menuitem", { name: /^delete$/i }).click();
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: /^delete$/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);
  });

  test("74 Validate that the user is able to click on CANCEL btn and this Delete pop-up window will be closed (checkbox flow)", async ({
    page,
  }) => {
    const areaName = uniqueAreaName();

    await createArea(page, areaName);
    await reAuthFresh(page);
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

    await areaRow.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    await page
      .getByText(/^DELETE$/i)
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Click CANCEL — dialog must close
    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await expect(dialog).not.toBeVisible({ timeout: 5000 });

    // ── Cleanup: delete the test area via the ⋮ menu ──────────────────────────
    await areaRow.hover();
    await page.waitForTimeout(300);
    await areaRow
      .locator(".MuiTableCell-alignRight .MuiBox-root .MuiButtonBase-root")
      .click();
    await page.waitForTimeout(400);
    await page.getByRole("menuitem", { name: /^delete$/i }).click();
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: /^delete$/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);
  });

  test("75 Validate that the user is able to click on DELETE btn and this Area will be deleted (checkbox flow)", async ({
    page,
  }) => {
    const areaName = uniqueAreaName();

    await createArea(page, areaName);
    await reAuthFresh(page);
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

    await areaRow.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    // Toolbar DELETE button should appear — click it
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

    // Dialog should close and area should no longer appear in the table
    await expect(dialog).not.toBeVisible({ timeout: 10000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    await searchBox.fill(areaName);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);
    await expect(
      page.locator("table tbody tr").filter({ hasText: areaName }),
    ).toHaveCount(0, { timeout: 10000 });
  });

  test('76 Validate that the user is able to see Task "Remove area \\"[AreaName]\\" completed!" text after successful deletion (checkbox flow)', async ({
    page,
  }) => {
    const areaName = uniqueAreaName();

    await createArea(page, areaName);
    await reAuthFresh(page);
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

    await areaRow.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    const deleteBtn = page.getByText(/^DELETE$/i).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    // Toast notification should appear with the completed message
    await expect(
      page.getByText(new RegExp(`remove area.*${areaName}.*completed`, "i")),
    ).toBeVisible({ timeout: 15000 });
  });

  test("77 Validate that the user is NOT able to see Deleted Area in the table after deleting that Area via one checkbox deletion", async ({
    page,
  }) => {
    const areaName = uniqueAreaName();

    await createArea(page, areaName);
    await reAuthFresh(page);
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

    await areaRow.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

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

    // Re-search to confirm the area is gone from the table
    await searchBox.fill(areaName);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);
    await expect(
      page.locator("table tbody tr").filter({ hasText: areaName }),
    ).toHaveCount(0, { timeout: 10000 });
  });
});
