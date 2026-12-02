import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

async function ensureCollectionAndArea(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/rules/${collection}/${area}`);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForLoadState("networkidle");

  const pageContent = await page.content();
  if (!pageContent.includes(area)) {
    const areaDropdown = page
      .locator(
        '[data-testid="area-select"], [aria-label*="area" i], [aria-label*="Area" i]',
      )
      .first();
    await areaDropdown.click();
    await page.waitForTimeout(500);

    const searchInput = page.locator('input[placeholder="Search"]').last();
    await searchInput.fill(area);
    await page.waitForTimeout(500);

    await page.getByRole("option", { name: new RegExp(area, "i") }).click();
    await page.waitForLoadState("networkidle");

    await page
      .locator('button:has-text("APPLY"):not([disabled])')
      .first()
      .click();
    await page.waitForLoadState("networkidle");
  }
}

// Frozen (always-visible) fields that cannot be hidden or reordered
const FROZEN_FIELDS = ["Status", "Priority", "Name", "Tag"];

// Optional fields that can be toggled and reordered
const MOVABLE_FIELDS = [
  "Instance",
  "Revenue ($)",
  "CTR",
  "Last Modified",
  "Modified By",
  "A/B Test",
  "Content",
  "Created By",
  "Created date",
];

// Helper: open the Customize View drawer and return the dialog panel locator.
async function openCustomizeView(page: Page) {
  const customizeBtn = page
    .locator("button")
    .filter({ hasText: /customize view/i })
    .first();
  await customizeBtn.waitFor({ state: "visible", timeout: 10000 });
  await customizeBtn.click();
  await page.waitForTimeout(500);

  const panel = page.locator('[role="dialog"]');
  await panel.waitFor({ state: "visible", timeout: 5000 });
  return panel;
}

test.describe("Rule Table — Customize View", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
    await page.waitForSelector("text=Rules", { timeout: 10000 });
    await page.waitForLoadState("networkidle");
  });

  test("154[CC] Validate that the user is able to see the list of fields after going to MERCHANDISING -> Rules page -> Customize view", async ({
    page,
  }) => {
    const panel = await openCustomizeView(page);

    // 1. "Customize View" heading / title text
    await expect(panel.getByText(/customize view/i).first()).toBeVisible({
      timeout: 5000,
    });

    // 2. "Configure Fields" text
    await expect(panel.getByText(/configure fields/i).first()).toBeVisible({
      timeout: 5000,
    });

    // 3. Search input
    await expect(
      panel.locator('input[type="text"], input[type="search"]').first(),
    ).toBeVisible({ timeout: 5000 });

    // 4. SELECT ALL / DESELECT ALL — single toggle button (shows one or the other)
    await expect(
      panel.getByRole("button", { name: /select all|deselect all/i }),
    ).toBeVisible({ timeout: 5000 });

    // 5. All expected field checkboxes
    const allFields = [...FROZEN_FIELDS, ...MOVABLE_FIELDS];
    for (const field of allFields) {
      await expect(
        panel.getByText(new RegExp(`^${escapeRegex(field)}$`, "i")).first(),
      ).toBeVisible({ timeout: 5000 });
    }

    // 6. CANCEL button
    await expect(panel.getByRole("button", { name: /^cancel$/i })).toBeVisible({
      timeout: 5000,
    });

    // 7. APPLY button
    await expect(panel.getByRole("button", { name: /^apply$/i })).toBeVisible({
      timeout: 5000,
    });

    // Cleanup
    await panel.getByRole("button", { name: /^cancel$/i }).click();
  });

  test("155[CC] Validate that the user is able to see disabled Status, Priority, Name, Tag checkboxes", async ({
    page,
  }) => {
    const panel = await openCustomizeView(page);

    for (const field of FROZEN_FIELDS) {
      const label = panel
        .locator("label")
        .filter({ hasText: new RegExp(`^${field}$`, "i") })
        .first();
      await label.waitFor({ state: "visible", timeout: 5000 });

      const checkbox = label.locator('input[type="checkbox"]').first();
      await expect(checkbox).toBeDisabled({ timeout: 3000 });
    }

    // Cleanup
    await panel.getByRole("button", { name: /^cancel$/i }).click();
  });

  test("156[CC] Validate that the user is NOT able to move up/down Status, Priority, Name, Tag checkboxes", async ({
    page,
  }) => {
    const panel = await openCustomizeView(page);

    for (const field of FROZEN_FIELDS) {
      // Find the row/container for this field
      const fieldRow = panel
        .locator("label")
        .filter({ hasText: new RegExp(`^${field}$`, "i") })
        .first()
        .locator("..")
        .locator("..");

      // Assert no move up / move down buttons exist within the frozen field row
      const moveUpBtn = fieldRow.locator(
        'button[aria-label*="up" i], button[aria-label*="move up" i]',
      );
      const moveDownBtn = fieldRow.locator(
        'button[aria-label*="down" i], button[aria-label*="move down" i]',
      );

      await expect(moveUpBtn).toHaveCount(0, { timeout: 3000 });
      await expect(moveDownBtn).toHaveCount(0, { timeout: 3000 });
    }

    // Cleanup
    await panel.getByRole("button", { name: /^cancel$/i }).click();
  });

  test("157[CC] Validate that the user is able to see enabled Instance, Revenue ($), CTR, Last Modified, Modified By, A/B Test, Content, Created By, Created date checkboxes", async ({
    page,
  }) => {
    const panel = await openCustomizeView(page);

    // First, click SELECT ALL to ensure all movable fields are visible/enabled
    const selectAllBtn = panel.getByRole("button", { name: /select all/i });
    await selectAllBtn.waitFor({ state: "visible", timeout: 5000 });
    await selectAllBtn.click();
    await page.waitForTimeout(300);

    for (const field of MOVABLE_FIELDS) {
      const label = panel
        .locator("label")
        .filter({ hasText: new RegExp(escapeRegex(field), "i") })
        .first();
      await label.waitFor({ state: "visible", timeout: 5000 });

      const checkbox = label.locator('input[type="checkbox"]').first();
      await expect(checkbox).toBeEnabled({ timeout: 3000 });
    }

    // Cleanup — cancel to discard SELECT ALL
    await panel.getByRole("button", { name: /^cancel$/i }).click();
  });

  test("158[CC] Validate that the user is able to move up/down Instance, Revenue ($), CTR, Last Modified, Modified By, A/B Test, Content, Created By, Created date checkboxes", async ({
    page,
  }) => {
    const panel = await openCustomizeView(page);

    for (const field of MOVABLE_FIELDS) {
      // Go ONE level up from the label to the row container, then find the drag handle button.
      // Movable field rows have an ENABLED icon button; frozen rows have it DISABLED.
      const fieldRow = panel
        .locator("label")
        .filter({ hasText: new RegExp(escapeRegex(field), "i") })
        .first()
        .locator("..");

      const handleBtn = fieldRow.locator("button").first();
      await expect(handleBtn).toBeEnabled({ timeout: 3000 });
    }

    // Cleanup
    await panel.getByRole("button", { name: /^cancel$/i }).click();
  });

  test("159[CC] Validate that the user is able to select/deselect any checkbox via clicking on checkbox Name", async ({
    page,
  }) => {
    const panel = await openCustomizeView(page);

    // Use "Instance" as the test field (first movable field)
    const field = "Instance";
    const label = panel
      .locator("label")
      .filter({ hasText: new RegExp(`^${field}$`, "i") })
      .first();
    await label.waitFor({ state: "visible", timeout: 5000 });

    const checkbox = label.locator('input[type="checkbox"]').first();
    const initialState = await checkbox.isChecked();

    // Click on the label text (the visible name) — toggles the checkbox
    const labelText = label.getByText(new RegExp(`^${field}$`, "i")).first();
    await labelText.click();
    await page.waitForTimeout(200);

    // Assert the state has toggled
    await expect(checkbox).toBeChecked({ checked: !initialState });

    // Cleanup — cancel to discard changes
    await panel.getByRole("button", { name: /^cancel$/i }).click();
  });

  test("160[CC] Validate that the user is able to select/deselect any checkbox via clicking on checkbox foursquare", async ({
    page,
  }) => {
    const panel = await openCustomizeView(page);

    // Use "CTR" as the test field
    const field = "CTR";
    const label = panel
      .locator("label")
      .filter({ hasText: new RegExp(`^${field}$`, "i") })
      .first();
    await label.waitFor({ state: "visible", timeout: 5000 });

    const checkbox = label.locator('input[type="checkbox"]').first();
    const initialState = await checkbox.isChecked();

    // Click directly on the checkbox input (the foursquare/box element)
    await checkbox.click({ force: true });
    await page.waitForTimeout(200);

    // Assert the state has toggled
    await expect(checkbox).toBeChecked({ checked: !initialState });

    // Cleanup — cancel to discard changes
    await panel.getByRole("button", { name: /^cancel$/i }).click();
  });

  test("161[CC] Validate that the user is able to see ALL checkboxes selected after clicking on SELECT ALL btn", async ({
    page,
  }) => {
    const panel = await openCustomizeView(page);

    // Click SELECT ALL
    const selectAllBtn = panel.getByRole("button", { name: /select all/i });
    await selectAllBtn.waitFor({ state: "visible", timeout: 5000 });
    await selectAllBtn.click();
    await page.waitForTimeout(300);

    // Assert all checkboxes (frozen + movable) are checked
    const allFields = [...FROZEN_FIELDS, ...MOVABLE_FIELDS];
    for (const field of allFields) {
      const label = panel
        .locator("label")
        .filter({ hasText: new RegExp(escapeRegex(field), "i") })
        .first();
      const checkbox = label.locator('input[type="checkbox"]').first();
      await expect(checkbox).toBeChecked({ timeout: 3000 });
    }

    // Cleanup — cancel to discard
    await panel.getByRole("button", { name: /^cancel$/i }).click();
  });

  test("162[CC] Validate that the user is able to see ALL checkboxes DEselected (except frozen ones) after clicking on DESELECT ALL btn", async ({
    page,
  }) => {
    const panel = await openCustomizeView(page);

    // The toggle button reads "Select All" when not everything is selected.
    // Click it once to select all — it then changes to "Deselect All".
    const toggleBtn = panel.getByRole("button", {
      name: /select all|deselect all/i,
    });
    await toggleBtn.waitFor({ state: "visible", timeout: 5000 });
    const btnText = await toggleBtn.textContent();
    if (/select all/i.test(btnText ?? "")) {
      await toggleBtn.click(); // select all first
      await page.waitForTimeout(300);
    }
    // Now click Deselect All
    const deselectAllBtn = panel.getByRole("button", { name: /deselect all/i });
    await deselectAllBtn.waitFor({ state: "visible", timeout: 5000 });
    await deselectAllBtn.click();
    await page.waitForTimeout(300);

    // Assert movable fields are unchecked
    for (const field of MOVABLE_FIELDS) {
      const label = panel
        .locator("label")
        .filter({ hasText: new RegExp(escapeRegex(field), "i") })
        .first();
      const checkbox = label.locator('input[type="checkbox"]').first();
      await expect(checkbox).not.toBeChecked({ timeout: 3000 });
    }

    // Assert frozen fields are still checked (cannot be deselected)
    for (const field of FROZEN_FIELDS) {
      const label = panel
        .locator("label")
        .filter({ hasText: new RegExp(`^${field}$`, "i") })
        .first();
      const checkbox = label.locator('input[type="checkbox"]').first();
      await expect(checkbox).toBeChecked({ timeout: 3000 });
    }

    // Cleanup — cancel to discard
    await panel.getByRole("button", { name: /^cancel$/i }).click();
  });

  test("163[CC] Validate that changing in selection/deselection checkboxes is applied just after clicking on APPLY btn", async ({
    page,
  }) => {
    // Step 1: Open Customize View and note the initial visibility of "Revenue ($)" column
    let panel = await openCustomizeView(page);

    const revenueLabel = panel
      .locator("label")
      .filter({ hasText: /^revenue/i })
      .first();
    await revenueLabel.waitFor({ state: "visible", timeout: 5000 });
    const revenueCheckbox = revenueLabel
      .locator('input[type="checkbox"]')
      .first();
    const wasChecked = await revenueCheckbox.isChecked();

    // Step 2: Toggle the "Revenue ($)" checkbox
    await revenueCheckbox.click({ force: true });
    await page.waitForTimeout(200);

    // Step 3: Click APPLY
    await panel.getByRole("button", { name: /^apply$/i }).click();
    await page.waitForTimeout(500);
    await page.waitForLoadState("networkidle");

    // Step 4: Assert the column visibility changed in the table header
    const revenueHeader = page
      .locator("th")
      .filter({ hasText: /revenue/i })
      .first();

    if (wasChecked) {
      // We unchecked it — column should now be hidden
      await expect(revenueHeader).not.toBeVisible({ timeout: 5000 });
    } else {
      // We checked it — column should now be visible
      await expect(revenueHeader).toBeVisible({ timeout: 5000 });
    }

    // Cleanup — restore original state
    panel = await openCustomizeView(page);
    const revenueLabel2 = panel
      .locator("label")
      .filter({ hasText: /^revenue/i })
      .first();
    const revenueCheckbox2 = revenueLabel2
      .locator('input[type="checkbox"]')
      .first();
    const currentState = await revenueCheckbox2.isChecked();
    if (currentState !== wasChecked) {
      await revenueCheckbox2.click({ force: true });
      await page.waitForTimeout(200);
    }
    await panel.getByRole("button", { name: /^apply$/i }).click();
    await page.waitForTimeout(500);
  });

  test("164[CC] Validate that changing in selection/deselection checkboxes is NOT applied after clicking on CANCEL btn", async ({
    page,
  }) => {
    // Step 1: Open Customize View and record initial state of "CTR" column
    const panel = await openCustomizeView(page);

    const ctrLabel = panel
      .locator("label")
      .filter({ hasText: /^ctr$/i })
      .first();
    await ctrLabel.waitFor({ state: "visible", timeout: 5000 });
    const ctrCheckbox = ctrLabel.locator('input[type="checkbox"]').first();
    const wasChecked = await ctrCheckbox.isChecked();

    // Step 2: Toggle the "CTR" checkbox
    await ctrCheckbox.click({ force: true });
    await page.waitForTimeout(200);

    // Verify it toggled inside the panel
    await expect(ctrCheckbox).toBeChecked({ checked: !wasChecked });

    // Step 3: Click CANCEL — change should NOT be applied
    await panel.getByRole("button", { name: /^cancel$/i }).click();
    await page.waitForTimeout(300);

    // Step 4: Assert the column visibility in the table is unchanged
    const ctrHeader = page.locator("th").filter({ hasText: /^ctr$/i }).first();

    if (wasChecked) {
      // Was visible before — should still be visible after CANCEL
      await expect(ctrHeader).toBeVisible({ timeout: 5000 });
    } else {
      // Was hidden before — should still be hidden after CANCEL
      await expect(ctrHeader).not.toBeVisible({ timeout: 5000 });
    }
  });

  test("165[CC] Validate that the user can search for any checkbox in a search line", async ({
    page,
  }) => {
    const panel = await openCustomizeView(page);

    // Step 1: Type "last" into the search input
    const searchInput = panel
      .locator('input[type="text"], input[type="search"]')
      .first();
    await searchInput.waitFor({ state: "visible", timeout: 5000 });
    await searchInput.fill("last");
    await page.waitForTimeout(300);

    // Step 2: Assert "Last Modified" label is visible
    await expect(panel.getByText(/last modified/i).first()).toBeVisible({
      timeout: 3000,
    });

    // Step 3: Assert unrelated fields (e.g. "CTR", "Instance") are hidden
    await expect(
      panel.locator("label").filter({ hasText: /^ctr$/i }),
    ).not.toBeVisible({ timeout: 3000 });
    await expect(
      panel.locator("label").filter({ hasText: /^instance$/i }),
    ).not.toBeVisible({ timeout: 3000 });

    // Step 4: Clear the search and assert all fields are visible again
    await searchInput.fill("");
    await page.waitForTimeout(300);
    await expect(
      panel.locator("label").filter({ hasText: /^ctr$/i }).first(),
    ).toBeVisible({ timeout: 3000 });

    // Cleanup
    await panel.getByRole("button", { name: /^cancel$/i }).click();
  });
});

/** Escapes special regex characters in a field name (e.g. "Revenue ($)"). */
function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
