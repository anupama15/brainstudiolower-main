import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";

const CREATE_AREA_COLLECTION =
  process.env.TEST_ENV === "upper"
    ? "productionproduct"
    : "productsClothingTest";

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

test.describe("Area Management — Create Metadata", () => {
  test.setTimeout(180000);

  test.beforeEach(async ({ page }) => {
    await goToAreaManagement(page);
  });

  test("118 Validate that the user is able to see an enabled ADD NEW+ button in the METADATA section when the Key and Value fields are filled in", async ({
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

    // Locate the METADATA section
    await expect(page.getByText(/metadata/i).first()).toBeVisible({
      timeout: 5000,
    });

    // Fill in the Key field (first input inside the metadata table/section)
    const keyInput = page
      .locator("table")
      .last()
      .locator('input[placeholder*="key" i], input[name*="key" i]')
      .or(page.locator("table").last().locator("input").first())
      .first();
    await keyInput.fill("testKey");
    await page.waitForTimeout(200);

    // Fill in the Value field (second input inside the metadata table/section)
    const valueInput = page
      .locator("table")
      .last()
      .locator('input[placeholder*="value" i], input[name*="value" i]')
      .or(page.locator("table").last().locator("input").nth(1))
      .first();
    await valueInput.fill("testValue");
    await page.waitForTimeout(200);

    // The ADD NEW+ button should be enabled
    const addNewBtn = page
      .getByRole("button", { name: /add new\+?/i })
      .or(page.getByRole("button", { name: /\+\s*add new/i }))
      .first();
    await expect(addNewBtn).toBeVisible({ timeout: 5000 });
    await expect(addNewBtn).toBeEnabled({ timeout: 5000 });
  });

  test("119 Validate that the user is able to click the ADD NEW+ button when Key and Value fields are filled in and a new empty row is added to the METADATA table", async ({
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

    // Count the initial number of rows in the metadata table
    const metadataTable = page.locator("table").last();
    const initialRowCount = await metadataTable.locator("tbody tr").count();

    // Fill in Key and Value fields
    const keyInput = page
      .locator("table")
      .last()
      .locator('input[placeholder*="key" i], input[name*="key" i]')
      .or(page.locator("table").last().locator("input").first())
      .first();
    await keyInput.fill("testKey");
    await page.waitForTimeout(200);

    const valueInput = page
      .locator("table")
      .last()
      .locator('input[placeholder*="value" i], input[name*="value" i]')
      .or(page.locator("table").last().locator("input").nth(1))
      .first();
    await valueInput.fill("testValue");
    await page.waitForTimeout(200);

    // Click the ADD NEW+ button
    const addNewBtn = page
      .getByRole("button", { name: /add new\+?/i })
      .or(page.getByRole("button", { name: /\+\s*add new/i }))
      .first();
    await expect(addNewBtn).toBeEnabled({ timeout: 5000 });
    await addNewBtn.click();
    await page.waitForTimeout(400);

    // A new row should have been added to the metadata table
    const newRowCount = await metadataTable.locator("tbody tr").count();
    expect(newRowCount).toBeGreaterThan(initialRowCount);
  });

  test("120 Validate that the entered Key and Value values appear as a row under the Key and Value fields after clicking ADD NEW+", async ({
    page,
  }) => {
    const testKey = "myMetaKey";
    const testValue = "myMetaValue";

    // Open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Fill in Key and Value fields
    const keyInput = page
      .locator("table")
      .last()
      .locator('input[placeholder*="key" i], input[name*="key" i]')
      .or(page.locator("table").last().locator("input").first())
      .first();
    await keyInput.fill(testKey);
    await page.waitForTimeout(200);

    const valueInput = page
      .locator("table")
      .last()
      .locator('input[placeholder*="value" i], input[name*="value" i]')
      .or(page.locator("table").last().locator("input").nth(1))
      .first();
    await valueInput.fill(testValue);
    await page.waitForTimeout(200);

    // Click ADD NEW+
    const addNewBtn = page
      .getByRole("button", { name: /add new\+?/i })
      .or(page.getByRole("button", { name: /\+\s*add new/i }))
      .first();
    await expect(addNewBtn).toBeEnabled({ timeout: 5000 });
    await addNewBtn.click();
    await page.waitForTimeout(400);

    // The entered Key and Value must appear in the table body
    const metadataTable = page.locator("table").last();
    await expect(metadataTable.getByText(testKey).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(metadataTable.getByText(testValue).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("122 Validate that the user is able to click the EDIT button to edit an existing Key and Value in the METADATA table", async ({
    page,
  }) => {
    const testKey = "editableKey";
    const testValue = "editableValue";
    const updatedKey = "updatedKey";
    const updatedValue = "updatedValue";

    // Open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Fill in Key and Value and click ADD NEW+ to create a metadata row
    const keyInput = page
      .locator("table")
      .last()
      .locator('input[placeholder*="key" i], input[name*="key" i]')
      .or(page.locator("table").last().locator("input").first())
      .first();
    await keyInput.fill(testKey);
    await page.waitForTimeout(200);

    const valueInput = page
      .locator("table")
      .last()
      .locator('input[placeholder*="value" i], input[name*="value" i]')
      .or(page.locator("table").last().locator("input").nth(1))
      .first();
    await valueInput.fill(testValue);
    await page.waitForTimeout(200);

    const addNewBtn = page
      .getByRole("button", { name: /add new\+?/i })
      .or(page.getByRole("button", { name: /\+\s*add new/i }))
      .first();
    await expect(addNewBtn).toBeEnabled({ timeout: 5000 });
    await addNewBtn.click();
    await page.waitForTimeout(400);

    // Locate the saved row and click its EDIT button
    const metadataTable = page.locator("table").last();
    const savedRow = metadataTable
      .locator("tbody tr")
      .filter({ hasText: testKey })
      .first();
    await expect(savedRow).toBeVisible({ timeout: 5000 });

    const editBtn = savedRow
      .getByRole("button", { name: /^edit$/i })
      .or(savedRow.locator('[aria-label*="edit" i]'))
      .first();
    await expect(editBtn).toBeVisible({ timeout: 5000 });
    await editBtn.click();
    await page.waitForTimeout(400);

    // After clicking EDIT the row renders inputs + Save/Cancel —
    // re-locate by finding the row that now contains the Save button
    const editRow = metadataTable
      .locator("tbody tr")
      .filter({ has: page.getByRole("button", { name: /^save$/i }) })
      .first();
    await expect(editRow).toBeVisible({ timeout: 5000 });

    // Update Key and Value
    const editKeyInput = editRow.locator("input").first();
    await editKeyInput.clear();
    await editKeyInput.fill(updatedKey);
    await page.waitForTimeout(200);

    const editValueInput = editRow.locator("input").nth(1);
    await editValueInput.clear();
    await editValueInput.fill(updatedValue);
    await page.waitForTimeout(200);

    // Click Save
    await editRow
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await page.waitForTimeout(400);

    // The updated Key and Value must appear in the table
    await expect(metadataTable.getByText(updatedKey).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(metadataTable.getByText(updatedValue).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("123 Validate that the user is able to edit Key and Value, click SAVE and the changes are saved successfully", async ({
    page,
  }) => {
    const testKey = "originalKey";
    const testValue = "originalValue";
    const updatedKey = "savedKey";
    const updatedValue = "savedValue";

    // Open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Create a metadata row
    const keyInput = page
      .locator("table")
      .last()
      .locator('input[placeholder*="key" i], input[name*="key" i]')
      .or(page.locator("table").last().locator("input").first())
      .first();
    await keyInput.fill(testKey);
    await page.waitForTimeout(200);

    const valueInput = page
      .locator("table")
      .last()
      .locator('input[placeholder*="value" i], input[name*="value" i]')
      .or(page.locator("table").last().locator("input").nth(1))
      .first();
    await valueInput.fill(testValue);
    await page.waitForTimeout(200);

    const addNewBtn = page
      .getByRole("button", { name: /add new\+?/i })
      .or(page.getByRole("button", { name: /\+\s*add new/i }))
      .first();
    await expect(addNewBtn).toBeEnabled({ timeout: 5000 });
    await addNewBtn.click();
    await page.waitForTimeout(400);

    const metadataTable = page.locator("table").last();

    // Click EDIT on the saved row
    const savedRow = metadataTable
      .locator("tbody tr")
      .filter({ hasText: testKey })
      .first();
    await expect(savedRow).toBeVisible({ timeout: 5000 });

    const editBtn = savedRow
      .getByRole("button", { name: /^edit$/i })
      .or(savedRow.locator('[aria-label*="edit" i]'))
      .first();
    await expect(editBtn).toBeVisible({ timeout: 5000 });
    await editBtn.click();
    await page.waitForTimeout(400);

    // Re-locate the row in edit mode (has Save button)
    const editRow = metadataTable
      .locator("tbody tr")
      .filter({ has: page.getByRole("button", { name: /^save$/i }) })
      .first();
    await expect(editRow).toBeVisible({ timeout: 5000 });

    // Update Key and Value
    const editKeyInput = editRow.locator("input").first();
    await editKeyInput.clear();
    await editKeyInput.fill(updatedKey);
    await page.waitForTimeout(200);

    const editValueInput = editRow.locator("input").nth(1);
    await editValueInput.clear();
    await editValueInput.fill(updatedValue);
    await page.waitForTimeout(200);

    // Click SAVE
    await editRow
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await page.waitForTimeout(400);

    // The row must no longer be in edit mode (no Save button visible)
    await expect(
      metadataTable.getByRole("button", { name: /^save$/i }),
    ).toBeHidden({ timeout: 5000 });

    // The updated Key and Value must be persisted as saved text in the table
    await expect(metadataTable.getByText(updatedKey).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(metadataTable.getByText(updatedValue).first()).toBeVisible({
      timeout: 5000,
    });

    // The original Key and Value must no longer appear
    await expect(metadataTable.getByText(testKey)).toBeHidden({
      timeout: 5000,
    });
    await expect(metadataTable.getByText(testValue)).toBeHidden({
      timeout: 5000,
    });
  });

  test("125 Validate that the user is able to click the DELETE button to delete an existing Key and Value from the METADATA table", async ({
    page,
  }) => {
    const testKey = "deleteableKey";
    const testValue = "deleteableValue";

    // Open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Create a metadata row
    const keyInput = page
      .locator("table")
      .last()
      .locator('input[placeholder*="key" i], input[name*="key" i]')
      .or(page.locator("table").last().locator("input").first())
      .first();
    await keyInput.fill(testKey);
    await page.waitForTimeout(200);

    const valueInput = page
      .locator("table")
      .last()
      .locator('input[placeholder*="value" i], input[name*="value" i]')
      .or(page.locator("table").last().locator("input").nth(1))
      .first();
    await valueInput.fill(testValue);
    await page.waitForTimeout(200);

    const addNewBtn = page
      .getByRole("button", { name: /add new\+?/i })
      .or(page.getByRole("button", { name: /\+\s*add new/i }))
      .first();
    await expect(addNewBtn).toBeEnabled({ timeout: 5000 });
    await addNewBtn.click();
    await page.waitForTimeout(400);

    const metadataTable = page.locator("table").last();

    // Confirm the row was added
    const savedRow = metadataTable
      .locator("tbody tr")
      .filter({ hasText: testKey })
      .first();
    await expect(savedRow).toBeVisible({ timeout: 5000 });

    // Count rows before deletion
    const rowsBefore = await metadataTable.locator("tbody tr").count();

    // Click the DELETE button on the saved row
    const deleteBtn = savedRow
      .getByRole("button", { name: /^delete$/i })
      .or(savedRow.locator('[aria-label*="delete" i]'))
      .first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();
    await page.waitForTimeout(400);

    // The row must no longer appear in the table
    await expect(
      metadataTable.locator("tbody tr").filter({ hasText: testKey }),
    ).toBeHidden({ timeout: 5000 });

    // Row count must have decreased
    const rowsAfter = await metadataTable.locator("tbody tr").count();
    expect(rowsAfter).toBeLessThan(rowsBefore);
  });

  test("126 Validate that the Key and Value values are successfully deleted and no longer appear in the METADATA table", async ({
    page,
  }) => {
    const testKey = "removedKey";
    const testValue = "removedValue";

    // Open the Create An Area page
    await page
      .getByRole("link", { name: /^create$/i })
      .or(page.getByRole("button", { name: /^create$/i }))
      .first()
      .click();
    await page.waitForURL(/_create|\/create|\/new/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    // Create a metadata row
    const keyInput = page
      .locator("table")
      .last()
      .locator('input[placeholder*="key" i], input[name*="key" i]')
      .or(page.locator("table").last().locator("input").first())
      .first();
    await keyInput.fill(testKey);
    await page.waitForTimeout(200);

    const valueInput = page
      .locator("table")
      .last()
      .locator('input[placeholder*="value" i], input[name*="value" i]')
      .or(page.locator("table").last().locator("input").nth(1))
      .first();
    await valueInput.fill(testValue);
    await page.waitForTimeout(200);

    const addNewBtn = page
      .getByRole("button", { name: /add new\+?/i })
      .or(page.getByRole("button", { name: /\+\s*add new/i }))
      .first();
    await expect(addNewBtn).toBeEnabled({ timeout: 5000 });
    await addNewBtn.click();
    await page.waitForTimeout(400);

    const metadataTable = page.locator("table").last();

    // Verify the row exists before deletion
    const savedRow = metadataTable
      .locator("tbody tr")
      .filter({ hasText: testKey })
      .first();
    await expect(savedRow).toBeVisible({ timeout: 5000 });
    await expect(metadataTable.getByText(testKey).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(metadataTable.getByText(testValue).first()).toBeVisible({
      timeout: 5000,
    });

    // Click DELETE
    const deleteBtn = savedRow
      .getByRole("button", { name: /^delete$/i })
      .or(savedRow.locator('[aria-label*="delete" i]'))
      .first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();
    await page.waitForTimeout(400);

    // Key and Value must no longer appear anywhere in the table
    await expect(metadataTable.getByText(testKey)).toBeHidden({
      timeout: 5000,
    });
    await expect(metadataTable.getByText(testValue)).toBeHidden({
      timeout: 5000,
    });
  });

  test("127 Validate that pagination works correctly for the METADATA section after adding at least 25 rows", async ({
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

    const metadataTable = page.locator("table").last();

    // Add 25 metadata rows to trigger pagination
    for (let i = 1; i <= 25; i++) {
      // Scroll ADD NEW + button into view so inputs are visible
      const addNewBtn = page
        .getByRole("button", { name: /add new\+?/i })
        .or(page.getByRole("button", { name: /\+\s*add new/i }))
        .first();
      await addNewBtn.scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);

      // Fill Key — use fresh locator each iteration
      const keyInput = page
        .locator("table")
        .last()
        .locator('input[placeholder="Key"], input[placeholder="key"]')
        .or(page.locator("table").last().locator("input").first())
        .first();
      await keyInput.scrollIntoViewIfNeeded();
      await keyInput.click();
      await keyInput.fill(`key${i}`);
      await page.waitForTimeout(150);

      // Fill Value
      const valueInput = page
        .locator("table")
        .last()
        .locator('input[placeholder="Value"], input[placeholder="value"]')
        .or(page.locator("table").last().locator("input").nth(1))
        .first();
      await valueInput.click();
      await valueInput.fill(`value${i}`);
      await page.waitForTimeout(150);

      await expect(addNewBtn).toBeEnabled({ timeout: 5000 });
      await addNewBtn.click();
      await page.waitForTimeout(300);
    }

    // Scroll to pagination controls
    await page
      .getByText(/rows per page|rows$/i)
      .first()
      .scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);

    // Pagination must show "X - Y of Z" and "of 2" (two pages)
    await expect(page.getByText(/\d+ - \d+ of \d+/).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByText(/of 2/i).first()).toBeVisible({
      timeout: 5000,
    });

    // Find the pagination container — a div that contains both the "Rows"
    // label and navigation buttons (<<, <, >, >>)
    const paginationRow = page
      .locator("div")
      .filter({ hasText: /Rows/ })
      .filter({ has: page.locator("button") })
      .last();

    const paginationBtns = paginationRow.locator("button");
    const btnCount = await paginationBtns.count();

    // Next page = second-to-last button (>>= last, >=second-to-last)
    const nextPageBtn = paginationBtns.nth(btnCount - 2);
    await expect(nextPageBtn).toBeVisible({ timeout: 5000 });
    await expect(nextPageBtn).toBeEnabled({ timeout: 5000 });

    // Click next page
    await nextPageBtn.click();
    await page.waitForTimeout(400);

    // Should now be on page 2 — prev button (index 1 = <) must be enabled
    const prevPageBtn = paginationBtns.nth(1);
    await expect(prevPageBtn).toBeVisible({ timeout: 5000 });
    await expect(prevPageBtn).toBeEnabled({ timeout: 5000 });

    // Click previous page to go back
    await prevPageBtn.click();
    await page.waitForTimeout(400);

    // Should be back on page 1 — first row key1 must be visible
    await expect(metadataTable.getByText("key1").first()).toBeVisible({
      timeout: 5000,
    });
  });
});
