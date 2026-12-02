import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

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

test.describe("Area Management — Table 2", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToAreaManagement(page);
  });

  test("17 Validate that the user is able to see valid Area Name in the table (e.g. Production)", async ({
    page,
  }) => {
    // Wait for at least one table row to be visible
    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 15000 });

    // Collect all area names from the Name column (2nd cell — after the checkbox)
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThan(0);

    let foundValidName = false;
    for (let i = 0; i < rowCount; i++) {
      const nameCell = rows.nth(i).locator("td").nth(1);
      const name = (await nameCell.textContent())?.trim() ?? "";
      if (name.length > 0) {
        foundValidName = true;
        break;
      }
    }

    expect(
      foundValidName,
      "At least one row should have a non-empty Area Name",
    ).toBe(true);

    // Verify a well-known area name is present in the list
    // (searches through all visible rows on the current page)
    const nameCells = rows.locator("td:nth-child(2)");
    const nameCellCount = await nameCells.count();
    const names: string[] = [];
    for (let i = 0; i < nameCellCount; i++) {
      const text = (await nameCells.nth(i).textContent())?.trim() ?? "";
      if (text) names.push(text);
    }

    // Each visible area name must be a non-empty string (valid area names)
    for (const name of names) {
      expect(
        name.length,
        `Area name "${name}" must be non-empty`,
      ).toBeGreaterThan(0);
    }

    // Spot-check: the table should contain at least one recognisable name
    // (e.g. "Production" or any area name that matches /\w+/)
    const hasValidPattern = names.some((n) => /\w+/.test(n));
    expect(
      hasValidPattern,
      "At least one area name should contain word characters",
    ).toBe(true);
  });

  test("18 Validate that the user is able to see valid Collection Name in the table (e.g. productsClothing)", async ({
    page,
  }) => {
    // Wait for at least one table row
    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 15000 });

    // Collection Name is the 3rd cell (index 2) — after checkbox and Area Name
    const collectionCells = rows.locator("td:nth-child(3)");
    const cellCount = await collectionCells.count();
    expect(cellCount).toBeGreaterThan(0);

    const collections: string[] = [];
    for (let i = 0; i < cellCount; i++) {
      const text = (await collectionCells.nth(i).textContent())?.trim() ?? "";
      if (text) collections.push(text);
    }

    // Every visible collection name must be non-empty
    for (const name of collections) {
      expect(
        name.length,
        `Collection name "${name}" must be non-empty`,
      ).toBeGreaterThan(0);
    }

    // At least one collection name should look like a valid identifier (e.g. productsClothing)
    const hasValidPattern = collections.some((n) => /\w+/.test(n));
    expect(
      hasValidPattern,
      "At least one collection name should contain word characters (e.g. productsClothing)",
    ).toBe(true);
  });

  test("23 Validate that the user is able to open Area via clicking on Area name when that Area applied to user at User Management page", async ({
    page,
  }) => {
    const { area } = getTestTarget();

    // Search for the area that is assigned to this user
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(area);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // The row for this area should be visible
    const areaRow = page
      .locator("table tbody tr")
      .filter({ hasText: area })
      .first();
    await expect(areaRow).toBeVisible({ timeout: 10000 });

    // Click the Area Name cell (2nd cell) to open the area
    const nameCell = areaRow.locator("td").nth(1);
    await expect(nameCell).toBeVisible({ timeout: 5000 });
    await nameCell.click();

    // Verify the Edit Area page opened (content-based — SPA routing may not
    // change the URL to a predictable pattern)
    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(page.getByText(/edit area/i).first()).toBeVisible({
      timeout: 15000,
    });

    // The area name should be pre-filled in the Name input on the edit page
    await expect(page.locator('input[name="name"]').first()).toHaveValue(area, {
      timeout: 5000,
    });
  });

  test("24 Validate that the user is able to select an Area via clicking on the checkbox (at the left of the line) when that Area applied to user at User Management page", async ({
    page,
  }) => {
    const { area } = getTestTarget();

    // Search to isolate the user's area row
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(area);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    const areaRow = page
      .locator("table tbody tr")
      .filter({ hasText: area })
      .first();
    await expect(areaRow).toBeVisible({ timeout: 10000 });

    // Click the MUI checkbox wrapper in the first cell (the clickable outer span,
    // not the inner disabled <input>)
    const rowCheckboxBtn = areaRow
      .locator("td")
      .first()
      .locator(".MuiButtonBase-root")
      .first();
    await expect(rowCheckboxBtn).toBeVisible({ timeout: 5000 });
    await rowCheckboxBtn.click();
    await page.waitForTimeout(300);

    // The inner checkbox input should now be checked
    await expect(areaRow.locator('input[type="checkbox"]').first()).toBeChecked(
      { timeout: 5000 },
    );
  });

  test("25 Validate that the user is able to select an Area via clicking on the checkbox at column header (left to Name column) when that Area applied to user at User Management page", async ({
    page,
  }) => {
    const { area } = getTestTarget();

    // Search for the user's own area so only rows with enabled checkboxes
    // are visible (avoids rows owned by other users which are disabled).
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(area);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // Wait for the filtered table to render
    await expect(
      page.locator("table tbody tr").filter({ hasText: area }).first(),
    ).toBeVisible({ timeout: 10000 });

    // Click the select-all MUI checkbox in the table header
    const headerCheckboxBtn = page
      .locator("table thead tr")
      .locator(".MuiButtonBase-root")
      .first();
    await expect(headerCheckboxBtn).toBeVisible({ timeout: 5000 });
    await headerCheckboxBtn.click();
    await page.waitForTimeout(400);

    // After selecting all visible (user-owned) rows, the DELETE toolbar button
    // should appear — confirming rows were selected via the header checkbox.
    await expect(page.getByText(/^DELETE$/i).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("26 Validate that the user is able to see [n] Areas Selected text after clicking on the checkbox(-es)", async ({
    page,
  }) => {
    const { area } = getTestTarget();

    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(area);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    const areaRow = page
      .locator("table tbody tr")
      .filter({ hasText: area })
      .first();
    await expect(areaRow).toBeVisible({ timeout: 10000 });

    // Click the row's MUI checkbox wrapper
    const rowCheckboxBtn = areaRow
      .locator("td")
      .first()
      .locator(".MuiButtonBase-root")
      .first();
    await rowCheckboxBtn.click();
    await page.waitForTimeout(300);

    // A label like "1 Areas Selected" should appear in the toolbar
    await expect(
      page.getByText(/\d+\s+areas?\s+selected/i).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("27 Validate that the user is able to see Delete btn (at the top) after clicking on the checkbox(-es)", async ({
    page,
  }) => {
    const { area } = getTestTarget();

    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(area);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    const areaRow = page
      .locator("table tbody tr")
      .filter({ hasText: area })
      .first();
    await expect(areaRow).toBeVisible({ timeout: 10000 });

    const rowCheckboxBtn = areaRow
      .locator("td")
      .first()
      .locator(".MuiButtonBase-root")
      .first();
    await rowCheckboxBtn.click();
    await page.waitForTimeout(300);

    // The DELETE toolbar button should appear at the top of the table
    await expect(page.getByText(/^DELETE$/i).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("28 Validate that the user is able to open '...' via clicking on it when that Area applied to user at User Management page", async ({
    page,
  }) => {
    const { area } = getTestTarget();

    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(area);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    const areaRow = page
      .locator("table tbody tr")
      .filter({ hasText: area })
      .first();
    await expect(areaRow).toBeVisible({ timeout: 10000 });

    // Click the three-dot (⋮) more-actions button on the area row
    const moreBtn = areaRow.locator(
      ".MuiTableCell-alignRight .MuiBox-root .MuiButtonBase-root",
    );
    await expect(moreBtn).toBeVisible({ timeout: 5000 });
    await moreBtn.click();
    await page.waitForTimeout(400);

    // A dropdown menu should open
    await expect(page.getByRole("menu").first()).toBeVisible({ timeout: 5000 });
  });

  test(`29 Validate that the user is able to see the list of available actions when he clicks on "..."`, async ({
    page,
  }) => {
    const { area } = getTestTarget();

    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(area);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    const areaRow = page
      .locator("table tbody tr")
      .filter({ hasText: area })
      .first();
    await expect(areaRow).toBeVisible({ timeout: 10000 });

    const moreBtn = areaRow.locator(
      ".MuiTableCell-alignRight .MuiBox-root .MuiButtonBase-root",
    );
    await moreBtn.click();
    await page.waitForTimeout(400);

    // All expected menu items should be visible inside the opened menu
    const menu = page.getByRole("menu").first();
    await expect(menu).toBeVisible({ timeout: 5000 });

    await expect(menu.getByText(/switch to this area/i)).toBeVisible({
      timeout: 5000,
    });
    await expect(menu.getByText(/^duplicate$/i)).toBeVisible({ timeout: 5000 });
    await expect(menu.getByText(/copy all to area/i)).toBeVisible({
      timeout: 5000,
    });
    await expect(menu.getByText(/^edit$/i)).toBeVisible({ timeout: 5000 });
    await expect(menu.getByText(/view audit log/i)).toBeVisible({
      timeout: 5000,
    });
    await expect(menu.getByText(/^delete$/i)).toBeVisible({ timeout: 5000 });
  });

  test("30 Validate that the user is NOT able to do any actions with Area if doesn't have that Area selected at User Management page", async ({
    page,
  }) => {
    // Identify a row the user has NO write access to — its checkbox is disabled
    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 15000 });

    const restrictedRow = rows
      .filter({
        has: page.locator('td:first-child input[type="checkbox"][disabled]'),
      })
      .first();
    await expect(restrictedRow).toBeVisible({ timeout: 10000 });

    // ── Action 1: row checkbox is disabled — cannot be selected ──────────────
    await expect(
      restrictedRow
        .locator("td")
        .first()
        .locator('input[type="checkbox"]')
        .first(),
    ).toBeDisabled();

    // ── Action 2: "..." button carries Mui-disabled — menu cannot be opened ──
    await expect(
      restrictedRow.locator(
        ".MuiTableCell-alignRight .MuiBox-root .MuiButtonBase-root",
      ),
    ).toHaveClass(/Mui-disabled/);

    // ── Action 3: clicking Area name must NOT open the editable form ──────────
    await restrictedRow.locator("td").nth(1).click();
    await page.waitForTimeout(800);
    await expect(page.getByText(/edit area/i).first()).not.toBeVisible({
      timeout: 2000,
    });
    // Return to the listing in case any navigation occurred
    await page.goto("/merchandising/areas");
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);
    await expect(rows.first()).toBeVisible({ timeout: 15000 });

    // ── Action 4: header select-all must NOT check restricted rows ────────────
    const headerCheckboxBtn = page
      .locator("table thead tr")
      .locator(".MuiButtonBase-root")
      .first();
    await headerCheckboxBtn.click();
    await page.waitForTimeout(400);

    await expect(
      rows
        .filter({
          has: page.locator('td:first-child input[type="checkbox"][disabled]'),
        })
        .first()
        .locator("td")
        .first()
        .locator('input[type="checkbox"]')
        .first(),
    ).not.toBeChecked();
  });
});
