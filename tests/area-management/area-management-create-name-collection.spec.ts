import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";

const CREATE_AREA_COLLECTION =
  process.env.TEST_ENV === "upper"
    ? "productionproduct"
    : "productsClothingTest";

/** Generates a unique all-letter area name (digits → letters a–j). */
function uniqueAreaName(): string {
  const ts = Date.now()
    .toString()
    .split("")
    .map((d) => String.fromCharCode(97 + parseInt(d)))
    .join("");
  return `ccnew${ts}`;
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

/**
 * Write controls (⋮ menu) are disabled until a fresh Auth0 session is
 * established. Clear all cookies + storage and log in again so the controls
 * become enabled for the newly-created area.
 */
async function reAuthFresh(page: Page) {
  const isUpper = process.env.TEST_ENV === "upper";
  const username =
    (isUpper ? process.env.UPPER_USERNAME : process.env.LOWER_USERNAME) ||
    process.env.TEST_EMAIL ||
    "";
  const password =
    (isUpper ? process.env.UPPER_PASSWORD : process.env.LOWER_PASSWORD) ||
    process.env.TEST_PASSWORD ||
    "";

  await page.context().clearCookies();
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  // Navigate to root — app redirects to login page when session is cleared
  await page.goto("/");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);

  // Exact recorded flow: click then fill each field
  await page.getByRole("textbox", { name: "Tenant" }).click();
  await page.getByRole("textbox", { name: "Tenant" }).fill("gbiqa");
  await page.getByRole("textbox", { name: "Email" }).click();
  await page.getByRole("textbox", { name: "Email" }).fill(username);
  await page.getByRole("button", { name: "Login" }).click();
  // Auth0 password page
  await page.getByRole("textbox", { name: "Password" }).click();
  await page.getByRole("textbox", { name: "Password" }).fill(password);
  await page.getByRole("button", { name: "Continue", exact: true }).click();

  // Wait up to 60s; if it times out, manually navigate to areas page
  await page
    .waitForURL("**/merchandising**", { timeout: 60000 })
    .catch(async () => {
      await page.waitForLoadState("networkidle").catch(() => {});
      if (!page.url().includes("merchandising")) {
        await page.goto("/merchandising/areas");
        await page.waitForLoadState("networkidle").catch(() => {});
      }
    });
  // Always land on the areas list so deleteArea can find its search box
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

/** Searches for the given area, opens its ⋮ menu, clicks Delete and confirms. */
async function deleteArea(page: Page, areaName: string) {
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
  await menu.getByRole("menuitem", { name: /^delete$/i }).click();
  await page.waitForTimeout(500);

  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible({ timeout: 10000 });
  await dialog
    .getByRole("button", { name: /^delete$/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

test.describe("Area Management — Create Name & Collection", () => {
  test.setTimeout(process.env.TEST_ENV === "upper" ? 240000 : 120000);

  test.beforeEach(async ({ page }) => {
    await goToAreaManagement(page);
  });

  test("90 Validate that the user is able to create a new Area with valid required values (Area Name + Collection) via clicking the Create button", async ({
    page,
  }) => {
    const collection = CREATE_AREA_COLLECTION;
    const areaName = uniqueAreaName();

    // Click Create to open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Fill in a valid unique Area Name (letters only, min 4 chars)
    const nameInput = page
      .locator('input[name="name"]')
      .or(page.getByLabel(/^name/i).first())
      .first();
    await nameInput.fill(areaName);
    await page.waitForTimeout(200);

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
    await page.waitForTimeout(500);

    // Click the CREATE button to submit
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // Wait for the page to navigate away from the create URL
    await page
      .waitForURL(/^(?!.*(_create|\/create|\/new)).*$/, { timeout: 20000 })
      .catch(() => {});

    // Should be redirected away from the create page (back to list or area detail)
    await expect(page).not.toHaveURL(/_create|\/create|\/new/);

    // The new area should appear in the table — search for it to confirm
    await goToAreaManagement(page);
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(areaName);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    await expect(
      page.locator("table tbody tr").filter({ hasText: areaName }).first(),
    ).toBeVisible({ timeout: 10000 });

    // Cleanup — fresh session needed on lower to unlock write controls
    if (process.env.TEST_ENV !== "upper") await reAuthFresh(page);
    await deleteArea(page, areaName);
  });

  test("92 Validate that the user is able to see the created Area at the Area Management page", async ({
    page,
  }) => {
    const collection = CREATE_AREA_COLLECTION;
    const areaName = uniqueAreaName();

    // Navigate to Create page and create a new area
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    const nameInput = page
      .locator('input[name="name"]')
      .or(page.getByLabel(/^name/i).first())
      .first();
    await nameInput.fill(areaName);
    await page.waitForTimeout(200);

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
    await page.waitForTimeout(500);

    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page
      .waitForURL(/^(?!.*(_create|\/create|\/new)).*$/, { timeout: 20000 })
      .catch(() => {});

    // Navigate back to Area Management main page
    await goToAreaManagement(page);

    // Search for the newly created area
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(areaName);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // The created area must be visible in the table
    const areaRow = page
      .locator("table tbody tr")
      .filter({ hasText: areaName })
      .first();
    await expect(areaRow).toBeVisible({ timeout: 10000 });
    await expect(areaRow).toContainText(areaName);

    // Cleanup — fresh session needed on lower to unlock write controls
    if (process.env.TEST_ENV !== "upper") await reAuthFresh(page);
    await deleteArea(page, areaName);
  });

  test("93 Validate that the user is able to see the created Area in the Area drop-down for the corresponding Collection", async ({
    page,
  }) => {
    const collection = CREATE_AREA_COLLECTION;
    const areaName = uniqueAreaName();

    // Create the area
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    const nameInput = page
      .locator('input[name="name"]')
      .or(page.getByLabel(/^name/i).first())
      .first();
    await nameInput.fill(areaName);
    await page.waitForTimeout(200);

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
    await page.waitForTimeout(500);

    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page
      .waitForURL(/^(?!.*(_create|\/create|\/new)).*$/, { timeout: 20000 })
      .catch(() => {});

    // Navigate to the merchandising page where Collection/Area dropdowns are
    await page.goto("/merchandising");
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Select the corresponding Collection in the Collection dropdown
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    await collectionSpan.click();
    await page.waitForTimeout(500);
    const collectionMenu = page.locator('[role="menu"]').first();
    await expect(collectionMenu).toBeVisible({ timeout: 5000 });
    await collectionMenu
      .getByRole("menuitem", { name: collection, exact: true })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Click APPLY so the area list refreshes for the selected collection
    await page
      .getByRole("button", { name: /^apply$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Open the Area dropdown
    const areaSpan = page.locator('span:has-text("Area")').first();
    await areaSpan.click({ force: true });
    await page.waitForTimeout(800);
    const areaMenu = page.locator('[role="menu"]').last();
    await expect(areaMenu).toBeVisible({ timeout: 5000 });

    // Search for the created area
    const searchInput = page.locator('input[placeholder="Search"]').last();
    if (await searchInput.isVisible({ timeout: 2000 }).catch(() => false)) {
      await searchInput.fill(areaName);
      await page.waitForTimeout(500);
    }

    // The created area must appear in the Area dropdown for this collection
    await expect(
      areaMenu
        .getByRole("menuitem", { name: new RegExp(areaName, "i") })
        .first(),
    ).toBeVisible({ timeout: 10000 });

    // Close the dropdown
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);

    // Cleanup — fresh session needed on lower to unlock write controls
    if (process.env.TEST_ENV !== "upper") await reAuthFresh(page);
    await deleteArea(page, areaName);
  });

  test("95 Validate that the user is able to see the list of all possible Collections after opening the Collection Name drop-down on the Create An Area page", async ({
    page,
  }) => {
    // Open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Open the Collection Name drop-down (combobox)
    await page.getByRole("combobox").first().click();
    await page.waitForTimeout(600);

    // The dropdown listbox must be visible
    const listbox = page.getByRole("listbox").first();
    await expect(listbox).toBeVisible({ timeout: 5000 });

    // There must be at least one collection option available
    const options = page.getByRole("option");
    const optionCount = await options.count();
    expect(optionCount).toBeGreaterThan(0);
  });

  test("96 Validate that the user is able to select any Collection after clicking on the Collection Name drop-down on the Create An Area page", async ({
    page,
  }) => {
    // Open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Open the Collection Name drop-down
    const combobox = page.getByRole("combobox").first();
    await combobox.click();
    await page.waitForTimeout(600);

    // Pick the first available option
    const firstOption = page.getByRole("option").first();
    await expect(firstOption).toBeVisible({ timeout: 5000 });
    const selectedName = (await firstOption.textContent()) ?? "";
    await firstOption.click();
    await page.waitForTimeout(400);

    // The combobox should now display the selected collection name
    await expect(combobox).toHaveValue(new RegExp(selectedName.trim(), "i"));
  });

  test("100 Validate that the user is able to search for a Collection Name from the 1st symbol, the middle of the word, and the end of the word", async ({
    page,
  }) => {
    const collection = CREATE_AREA_COLLECTION;

    // Derive search terms: first char, middle substring, last 4 chars
    const fromStart = collection.slice(0, 1);
    const fromMiddle = collection.slice(
      Math.floor(collection.length / 2) - 1,
      Math.floor(collection.length / 2) + 3,
    );
    const fromEnd = collection.slice(-4);

    // Helper: open Create page, open combobox, type a search term and verify the
    // target collection appears in the results
    async function assertCollectionFound(searchTerm: string) {
      // Navigate fresh to the Create page each time
      await goToAreaManagement(page);
      await page
        .getByRole("link", { name: /^create$/i })
        .or(page.getByRole("button", { name: /^create$/i }))
        .first()
        .click();
      await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(500);

      const combobox = page.getByRole("combobox").first();
      await combobox.click();
      await page.waitForTimeout(400);
      await page.keyboard.type(searchTerm);
      await page.waitForTimeout(600);

      // At least one option matching the collection should be visible
      await expect(
        page.getByRole("option", { name: new RegExp(collection, "i") }).first(),
      ).toBeVisible({ timeout: 8000 });

      // Clear the field for the next iteration
      await combobox.clear();
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
    }

    // 1. Search from the 1st symbol
    await assertCollectionFound(fromStart);

    // 2. Search from the middle of the word
    await assertCollectionFound(fromMiddle);

    // 3. Search from the end of the word
    await assertCollectionFound(fromEnd);
  });

  test("101 Validate that the user is NOT able to create a new Area when leaving the Collection Name empty and an error message is shown", async ({
    page,
  }) => {
    // Open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Fill in a valid Area Name but leave Collection empty
    const nameInput = page
      .locator('input[name="name"]')
      .or(page.getByLabel(/^name/i).first())
      .first();
    await nameInput.fill("testarea");
    await page.waitForTimeout(200);

    // Click CREATE without selecting a collection
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Should stay on the Create page
    await expect(page).toHaveURL(/_create|\/create|\/new/);

    // Error message "This is a required field" should appear
    await expect(
      page.getByText(/this is a required field/i).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("102 Validate that the user is able to see 'No options' text after typing a non-existent Collection Name in the Collection drop-down", async ({
    page,
  }) => {
    // Open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Open the Collection combobox and type a name that does not exist
    await page.getByRole("combobox").first().click();
    await page.waitForTimeout(400);
    await page.keyboard.type("zzznonexistentcollectionxxx");
    await page.waitForTimeout(600);

    // "No options" text should be visible in the dropdown
    await expect(page.getByText(/no options/i).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("103 Validate that the user is NOT able to create a new Area when adding fewer than 4 symbols to the Area Name field and an error message is shown", async ({
    page,
  }) => {
    const collection = CREATE_AREA_COLLECTION;

    // Open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Enter fewer than 4 characters in the Area Name field
    const nameInput = page
      .locator('input[name="name"]')
      .or(page.getByLabel(/^name/i).first())
      .first();
    await nameInput.fill("abc");
    await page.waitForTimeout(200);

    // Select a valid Collection so that field is not the blocker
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
    await page.waitForTimeout(500);

    // Click CREATE
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Should stay on the Create page
    await expect(page).toHaveURL(/_create|\/create|\/new/);

    // Error message "Must be at least 4 characters" should appear
    await expect(
      page.getByText(/must be at least 4 characters/i).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("104 Validate that the user is NOT able to create a new Area when adding non-letter characters (e.g. 1234test) to the Area Name field and an error message is shown", async ({
    page,
  }) => {
    const collection = CREATE_AREA_COLLECTION;

    // Open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Enter a name containing non-letter characters
    const nameInput = page
      .locator('input[name="name"]')
      .or(page.getByLabel(/^name/i).first())
      .first();
    await nameInput.fill("1234test");
    await page.waitForTimeout(200);

    // Select a valid Collection so that field is not the blocker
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
    await page.waitForTimeout(500);

    // Click CREATE
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Should stay on the Create page
    await expect(page).toHaveURL(/_create|\/create|\/new/);

    // Error message "Must contain only letters" should appear
    await expect(
      page.getByText(/must contain only letters/i).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("105 Validate that the user is NOT able to create a new Area when leaving the Area Name field empty and an error message is shown", async ({
    page,
  }) => {
    const collection = CREATE_AREA_COLLECTION;

    // Open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Leave Area Name empty — touch and blur the field to trigger app-level validation
    const nameInput = page
      .locator('input[name="name"]')
      .or(page.getByLabel(/^name/i).first())
      .first();

    // Select a valid Collection so that field is not the blocker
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
    await page.waitForTimeout(500);

    // Click CREATE twice:
    // 1st click triggers browser-native "Please fill out this field" tooltip
    // 2nd click triggers app-level "This is a required field" error
    const createBtn = page.getByRole("button", { name: /^create$/i }).first();
    await createBtn.click();
    await page.waitForTimeout(500);
    await createBtn.click();
    await page.waitForTimeout(500);

    // Should stay on the Create page
    await expect(page).toHaveURL(/_create|\/create|\/new/);

    // Error message "This is a required field" should appear (app-level validation)
    await expect(
      page.getByText(/this is a required field/i).first(),
    ).toBeVisible({ timeout: 5000 });
  });
});
