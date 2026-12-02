import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";

const CREATE_AREA_COLLECTION =
  process.env.TEST_ENV === "upper"
    ? "productionproduct"
    : "productsClothingTest";

// Use a collection known to have sites (standard collection, not the test one)
const SITE_COLLECTION =
  process.env.TEST_ENV === "upper" ? "productionproduct" : "productsClothing";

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

test.describe("Area Management — Create Default Site", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToAreaManagement(page);
  });

  test("110 Validate that the user is able to see the list of all Sites assigned to the selected Collection Name after selecting a Collection and clicking on the Default Site drop-down", async ({
    page,
  }) => {
    const collection = SITE_COLLECTION;

    // Open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Select the Collection (first combobox / autocomplete)
    await page.getByRole("combobox").first().click();
    await page.waitForTimeout(400);
    await page.keyboard.type(collection);
    await page.waitForTimeout(800);
    const collectionOption = page.getByRole("option", {
      name: collection,
      exact: true,
    });
    await collectionOption.waitFor({ state: "visible", timeout: 10000 });
    await collectionOption.click();
    await page.waitForTimeout(600);

    // Click on the Default Site drop-down — it uses a MUI Select (div button with
    // placeholder "Select a default site"), not an autocomplete combobox
    const defaultSiteTrigger = page
      .locator('[placeholder="Select a default site"]')
      .or(
        page
          .locator('div[role="combobox"]')
          .filter({ hasText: /select a default site/i }),
      )
      .or(page.getByText(/select a default site/i).first())
      .first();
    await defaultSiteTrigger.click({ force: true });
    await page.waitForTimeout(600);

    // The dropdown list must be visible (MUI Select renders as listbox or menu)
    const dropdown = page
      .getByRole("listbox")
      .or(page.getByRole("menu"))
      .first();
    await expect(dropdown).toBeVisible({ timeout: 5000 });

    // There must be at least one site option available for this collection
    const options = page.getByRole("option").or(page.getByRole("menuitem"));
    const optionCount = await options.count();
    expect(optionCount).toBeGreaterThan(0);
  });

  test("111 Validate that the user is able to select any Site after clicking on the Default Site drop-down", async ({
    page,
  }) => {
    const collection = SITE_COLLECTION;

    // Open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Select the Collection
    await page.getByRole("combobox").first().click();
    await page.waitForTimeout(400);
    await page.keyboard.type(collection);
    await page.waitForTimeout(800);
    const collectionOption = page.getByRole("option", {
      name: collection,
      exact: true,
    });
    await collectionOption.waitFor({ state: "visible", timeout: 10000 });
    await collectionOption.click();
    await page.waitForTimeout(600);

    // Open the Default Site drop-down
    const defaultSiteTrigger = page
      .locator('[placeholder="Select a default site"]')
      .or(
        page
          .locator('div[role="combobox"]')
          .filter({ hasText: /select a default site/i }),
      )
      .or(page.getByText(/select a default site/i).first())
      .first();
    await defaultSiteTrigger.click({ force: true });
    await page.waitForTimeout(600);

    // Pick the first available site option
    const firstOption = page
      .getByRole("option")
      .or(page.getByRole("menuitem"))
      .first();
    await expect(firstOption).toBeVisible({ timeout: 5000 });
    const selectedSiteName = ((await firstOption.textContent()) ?? "").trim();
    await firstOption.click();
    await page.waitForTimeout(400);

    // The Default Site field should now display the selected site name
    await expect(
      page.getByText(new RegExp(selectedSiteName, "i")).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("112 Validate that the user is able to search for a Default Site from the 1st symbol, the middle of the word, and the end of the word", async ({
    page,
  }) => {
    const collection = SITE_COLLECTION;

    // Helper: navigate to Create page, select collection, open Default Site
    // dropdown, type a search term, and verify the dropdown filters results
    async function assertSiteFound(searchTerm: string, targetSite: string) {
      await goToAreaManagement(page);
      await page
        .getByRole("link", { name: /^create$/i })
        .or(page.getByRole("button", { name: /^create$/i }))
        .first()
        .click();
      await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(500);

      // Select Collection
      await page.getByRole("combobox").first().click();
      await page.waitForTimeout(400);
      await page.keyboard.type(collection);
      await page.waitForTimeout(800);
      const collectionOption = page.getByRole("option", {
        name: collection,
        exact: true,
      });
      await collectionOption.waitFor({ state: "visible", timeout: 10000 });
      await collectionOption.click();
      await page.waitForTimeout(600);

      // Open Default Site dropdown and type the search term
      const defaultSiteTrigger = page
        .locator('[placeholder="Select a default site"]')
        .or(
          page
            .locator('div[role="combobox"]')
            .filter({ hasText: /select a default site/i }),
        )
        .or(page.getByText(/select a default site/i).first())
        .first();
      await defaultSiteTrigger.click({ force: true });
      await page.waitForTimeout(400);

      // Type the search term into the open dropdown search input
      const searchInput = page.locator('input[placeholder="Search"]').last();
      if (await searchInput.isVisible({ timeout: 2000 }).catch(() => false)) {
        await searchInput.fill(searchTerm);
        await page.waitForTimeout(500);
      } else {
        await page.keyboard.type(searchTerm);
        await page.waitForTimeout(500);
      }

      // The target site must appear in the filtered results
      await expect(
        page
          .getByRole("option", { name: new RegExp(targetSite, "i") })
          .or(page.getByRole("menuitem", { name: new RegExp(targetSite, "i") }))
          .first(),
      ).toBeVisible({ timeout: 8000 });

      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
    }

    // First open the Create page, select the collection and read the first site name
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    await page.getByRole("combobox").first().click();
    await page.waitForTimeout(400);
    await page.keyboard.type(collection);
    await page.waitForTimeout(800);
    const collectionOpt = page.getByRole("option", {
      name: collection,
      exact: true,
    });
    await collectionOpt.waitFor({ state: "visible", timeout: 10000 });
    await collectionOpt.click();
    await page.waitForTimeout(600);

    const defaultSiteTrigger = page
      .locator('[placeholder="Select a default site"]')
      .or(
        page
          .locator('div[role="combobox"]')
          .filter({ hasText: /select a default site/i }),
      )
      .or(page.getByText(/select a default site/i).first())
      .first();
    await defaultSiteTrigger.click({ force: true });
    await page.waitForTimeout(600);

    const firstOpt = page
      .getByRole("option")
      .or(page.getByRole("menuitem"))
      .first();
    await expect(firstOpt).toBeVisible({ timeout: 5000 });
    const siteName = ((await firstOpt.textContent()) ?? "").trim();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Derive search terms from the discovered site name
    const fromStart = siteName.slice(0, 1);
    const fromMiddle = siteName.slice(
      Math.floor(siteName.length / 2) - 1,
      Math.floor(siteName.length / 2) + 3,
    );
    const fromEnd = siteName.slice(-4);

    // 1. Search from the 1st symbol
    await assertSiteFound(fromStart, siteName);

    // 2. Search from the middle of the word
    await assertSiteFound(fromMiddle, siteName);

    // 3. Search from the end of the word
    await assertSiteFound(fromEnd, siteName);
  });
});
