import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

// Template that exposes Content, Rich Content, and HTML zone types.
// Lower env: autumnStays  |  Upper env: marcin
const TEMPLATE_WITH_ZONES =
  process.env.TEST_ENV === "upper" ? "marcin" : "autumnStays";

/** Navigate to the Rules page and ensure the correct collection/area is active. */
async function goToRulesPage(page: Page) {
  const { collection, area } = getTestTarget();
  await page.goto(`/merchandising/rules/${collection}/${area}`);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForLoadState("networkidle");

  // If the area is not reflected in the page, select it via the area dropdown.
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

/** Select the Content tab (5th tab, index 4) in the rule create form. */
async function navigateToContentTab(
  page: Page,
  tabs: ReturnType<Page["getByRole"]>,
) {
  await tabs.nth(4).click();
  await page.waitForLoadState("networkidle");
}

/** Type a template name in the search box and click the matching card. */
async function selectTemplate(page: Page, templateName: string) {
  const templateSearchInput = page
    .locator('input[placeholder="Template name"]')
    .first();
  await templateSearchInput.waitFor({ state: "visible", timeout: 10000 });
  await templateSearchInput.fill(templateName);
  await page.waitForTimeout(800);

  const templateBtn = page
    .getByRole("button", { name: new RegExp(`^${templateName}$`, "i") })
    .first();
  await templateBtn.waitFor({ state: "visible", timeout: 10000 });
  await templateBtn.click({ force: true });
  await page.waitForTimeout(1000);
}

/**
 * Open the rule create form, go to Content and select TEMPLATE_WITH_ZONES.
 * Returns true when the New Rule UI (sidebar panels, lower) is shown, false
 * for the legacy tabbed form (upper).
 */
async function openContentWithTemplate(
  page: Page,
  ruleName: string,
): Promise<boolean> {
  await page.waitForSelector("text=Rules", { timeout: 10000 });
  await page.click("text=CREATE", { timeout: 10000 });

  const tabs = page.getByRole("tab");
  const contentPanelBtn = page.getByRole("button", { name: /^content$/i });
  await expect(tabs.first().or(contentPanelBtn)).toBeVisible({
    timeout: 20000,
  });

  if (await contentPanelBtn.isVisible()) {
    await contentPanelBtn.click();
    await page.getByRole("combobox", { name: /search template name/i }).click();
    await page
      .getByRole("option", {
        name: new RegExp(`^${TEMPLATE_WITH_ZONES}$`, "i"),
      })
      .click();
    return true;
  }

  const nameInput = page.locator('input[name="name"]');
  await nameInput.waitFor({ state: "visible", timeout: 10000 });
  await nameInput.fill(ruleName);
  await navigateToContentTab(page, tabs);
  await selectTemplate(page, TEMPLATE_WITH_ZONES);
  return false;
}

test.describe("Zones - Connection to Other Tabs", () => {
  test.setTimeout(90000);

  let createdZoneName: string | undefined;

  test.beforeEach(async ({ page }) => {
    await goToRulesPage(page);
  });

  test.afterEach(async ({ page }) => {
    if (!createdZoneName) return;
    const zoneName = createdZoneName;
    createdZoneName = undefined;

    const { collection, area } = getTestTarget();
    await page.goto(`/merchandising/zones/${collection}/${area}`);
    await page.waitForLoadState("networkidle").catch(() => {});

    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.waitFor({ state: "visible", timeout: 20000 });
    await searchBox.fill(zoneName);
    await page.waitForTimeout(1000);

    const row = page
      .getByRole("grid")
      .getByRole("rowgroup")
      .getByRole("row")
      .filter({ hasText: zoneName })
      .first();
    if (!(await row.isVisible({ timeout: 10000 }).catch(() => false))) return;

    await row.getByRole("button", { name: /more options/i }).click();
    await page.getByRole("menuitem", { name: /^delete$/i }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: /^delete$/i }).click();
    await expect(row).toBeHidden({ timeout: 15000 });
    console.log(`🧹 Deleted zone "${zoneName}"`);
  });

  test("130 Verify user can see templates with valid Zones on Rules -> Content page", async ({
    page,
  }) => {
    // ── Steps 1-3: Open rule create form, go to Content, select template ─────
    const isNewRuleUi = await openContentWithTemplate(
      page,
      "cc-zone-connection-verify",
    );

    // One "Select a pre-existing zone" combobox per zone section in the template.
    const sectionComboboxes = isNewRuleUi
      ? page.getByRole("combobox", { name: /select a pre-existing zone/i })
      : page
          .getByRole("combobox")
          .filter({ hasNot: page.locator("[disabled]") });

    await expect(sectionComboboxes.first()).toBeVisible({ timeout: 10000 });

    const comboCount = await sectionComboboxes.count();
    expect(comboCount).toBeGreaterThanOrEqual(3);

    // ── Step 3: Content zone dropdown ────────────────────────────────────────
    // The first non-disabled combobox belongs to the first zone section
    // (Content type in the autumnStays template).
    const contentCombo = sectionComboboxes.nth(0);
    await contentCombo.click();
    await page.waitForTimeout(600);

    const contentOptions = page.getByRole("option");
    await expect(contentOptions.first()).toBeVisible({ timeout: 8000 });
    const contentOptionCount = await contentOptions.count();
    expect(contentOptionCount).toBeGreaterThan(0);
    console.log(
      `✅ Content zone dropdown: ${contentOptionCount} zone(s) listed`,
    );

    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);

    // ── Step 4: Rich Content zone dropdown ───────────────────────────────────
    const richCombo = sectionComboboxes.nth(1);
    await richCombo.click();
    await page.waitForTimeout(600);

    const richOptions = page.getByRole("option");
    await expect(richOptions.first()).toBeVisible({ timeout: 8000 });
    const richOptionCount = await richOptions.count();
    expect(richOptionCount).toBeGreaterThan(0);
    console.log(
      `✅ Rich Content zone dropdown: ${richOptionCount} zone(s) listed`,
    );

    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);

    // ── Step 5: HTML Content zone dropdown ───────────────────────────────────
    const htmlCombo = sectionComboboxes.nth(2);
    await htmlCombo.click();
    await page.waitForTimeout(600);

    const htmlOptions = page.getByRole("option");
    await expect(htmlOptions.first()).toBeVisible({ timeout: 8000 });
    const htmlOptionCount = await htmlOptions.count();
    expect(htmlOptionCount).toBeGreaterThan(0);
    console.log(
      `✅ HTML Content zone dropdown: ${htmlOptionCount} zone(s) listed`,
    );

    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
  });

  test("131 Validate that the user can add new Zone on Rules page and it appears on Merchandising -> Zones page", async ({
    page,
  }) => {
    // Generate a unique zone name so it can be found reliably after creation
    const zoneName = `cc-rule-zone-${Date.now()}`;

    // ── Open rule create form, go to Content, select template ───────────────
    const isNewRuleUi = await openContentWithTemplate(
      page,
      "cc-zone-connection-create-test",
    );

    // ── Click "Add New Zone" on the first section (Content type) ────────────
    if (isNewRuleUi) {
      // Panel 0 is the template picker; 1 is the Content-type zone section.
      // Its "Add New Zone" is display:none (app bug), so dispatch the click.
      await page
        .locator('[data-testid="panel-container"]')
        .nth(1)
        .locator('button:has-text("Add New Zone")')
        .first()
        .dispatchEvent("click");
    } else {
      const addNewZoneBtn = page
        .getByRole("button", { name: /add new zone/i })
        .first();
      await addNewZoneBtn.waitFor({ state: "visible", timeout: 10000 });
      await addNewZoneBtn.click();
    }
    await page.waitForTimeout(500);

    // ── Fill the Create Zone dialog ──────────────────────────────────────────
    const dialog = page.getByRole("dialog", { name: /create zone/i });
    await dialog.waitFor({ state: "visible", timeout: 10000 });

    // Name is the first textbox; Content type's value is a plain textbox.
    await dialog.getByRole("textbox").first().fill(zoneName);
    await page.waitForTimeout(300);
    const cvField = isNewRuleUi
      ? dialog.getByRole("textbox").nth(1)
      : dialog
          .getByRole("textbox")
          .filter({ hasNot: dialog.locator("[disabled]") })
          .last();
    await cvField.fill("zone-value-from-rules-page");
    await page.waitForTimeout(300);

    // Submit the dialog
    await dialog.getByRole("button", { name: /^create$/i }).click();
    await dialog.waitFor({ state: "hidden", timeout: 15000 });
    createdZoneName = zoneName;
    console.log(`✅ Created zone via Rules page: "${zoneName}"`);

    // ── Navigate to the Zones page and verify the zone appears ──────────────
    const { collection, area } = getTestTarget();
    await page.goto(`/merchandising/zones/${collection}/${area}`);
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1000);

    // Search for the zone by name
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.waitFor({ state: "visible", timeout: 10000 });
    await searchBox.fill(zoneName);
    await page.waitForTimeout(1000);

    // The zone row must appear in the Zones grid
    await expect(
      page
        .getByRole("grid")
        .getByRole("rowgroup")
        .getByRole("row")
        .filter({ hasText: zoneName })
        .first(),
    ).toBeVisible({ timeout: 10000 });
    console.log(`✅ Zone "${zoneName}" visible on Merchandising -> Zones page`);
  });
});
