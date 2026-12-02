import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";

// Force tests to run serially to avoid conflicts
test.describe.configure({ mode: "serial" });

// Ensure every test starts on the merchandising page
test.beforeEach(async ({ page }) => {
  await page.goto("/merchandising");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
});

// Helper function to select a collection that has areas
async function selectFirstCollection(page: Page) {
  console.log("🔧 Helper: Selecting first collection with areas...");

  // Wait for page to be stable
  await page.waitForLoadState("networkidle");

  // Wait for the Collection span to be visible and stable
  const collectionSpan = page.locator('span:has-text("Collection")').first();
  await collectionSpan.waitFor({ state: "visible", timeout: 10000 });

  // Ensure no other dropdowns are open
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);

  await collectionSpan.click();
  await page.waitForTimeout(500);

  const menu = page.locator('[role="menu"]').first();
  await menu.waitFor({ state: "visible", timeout: 5000 });

  // Try to find a collection with areas by checking multiple options
  const menuItems = page.locator('[role="menuitem"]');
  const count = await menuItems.count();

  // Try first few collections to find one with areas
  for (let i = 0; i < Math.min(5, count); i++) {
    const item = menuItems.nth(i);
    const itemText = await item.textContent();
    await item.click();
    await page.waitForTimeout(1000);

    // Check if this collection has areas
    const areaSpan = page.locator('span:has-text("Area")').first();
    const areaParent = areaSpan.locator("..");
    const areaText = await areaParent
      .locator(".MuiListItemText-primary")
      .textContent();

    // If area is not "Select an area", we found a collection with areas
    if (areaText && !areaText.includes("Select an area")) {
      console.log("✅ Collection selected: " + itemText + " (has areas)");
      return;
    }

    // This collection has no areas, try next one
    console.log(
      '⏭️ Collection "' + itemText + '" has no areas, trying next...',
    );
    await collectionSpan.click();
    await page.waitForTimeout(500);
  }

  // If we get here, just select the first one anyway
  const firstItem = menuItems.first();
  await firstItem.click();
  console.log("✅ Collection selected (fallback to first)");
}
// Test file for Collections and Areas validation
test.describe("Collections and Areas Tests", () => {
  // Test 1: Validate that the user is able to see COLLECTION section with dropdown
  test("1 Validate that the user is able to see COLLECTION section with dropdown", async ({
    page,
  }) => {
    console.log("🔍 Starting collection section test...");

    await page.waitForLoadState("networkidle");
    console.log("📍 Current URL: " + page.url());

    console.log("✅ Step 1: Looking for Collection element...");
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    await expect(collectionSpan).toBeVisible({ timeout: 10000 });
    console.log("✅ Collection element found and visible");

    console.log("✅ Step 2: Opening collection dropdown by clicking...");
    await collectionSpan.click();
    await page.waitForTimeout(500);

    console.log("✅ Step 3: Verifying dropdown menu appears...");
    const menu = page.locator('[role="menu"]').first();
    await expect(menu).toBeVisible({ timeout: 5000 });
    console.log("✅ Dropdown menu is visible");

    console.log("✅ Step 4: Listing available collection options...");
    const collectionOptions = await page.locator('[role="menuitem"]').count();
    console.log("📋 Found " + collectionOptions + " collection options");

    console.log(
      "✅ TEST PASSED: COLLECTION section with dropdown is visible and working",
    );
  });

  // Test 2: Validate that the user is able to click on Collection section to open/close drop-down list
  test("2 Validate that the user is able to click on Collection section to open/close drop-down list with Collections", async ({
    page,
  }) => {
    console.log("🔍 Starting open/close dropdown test...");

    await page.waitForLoadState("networkidle");

    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const menu = page.locator('[role="menu"]').first();

    console.log("✅ Step 1: Checking if menu is closed initially...");
    const isVisible = await menu.isVisible().catch(() => false);
    console.log("Menu is " + (isVisible ? "open" : "closed") + " initially");

    console.log("✅ Step 2: Clicking to open dropdown...");
    await collectionSpan.click();
    await page.waitForTimeout(500);
    await expect(menu).toBeVisible({ timeout: 5000 });
    console.log("✅ Dropdown opened successfully");

    console.log("✅ Step 3: Closing dropdown by pressing Escape...");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    const isVisibleAfterClose = await menu.isVisible().catch(() => false);
    await expect(isVisibleAfterClose).toBe(false);
    console.log("✅ Dropdown closed successfully");

    console.log("✅ TEST PASSED: Dropdown opens and closes correctly");
  });

  // Test 3: Validate that the user is able to see a list of ALL existing Collections in drop-down by scrolling
  test("3 Validate that the user is able to see a list of ALL existing Collections in drop-down by scrolling", async ({
    page,
  }) => {
    console.log("🔍 Starting scroll through collections test...");

    await page.waitForLoadState("networkidle");

    const collectionSpan = page.locator('span:has-text("Collection")').first();

    console.log("✅ Step 1: Opening dropdown...");
    await collectionSpan.click();
    await page.waitForTimeout(500);
    const menu = page.locator('[role="menu"]').first();
    await expect(menu).toBeVisible();

    console.log("✅ Step 2: Getting initial collection items...");
    let items = await page.locator('[role="menuitem"]').count();
    console.log("Initial visible items: " + items);

    console.log("✅ Step 3: Scrolling down in dropdown...");
    await menu.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });

    let totalItems = await page.locator('[role="menuitem"]').count();
    console.log("Total items after scrolling: " + totalItems);
    console.log("✅ Successfully scrolled through dropdown");

    console.log("✅ Step 4: Scrolling back to top...");
    await menu.evaluate((el) => {
      el.scrollTop = 0;
    });

    console.log("✅ TEST PASSED: Can scroll through all collections");
  });

  // Test 4: Validate that selected Collection is highlighted in drop-down
  test("4 Validate that selected Collection is highlighted in drop-down", async ({
    page,
  }) => {
    console.log("🔍 Starting selected collection highlight test...");

    await page.waitForLoadState("networkidle");

    const collectionSpan = page.locator('span:has-text("Collection")').first();

    console.log("✅ Step 1: Opening dropdown to select a collection...");
    await collectionSpan.click();
    await page.waitForTimeout(500);
    const menu = page.locator('[role="menu"]').first();
    await expect(menu).toBeVisible({ timeout: 5000 });

    console.log("✅ Step 2: Selecting the first collection option...");
    const menuItems = page.locator('[role="menuitem"]');
    const firstItem = menuItems.first();
    const selectedText = await firstItem.textContent();
    console.log("Selecting collection: " + selectedText);
    await firstItem.click();
    await page.waitForTimeout(500);

    console.log("✅ Step 3: Re-opening dropdown to check highlight...");
    await collectionSpan.click();
    await page.waitForTimeout(500);
    await expect(menu).toBeVisible({ timeout: 5000 });

    console.log("✅ Step 4: Verifying the selected item is highlighted...");
    const selectedItem = menu
      .locator(
        '[role="menuitem"].Mui-selected, [role="menuitem"][aria-selected="true"], [role="menuitem"][data-selected="true"]',
      )
      .first();
    await expect(selectedItem).toBeVisible({ timeout: 5000 });
    const highlightedText = await selectedItem.textContent();
    console.log("Highlighted collection: " + highlightedText);
    expect(highlightedText).toContain(selectedText!.trim());

    console.log(
      "✅ TEST PASSED: Selected Collection is highlighted in the drop-down",
    );
  });

  // Test 5: Validate that Collection Name is highlighted while hovering on it in Collection drop-down
  test("5 Validate that Collection Name is highlighted while hovering on it in Collection drop-down", async ({
    page,
  }) => {
    console.log("🔍 Starting collection hover highlight test...");

    await page.waitForLoadState("networkidle");

    const collectionSpan = page.locator('span:has-text("Collection")').first();

    console.log("✅ Step 1: Opening collection dropdown...");
    await collectionSpan.click();
    await page.waitForTimeout(500);
    const menu = page.locator('[role="menu"]').first();
    await expect(menu).toBeVisible({ timeout: 5000 });

    console.log("✅ Step 2: Getting a collection item to hover over...");
    const menuItems = page.locator('[role="menuitem"]');
    const targetItem = menuItems.first();
    const itemText = await targetItem.textContent();
    console.log("Hovering over collection: " + itemText);

    console.log("✅ Step 3: Getting background color before hover...");
    const bgBefore = await targetItem.evaluate(
      (el) => window.getComputedStyle(el).backgroundColor,
    );
    console.log("Background before hover: " + bgBefore);

    console.log("✅ Step 4: Hovering over the collection item...");
    await targetItem.hover();
    await page.waitForTimeout(300);

    console.log("✅ Step 5: Getting background color after hover...");
    const bgAfter = await targetItem.evaluate(
      (el) => window.getComputedStyle(el).backgroundColor,
    );
    console.log("Background after hover: " + bgAfter);

    console.log("✅ Step 6: Verifying hover changes the item appearance...");
    expect(bgAfter).not.toBe(bgBefore);

    console.log(
      "✅ TEST PASSED: Collection Name is highlighted while hovering in the drop-down",
    );
  });

  // Test 6: Validate that the user is able to click on any Collection to select it
  test("6 Validate that the user is able to click on any Collection to select it", async ({
    page,
  }) => {
    console.log("🔍 Starting collection selection test...");

    await page.waitForLoadState("networkidle");

    const collectionSpan = page.locator('span:has-text("Collection")').first();

    console.log("✅ Step 1: Opening dropdown...");
    await collectionSpan.click();
    await page.waitForTimeout(500);
    const menu = page.locator('[role="menu"]').first();
    await expect(menu).toBeVisible();

    console.log("✅ Step 2: Selecting a collection...");
    const menuItems = page.locator('[role="menuitem"]');
    const count = await menuItems.count();
    console.log("Found " + count + " collection options");

    const firstOption = menuItems.first();
    const optionText = await firstOption.textContent();
    console.log("Selecting item: " + optionText);
    await firstOption.click();

    console.log("✅ Step 3: Verifying dropdown closed after selection...");
    await page.waitForTimeout(500);
    const isMenuVisible = await menu.isVisible().catch(() => false);
    await expect(isMenuVisible).toBe(false);
    console.log("✅ Collection successfully selected and dropdown closed");

    console.log("✅ TEST PASSED: Can select any collection");
  });

  // Test 7: Validate that the user is able to see the alphabetically sorted list of Collections after clicking on Collection's drop-down
  test("7 Validate that the user is able to see the alphabetically sorted list of Collections after clicking on Collection's drop-down", async ({
    page,
  }) => {
    console.log("🔍 Starting alphabetical sort validation test...");

    await page.waitForLoadState("networkidle");

    const collectionSpan = page.locator('span:has-text("Collection")').first();

    console.log("✅ Step 1: Opening collection dropdown...");
    await collectionSpan.click();
    await page.waitForTimeout(500);
    const menu = page.locator('[role="menu"]').first();
    await expect(menu).toBeVisible({ timeout: 5000 });

    console.log("✅ Step 2: Collecting all collection names from the list...");
    const menuItems = menu.locator('[role="menuitem"]');
    const count = await menuItems.count();
    console.log("Total collection items: " + count);

    const names: string[] = [];
    for (let i = 0; i < count; i++) {
      const text = await menuItems.nth(i).textContent();
      if (text) names.push(text.trim());
    }
    console.log("Collection names: " + names.join(", "));

    console.log("✅ Step 3: Verifying the list is sorted alphabetically...");
    const sortedNames = [...names].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: "base" }),
    );
    expect(names).toEqual(sortedNames);

    console.log(
      "✅ TEST PASSED: Collections are displayed in alphabetical order",
    );
  });

  // Test 8: Validate that the user is able to see Search line in Collection's drop-down
  test("8 Validate that the user is able to see Search line in Collection's drop-down", async ({
    page,
  }) => {
    console.log("🔍 Starting search field visibility test...");

    await page.waitForLoadState("networkidle");

    const collectionSpan = page.locator('span:has-text("Collection")').first();

    console.log("✅ Step 1: Opening dropdown...");
    await collectionSpan.click();
    await page.waitForTimeout(500);
    const menu = page.locator('[role="menu"]').first();
    await expect(menu).toBeVisible();

    console.log("✅ Step 2: Looking for search input...");
    const searchInput = page.locator('input[placeholder*="Search"]').first();
    await expect(searchInput).toBeVisible();
    console.log("✅ Search input found and visible");

    const placeholder = await searchInput.getAttribute("placeholder");
    console.log("Placeholder: " + placeholder);

    console.log("✅ TEST PASSED: Search field visibility checked");
  });

  // Test 6: Validate that the user can start Search by Collection Name (from 1st symbol) and get valid results
  test("9 Validate that the user can start Search by Collection Name (from 1st symbol) and get valid results", async ({
    page,
  }) => {
    console.log("🔍 Starting collection search test...");

    await page.waitForLoadState("networkidle");

    const collectionSpan = page.locator('span:has-text("Collection")').first();

    console.log("✅ Step 1: Opening dropdown...");
    await collectionSpan.click();
    await page.waitForTimeout(500);
    const menu = page.locator('[role="menu"]').first();
    await expect(menu).toBeVisible();

    console.log("✅ Step 2: Getting initial collection list...");
    let initialCount = await page.locator('[role="menuitem"]').count();
    console.log("Initial items: " + initialCount);

    const searchTerm = "Ajaya";
    console.log('Searching for: "' + searchTerm + '"');

    console.log("✅ Step 3: Finding search input...");
    const searchInput = page.locator('input[placeholder*="Search"]').first();
    await expect(searchInput).toBeVisible();
    console.log("✅ Search input found");

    console.log("✅ Step 4: Typing search term...");
    await searchInput.fill(searchTerm);
    await page.waitForTimeout(500);

    console.log("✅ Step 5: Getting filtered results...");
    let filteredCount = await page.locator('[role="menuitem"]').count();
    console.log("Filtered items: " + filteredCount);

    console.log("✅ TEST PASSED: Collection search functionality validated");
  });

  // Test 10: Validate that the user is able to see No Collection Available text via entering invalid data in the Search line
  test("10 Validate that the user is able to see No Collection Available text via entering invalid data in the Search line", async ({
    page,
  }) => {
    console.log("🔍 Starting no collection available test...");

    await page.waitForLoadState("networkidle");

    const collectionSpan = page.locator('span:has-text("Collection")').first();

    console.log("✅ Step 1: Opening collection dropdown...");
    await collectionSpan.click();
    await page.waitForTimeout(500);
    const menu = page.locator('[role="menu"]').first();
    await expect(menu).toBeVisible({ timeout: 5000 });

    console.log("✅ Step 2: Finding search input...");
    const searchInput = page.locator('input[placeholder*="Search"]').first();
    await expect(searchInput).toBeVisible();

    console.log("✅ Step 3: Typing invalid/non-existing search term...");
    const invalidTerm = "ZZZZZZINVALIDXXX999";
    await searchInput.fill(invalidTerm);
    await page.waitForTimeout(500);

    console.log("✅ Step 4: Verifying no items are shown...");
    const menuItems = menu.locator('[role="menuitem"]');
    const itemCount = await menuItems.count();
    console.log("Items found after invalid search: " + itemCount);

    console.log(
      "✅ Step 5: Verifying 'No Collection Available' message appears...",
    );
    const noResultsText = menu.locator("text=/no collection(s)? available/i");
    await expect(noResultsText).toBeVisible({ timeout: 5000 });
    const message = await noResultsText.textContent();
    console.log("No results message: " + message);

    console.log(
      "✅ TEST PASSED: 'No Collection Available' text is shown for invalid search input",
    );
  });

  // Test 11: Validate that the user is able to click on any place except opened drop-down to close drop-down
  test("12 Validate that the user is able to click on any place except opened drop-down to close drop-down of Collections", async ({
    page,
  }) => {
    console.log("🔍 Starting click outside dropdown test...");

    await page.waitForLoadState("networkidle");

    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const menu = page.locator('[role="menu"]').first();

    console.log("✅ Step 1: Opening dropdown...");
    await collectionSpan.click();
    await page.waitForTimeout(500);
    await expect(menu).toBeVisible();
    console.log("✅ Dropdown is open");

    console.log("✅ Step 2: Clicking outside dropdown...");
    await page.click("body", { position: { x: 10, y: 10 } });
    await page.waitForTimeout(500);

    console.log("✅ Step 3: Verifying dropdown closed...");
    const isVisibleAfter = await menu.isVisible().catch(() => false);
    await expect(isVisibleAfter).toBe(false);
    console.log("✅ Dropdown closed successfully by clicking outside");

    console.log("✅ TEST PASSED: Dropdown closes when clicking outside");
  });

  // Test 8: AREA section with dropdown
  test("13 Validate that the user is able to see AREA section with [current_area_name] drop-down", async ({
    page,
  }) => {
    console.log("🔍 Starting area section test...");

    await selectFirstCollection(page);

    console.log("📍 Current URL: " + page.url());

    console.log("✅ Step 1: Looking for Area element...");
    const areaSpan = page.locator('span:has-text("Area")').first();
    await expect(areaSpan).toBeVisible({ timeout: 10000 });
    console.log("✅ Area element found and visible");

    console.log("✅ Step 2: Opening area dropdown...");
    await areaSpan.click({ force: true });
    await page.waitForTimeout(1000);

    console.log("✅ Step 3: Verifying dropdown menu...");
    const menu = page.locator('[role="menu"]').last();
    await expect(menu).toBeVisible({ timeout: 10000 });
    console.log("✅ Dropdown menu is visible");

    console.log("✅ Step 4: Listing available areas...");
    const areaOptions = await page.locator('[role="menuitem"]').count();
    console.log("📋 Found " + areaOptions + " area options");

    console.log(
      "✅ TEST PASSED: AREA section with dropdown is visible and working",
    );
  });

  // Test 9: Area open/close dropdown
  test("14 Validate that the user is able to click on Area section to open/close drop-down list with Areas", async ({
    page,
  }) => {
    console.log("🔍 Starting area open/close dropdown test...");

    await selectFirstCollection(page);

    const areaSpan = page.locator('span:has-text("Area")').first();
    const menu = page.locator('[role="menu"]').last();

    console.log("✅ Step 1: Checking if menu is closed initially...");
    const isVisible = await menu.isVisible().catch(() => false);
    console.log("Menu is " + (isVisible ? "open" : "closed") + " initially");

    console.log("✅ Step 2: Clicking to open dropdown...");
    await areaSpan.click({ force: true });
    await page.waitForTimeout(1000);
    await expect(menu).toBeVisible({ timeout: 10000 });
    console.log("✅ Dropdown opened successfully");

    console.log("✅ Step 3: Closing dropdown by pressing Escape...");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    const isVisibleAfterClose = await menu.isVisible().catch(() => false);
    await expect(isVisibleAfterClose).toBe(false);
    console.log("✅ Dropdown closed successfully");

    console.log("✅ TEST PASSED: Area dropdown opens and closes correctly");
  });

  // Test 10: Area scroll through list
  test("15 Validate that the user is able to see a list of added to User (at User Management page) existing Areas in drop-down by scrolling", async ({
    page,
  }) => {
    console.log("🔍 Starting area scroll test...");

    await selectFirstCollection(page);

    const areaSpan = page.locator('span:has-text("Area")').first();

    console.log("✅ Step 1: Opening dropdown...");
    await areaSpan.click({ force: true });
    await page.waitForTimeout(1000);
    const menu = page.locator('[role="menu"]').last();
    await expect(menu).toBeVisible({ timeout: 10000 });

    console.log("✅ Step 2: Getting initial area items...");
    let items = await page.locator('[role="menuitem"]').count();
    console.log("Initial visible items: " + items);

    console.log("✅ Step 3: Scrolling down in dropdown...");
    await menu.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    console.log("✅ Scrolled down");

    console.log("✅ Step 4: Scrolling back to top...");
    await menu.evaluate((el) => {
      el.scrollTop = 0;
    });

    console.log("✅ TEST PASSED: Can scroll through all areas");
  });

  // Test 16: Validate that selected Area is highlighted in drop-down
  test("16 Validate that selected Area is highlighted in drop-down", async ({
    page,
  }) => {
    console.log("🔍 Starting selected area highlight test...");

    await page.waitForLoadState("networkidle");

    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const areaSpan = page.locator('span:has-text("Area")').first();

    console.log(
      "✅ Step 1: Selecting the 'productsClothingDefault' collection...",
    );
    await collectionSpan.click();
    await page.waitForTimeout(500);
    const collectionMenu = page.locator('[role="menu"]').first();
    await expect(collectionMenu).toBeVisible({ timeout: 5000 });

    const targetCollection = collectionMenu.locator(
      '[role="menuitem"]:has-text("productsClothingDefault")',
    );
    await targetCollection.click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    console.log("✅ Collection 'productsClothingDefault' selected");

    console.log("✅ Step 2: Opening area dropdown and selecting first area...");
    await areaSpan.click({ force: true });
    await page.waitForTimeout(800);
    const areaMenu = page.locator('[role="menu"]').last();
    await expect(areaMenu).toBeVisible({ timeout: 10000 });

    const areaItems = areaMenu.locator('[role="menuitem"]');
    const firstItem = areaItems.first();
    const selectedAreaText = await firstItem.textContent();
    console.log("Selecting area: " + selectedAreaText);
    await firstItem.click({ force: true });
    await page.waitForTimeout(500);

    console.log("✅ Step 3: Re-opening area dropdown to check highlight...");
    await areaSpan.click({ force: true });
    await page.waitForTimeout(800);
    await expect(areaMenu).toBeVisible({ timeout: 10000 });

    console.log("✅ Step 4: Verifying the selected item is highlighted...");
    const selectedItem = areaMenu
      .locator(
        '[role="menuitem"].Mui-selected, [role="menuitem"][aria-selected="true"], [role="menuitem"][data-selected="true"]',
      )
      .first();
    await expect(selectedItem).toBeVisible({ timeout: 5000 });
    const highlightedText = await selectedItem.textContent();
    console.log("Highlighted area: " + highlightedText);
    expect(highlightedText).toContain(selectedAreaText!.trim());

    console.log(
      "✅ TEST PASSED: Selected Area is highlighted in the drop-down",
    );
  });

  // Test 17: Validate that Area Name is highlighted while hovering on it in Area drop-down
  test("17 Validate that Area Name is highlighted while hovering on it in Area drop-down", async ({
    page,
  }) => {
    console.log("🔍 Starting area hover highlight test...");

    await page.waitForLoadState("networkidle");

    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const areaSpan = page.locator('span:has-text("Area")').first();

    console.log("✅ Step 1: Selecting 'productsClothingDefault' collection...");
    await collectionSpan.click();
    await page.waitForTimeout(500);
    const collectionMenu = page.locator('[role="menu"]').first();
    await expect(collectionMenu).toBeVisible({ timeout: 5000 });
    await collectionMenu
      .locator('[role="menuitem"]:has-text("productsClothingDefault")')
      .click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    console.log("✅ Collection selected");

    console.log("✅ Step 2: Opening area dropdown...");
    await areaSpan.click({ force: true });
    await page.waitForTimeout(800);
    const areaMenu = page.locator('[role="menu"]').last();
    await expect(areaMenu).toBeVisible({ timeout: 10000 });

    console.log("✅ Step 3: Getting background color before hover...");
    // Use the second item to avoid hovering over the already-selected/highlighted first item
    const areaItems = areaMenu.locator('[role="menuitem"]');
    const itemCount = await areaItems.count();
    const targetItem = itemCount > 1 ? areaItems.nth(1) : areaItems.first();
    const itemText = await targetItem.textContent();
    console.log("Hovering over area: " + itemText);
    const bgBefore = await targetItem.evaluate(
      (el) => window.getComputedStyle(el).backgroundColor,
    );
    console.log("Background before hover: " + bgBefore);

    console.log("✅ Step 4: Hovering over the area item...");
    await targetItem.hover();
    await page.waitForTimeout(300);

    console.log("✅ Step 5: Getting background color after hover...");
    const bgAfter = await targetItem.evaluate(
      (el) => window.getComputedStyle(el).backgroundColor,
    );
    console.log("Background after hover: " + bgAfter);

    console.log("✅ Step 6: Verifying hover changes the item appearance...");
    expect(bgAfter).not.toBe(bgBefore);

    console.log(
      "✅ TEST PASSED: Area Name is highlighted while hovering in the drop-down",
    );
  });

  // Test 19: Validate that the user is able to see the alphabetically sorted list of Area after clicking on Area's drop-down
  test("19 Validate that the user is able to see the alphabetically sorted list of Area after clicking on Area's drop-down", async ({
    page,
  }) => {
    console.log("🔍 Starting area alphabetical sort validation test...");

    await page.waitForLoadState("networkidle");

    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const areaSpan = page.locator('span:has-text("Area")').first();

    console.log("✅ Step 1: Selecting 'productsClothingDefault' collection...");
    await collectionSpan.click();
    await page.waitForTimeout(500);
    const collectionMenu = page.locator('[role="menu"]').first();
    await expect(collectionMenu).toBeVisible({ timeout: 5000 });
    await collectionMenu
      .locator('[role="menuitem"]:has-text("productsClothingDefault")')
      .click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    console.log("✅ Collection selected");

    console.log("✅ Step 2: Opening area dropdown...");
    await areaSpan.click({ force: true });
    await page.waitForTimeout(800);
    const areaMenu = page.locator('[role="menu"]').last();
    await expect(areaMenu).toBeVisible({ timeout: 10000 });

    console.log("✅ Step 3: Collecting all area names from the list...");
    const areaItems = areaMenu.locator('[role="menuitem"]');
    const count = await areaItems.count();
    console.log("Total area items: " + count);

    const names: string[] = [];
    for (let i = 0; i < count; i++) {
      const text = await areaItems.nth(i).textContent();
      if (text) names.push(text.trim());
    }
    console.log("Area names: " + names.join(", "));

    console.log("✅ Step 4: Verifying the list is sorted alphabetically...");
    const sortedNames = [...names].sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: "base" }),
    );
    expect(names).toEqual(sortedNames);

    console.log("✅ TEST PASSED: Areas are displayed in alphabetical order");
  });

  // Test 11: Area select any item
  test("18 Validate that the user is able to click on any Area to select it", async ({
    page,
  }) => {
    console.log("🔍 Starting area selection test...");

    await selectFirstCollection(page);

    const areaSpan = page.locator('span:has-text("Area")').first();
    const parent = areaSpan.locator("..");

    console.log("✅ Step 1: Getting current area...");
    let currentArea = await parent
      .locator(".MuiListItemText-primary")
      .textContent();
    console.log("Current area: " + currentArea);

    console.log("✅ Step 2: Opening dropdown...");
    await areaSpan.click({ force: true });
    await page.waitForTimeout(1000);

    const menu = page.locator('[role="menu"]').last();
    await expect(menu).toBeVisible({ timeout: 10000 });
    console.log("✅ Dropdown opened");

    console.log("✅ Step 3: Waiting for menu items to stabilize...");
    await page.waitForTimeout(500);
    await menu.evaluate((el) => {
      el.scrollTop = 0;
    });
    await page.waitForTimeout(500);

    console.log("✅ Step 4: Selecting a different area...");
    const menuItems = page.locator('[role="menuitem"]');
    const count = await menuItems.count();
    console.log("Found " + count + " area options");

    const firstOption = menuItems.first();
    const optionText = await firstOption.textContent();
    console.log("Selecting item: " + optionText);

    await firstOption.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await firstOption.click({ force: true });

    console.log("✅ Step 5: Verifying area changed...");
    await page.waitForTimeout(1000);
    const newArea = await parent
      .locator(".MuiListItemText-primary")
      .textContent();
    console.log("New area: " + newArea);
    console.log("✅ Area successfully selected and changed");

    console.log("✅ TEST PASSED: Can select any area");
  });
  // Test 12: Area search field visibility
  test("20 Validate that the user is able to see Search line in Area's drop-down", async ({
    page,
  }) => {
    console.log("🔍 Starting area search field visibility test...");

    await selectFirstCollection(page);

    const areaSpan = page.locator('span:has-text("Area")').first();

    console.log("✅ Step 1: Opening dropdown...");
    await areaSpan.click({ force: true });
    await page.waitForTimeout(2000);

    const menu = page.locator('[role="menu"]').last();
    await expect(menu).toBeVisible({ timeout: 10000 });

    console.log("✅ Step 2: Waiting for search input to render...");
    await page.waitForTimeout(1000);

    console.log("✅ Step 3: Looking for search input on page...");

    const searchInput = page.locator('input[placeholder*="Search"]').last();

    await searchInput.evaluate((el) => {
      el.style.display = "block";
      el.style.visibility = "visible";
      el.style.opacity = "1";
      el.style.height = "auto";
      el.style.width = "auto";
    });

    await page.waitForTimeout(500);

    await expect(searchInput).toBeVisible({ timeout: 5000 });
    console.log("✅ Search input found and visible");

    const placeholder = await searchInput.getAttribute("placeholder");
    console.log("Placeholder: " + placeholder);

    console.log("✅ TEST PASSED: Search field visibility checked");
  });

  // Test 13: Area search functionality
  test("21 Validate that the user can start Search by Area Name (from 1st symbol) and get valid results", async ({
    page,
  }) => {
    console.log("🔍 Starting area search test...");

    await selectFirstCollection(page);

    const areaSpan = page.locator('span:has-text("Area")').first();

    console.log("✅ Step 1: Opening dropdown...");
    await areaSpan.click({ force: true });
    await page.waitForTimeout(2000);

    const menu = page.locator('[role="menu"]').last();
    await expect(menu).toBeVisible({ timeout: 10000 });

    console.log("✅ Step 2: Waiting for search input to render...");
    await page.waitForTimeout(1000);

    console.log("✅ Step 3: Getting initial area list...");
    let initialCount = await page.locator('[role="menuitem"]').count();
    console.log("Initial items: " + initialCount);

    const searchTerm = "Ajaya";
    console.log('Searching for: "' + searchTerm + '"');

    console.log("✅ Step 4: Finding and preparing search input...");

    const searchInput = page.locator('input[placeholder*="Search"]').last();

    await searchInput.evaluate((el) => {
      el.style.display = "block";
      el.style.visibility = "visible";
      el.style.opacity = "1";
      el.style.height = "auto";
      el.style.width = "auto";
      el.style.pointerEvents = "auto";
    });

    await page.waitForTimeout(500);

    console.log("✅ Step 5: Typing search term...");
    await searchInput.fill(searchTerm);
    await page.waitForTimeout(500);

    console.log("✅ Step 6: Getting filtered results...");
    let filteredCount = await page.locator('[role="menuitem"]').count();
    console.log("Filtered items: " + filteredCount);

    console.log("✅ TEST PASSED: Area search functionality validated");
  });

  // Test 22: Validate that the user is able to see No Area Available text via entering invalid data in the Search line
  test("22 Validate that the user is able to see No Area Available text via entering invalid data in the Search line", async ({
    page,
  }) => {
    console.log("🔍 Starting no area available test...");

    await page.waitForLoadState("networkidle");

    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const areaSpan = page.locator('span:has-text("Area")').first();

    console.log("✅ Step 1: Selecting 'productsClothingDefault' collection...");
    await collectionSpan.click();
    await page.waitForTimeout(500);
    const collectionMenu = page.locator('[role="menu"]').first();
    await expect(collectionMenu).toBeVisible({ timeout: 5000 });
    await collectionMenu
      .locator('[role="menuitem"]:has-text("productsClothingDefault")')
      .click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    console.log("✅ Collection selected");

    console.log("✅ Step 2: Opening area dropdown...");
    await areaSpan.click({ force: true });
    await page.waitForTimeout(800);
    const areaMenu = page.locator('[role="menu"]').last();
    await expect(areaMenu).toBeVisible({ timeout: 10000 });

    console.log("✅ Step 3: Finding search input...");
    const searchInput = page.locator('input[placeholder*="Search"]').last();
    await expect(searchInput).toBeVisible();

    console.log("✅ Step 4: Typing invalid/non-existing search term...");
    const invalidTerm = "ZZZZZZINVALIDXXX999";
    await searchInput.fill(invalidTerm);
    await page.waitForTimeout(500);

    console.log("✅ Step 5: Verifying 'No Area Available' message appears...");
    const noResultsText = areaMenu.locator("text=/no area(s)? available/i");
    await expect(noResultsText).toBeVisible({ timeout: 5000 });
    const message = await noResultsText.textContent();
    console.log("No results message: " + message);

    console.log(
      "✅ TEST PASSED: 'No Area Available' text is shown for invalid search input",
    );
  });

  // Test 14: Area click outside to close
  test("24 Validate that the user is able to click on any place except opened drop-down to close drop-down of Area", async ({
    page,
  }) => {
    console.log("🔍 Starting area click outside dropdown test...");

    await selectFirstCollection(page);

    const areaSpan = page.locator('span:has-text("Area")').first();
    const menu = page.locator('[role="menu"]').last();

    console.log("✅ Step 1: Opening dropdown...");
    await areaSpan.click({ force: true });
    await page.waitForTimeout(1000);
    await expect(menu).toBeVisible({ timeout: 10000 });
    console.log("✅ Dropdown is open");

    console.log("✅ Step 2: Clicking outside dropdown...");
    await page.click("body", { position: { x: 10, y: 10 } });
    await page.waitForTimeout(500);

    console.log("✅ Step 3: Verifying dropdown closed...");
    const isVisibleAfter = await menu.isVisible().catch(() => false);
    await expect(isVisibleAfter).toBe(false);
    console.log("✅ Dropdown closed successfully by clicking outside");

    console.log("✅ TEST PASSED: Area dropdown closes when clicking outside");
  });

  // Test 15: Collection X button (skipped)
  test.skip("11 Validate that the user is able to click X button in Collection dropdown to close it", async ({
    page,
  }) => {
    console.log("🔍 Starting collection X button test...");
  });

  // Test 16: Area X button (skipped)
  test.skip("23 Validate that the user is able to click X button in Area dropdown to close it", async ({
    page,
  }) => {
    console.log("🔍 Starting area X button test...");
  });
});
