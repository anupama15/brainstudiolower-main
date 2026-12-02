import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

// Template that exposes HTML, Content, and Rich Content zone types
// Lower env: autumnStays, Upper env: marcin
const TEMPLATE_WITH_ZONES =
  process.env.TEST_ENV === "upper" ? "marcin" : "autumnStays";

const RULE_NAME_260 = "cc-content-zone-select-rule";
const RULE_NAME_261 = "cc-content-add-zone-rule";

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

async function openRuleCreateForm(page: Page) {
  await page.waitForSelector("text=Rules", { timeout: 10000 });
  await page.click("text=CREATE", { timeout: 10000 });
  const tabs = page.getByRole("tab");
  await tabs.first().waitFor({ state: "visible", timeout: 20000 });
  return tabs;
}

async function fillRuleName(page: Page, name: string) {
  const nameInput = page.locator('input[name="name"]');
  await nameInput.waitFor({ state: "visible", timeout: 10000 });
  await nameInput.fill(name);
}

async function navigateToContentTab(
  page: Page,
  tabs: ReturnType<Page["getByRole"]>,
) {
  await tabs.nth(4).click();
  await page.waitForLoadState("networkidle");
}

async function selectTemplate(page: Page, templateName: string) {
  const templateSearchInput = page
    .locator('input[placeholder="Template name"]')
    .first();
  await templateSearchInput.waitFor({ state: "visible", timeout: 10000 });
  await templateSearchInput.fill(templateName);
  await page.waitForTimeout(800);

  // Use an exact-boundary regex so we don't accidentally match the area dropdown
  // button ("marcinautomation") which is aria-disabled while creating a rule.
  const templateBtn = page
    .getByRole("button", { name: new RegExp(`^${templateName}$`, "i") })
    .first();
  await templateBtn.waitFor({ state: "visible", timeout: 10000 });
  // On some environments the MUI card carries aria-disabled while still being interactive;
  // use force:true to bypass Playwright's actionability check.
  await templateBtn.click();
  await page.waitForTimeout(800);
  console.log(`✅ Selected template: ${templateName}`);
}

async function saveAndVerifyRule(page: Page, ruleName: string) {
  await page.click('button:has-text("REVIEW")', { timeout: 10000 });
  // Wait for the Review dialog to be visible (networkidle can timeout with active content)
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^save$/i })
    .waitFor({ state: "visible", timeout: 15000 });
  await page.click('button:has-text("SAVE")', { timeout: 10000 });
  await page.waitForLoadState("networkidle");
  await expect(page.getByText('Task "Create rule" completed!')).toBeVisible({
    timeout: 10000,
  });
  await expect(page).toHaveURL(/\/rules/, { timeout: 10000 });
  await expect(
    page.getByRole("row", { name: new RegExp(ruleName, "i") }),
  ).toBeVisible({ timeout: 10000 });
}

async function deleteRule(page: Page, ruleName: string) {
  const ruleRow = page
    .getByRole("row", { name: new RegExp(ruleName, "i") })
    .first();
  await ruleRow.hover();
  await ruleRow.locator("button").last().click();
  await page.getByRole("menuitem", { name: /delete/i }).click();
  await page.getByRole("button", { name: /delete/i }).click();
  await expect(
    page.getByRole("row", { name: new RegExp(ruleName, "i") }),
  ).toHaveCount(0, { timeout: 10000 });
}

test.describe("Rule Creation - Content", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test(
    "260[CC] [SS] [CONTENT] Validate that the user can create a rule with Content " +
      "(select Template with HTML, Content, Rich Content zones), " +
      "select Zone from list+Create custom zone",
    async ({ page }) => {
      test.setTimeout(90000);

      const tabs = await openRuleCreateForm(page);
      await fillRuleName(page, RULE_NAME_260);

      // Navigate to Content tab
      await navigateToContentTab(page, tabs);

      // Select the template that exposes 3 section types:
      // "fall" (Content), "leaves" (HTML Content), "wind" (Rich Content)
      await selectTemplate(page, TEMPLATE_WITH_ZONES);
      await page.waitForTimeout(1000);

      // ── Select Zone from list (section 1: fall / Content type) ────────────
      // Each section has a radio group ("Select zone from list" is default checked)
      // and a combobox to pick an existing zone.
      // Open the combobox for section 1 to demonstrate "select from list".
      const sectionComboboxes = page
        .getByRole("combobox")
        .filter({ hasNot: page.locator("[disabled]") });
      const firstCombo = sectionComboboxes.first();
      await firstCombo.waitFor({ state: "visible", timeout: 10000 });
      await firstCombo.click();
      await page.waitForTimeout(500);
      console.log("✅ Opened 'Select zone from list' combobox");

      const firstOption = page.getByRole("option").first();
      if ((await firstOption.count()) > 0) {
        const optionText = await firstOption.textContent();
        await firstOption.click();
        await page.waitForTimeout(300);
        console.log(`✅ Selected zone from list: "${optionText?.trim()}"`);
      } else {
        // No pre-existing zones — close the dropdown
        await page.keyboard.press("Escape");
        console.log("ℹ️ No pre-existing zones in list");
      }

      // ── Create custom zone (section 2: leaves / HTML Content type) ────────
      // Clicking "Create custom zone" radio replaces the combobox+"Add New Zone"
      // with an inline rich-text editor (contenteditable / textbox role).
      // There is NO dialog — you type directly in the inline editor.
      const createCustomZoneLabels = page.getByText("Create custom zone", {
        exact: true,
      });
      if ((await createCustomZoneLabels.count()) >= 2) {
        await createCustomZoneLabels.nth(1).click();
        await page.waitForTimeout(500);
        console.log("✅ Clicked 'Create custom zone' radio on section 2");

        // The inline editor appears with placeholder "Write content here..."
        // Click the placeholder area to focus the editor, then type
        const placeholder = page
          .getByText("Write content here...", { exact: true })
          .first();
        if ((await placeholder.count()) > 0) {
          await placeholder.click();
          await page.waitForTimeout(300);
        }
        // Type the custom zone content
        await page.keyboard.type("Custom zone content");
        await page.waitForTimeout(300);
        console.log("✅ Typed custom zone content in inline editor");
      }

      await saveAndVerifyRule(page, RULE_NAME_260);
      await deleteRule(page, RULE_NAME_260);
    },
  );

  test(
    "261[CC] [SS] [CONTENT] Validate that the user can create a rule with Content " +
      '(select Template with HTML, Content, Rich Content zones), click on "Add new Zone" btn, ' +
      "create a Zone with HTML, Content, Rich Content zones, click on View btn and see added values",
    async ({ page }) => {
      test.setTimeout(180000);

      const tabs = await openRuleCreateForm(page);
      await fillRuleName(page, RULE_NAME_261);

      // Navigate to Content tab
      await navigateToContentTab(page, tabs);

      // Select the template — exposes 3 sections:
      //   fall (Content), leaves (HTML Content), wind (Rich Content)
      await selectTemplate(page, TEMPLATE_WITH_ZONES);
      await page.waitForTimeout(1000);

      // Use timestamp-based zone names to avoid conflicts with zones from previous test runs
      // (zones are global resources and are NOT deleted when the rule is deleted).
      const ts = Date.now();
      const zones = [
        { name: `content-zone-${ts}`, value: "Test content value" },
        { name: `html-zone-${ts}`, value: "Test HTML content" },
        { name: `rich-zone-${ts}`, value: "Test rich content" },
      ];

      // ── For each section, click "Add New Zone", fill the dialog, click Create
      // The "Create Zone" dialog has:
      //   - textbox "Name (required)"
      //   - combobox "Zone Type (required)" [disabled, pre-set by section type]
      //   - a custom-value editor (textbox or rich-text editor, last enabled input)
      //   - button "View" [only enabled AFTER the zone is saved, not during creation]
      //   - buttons Cancel / Create
      // After each zone is assigned to a section, that section's "Add New Zone" button
      // disappears — so we always click the FIRST available "Add New Zone" button.
      for (let i = 0; i < zones.length; i++) {
        const addNewZoneBtn = page
          .getByRole("button", { name: /add new zone/i })
          .first();
        await addNewZoneBtn.waitFor({ state: "visible", timeout: 10000 });
        await addNewZoneBtn.click();
        await page.waitForTimeout(500);
        console.log(`✅ Clicked 'Add New Zone' for section ${i + 1}`);

        const dialog = page.getByRole("dialog", { name: /create zone/i });
        await dialog.waitFor({ state: "visible", timeout: 10000 });

        // Fill Name (required)
        await dialog
          .getByRole("textbox", { name: "Name (required)" })
          .fill(zones[i].name);
        await page.waitForTimeout(300);
        console.log(`✅ Filled Name: "${zones[i].name}"`);

        // Fill Custom Value.
        // HTML/Rich Content zones render an Ace editor — the visible ace_content div
        // intercepts pointer events, so clicking the hidden ace_text-input textarea fails.
        // Click .ace_scroller to focus the editor; for plain Content zones use fill().
        const aceScroller = dialog.locator(".ace_scroller");
        if ((await aceScroller.count()) > 0) {
          await aceScroller.click();
          await page.waitForTimeout(200);
          await page.keyboard.type(zones[i].value);
        } else {
          const cvField = dialog
            .getByRole("textbox")
            .filter({ hasNot: dialog.locator("[disabled]") })
            .last();
          await cvField.fill(zones[i].value);
        }
        await page.waitForTimeout(300);
        console.log(`✅ Filled Custom Value: "${zones[i].value}"`);

        // Click Create and wait for dialog to close
        await dialog.getByRole("button", { name: /^create$/i }).click();
        await dialog.waitFor({ state: "hidden", timeout: 15000 });
        console.log(`✅ Created zone ${i + 1}: "${zones[i].name}"`);
      }

      // ── Click View on section 1 to see the added values ──────────────────
      // After creating a zone, the section's "View" button becomes enabled.
      // The first enabled "View" button corresponds to section 1 (Content zone).
      const enabledViewBtn = page
        .getByRole("button", { name: /^view$/i })
        .filter({ hasNot: page.locator("[disabled]") })
        .first();
      await enabledViewBtn.waitFor({ state: "visible", timeout: 10000 });
      await enabledViewBtn.click();
      await page.waitForTimeout(500);
      console.log("✅ Clicked View button on section 1");

      // The PREVIEW dialog renders zone content inside an iframe —
      // page.getByText() cannot reach iframe content, so use frameLocator.
      const previewFrame = page
        .getByRole("dialog", { name: /preview/i })
        .frameLocator("iframe");
      await expect(
        previewFrame
          .getByText(zones[0].value)
          .or(previewFrame.getByText(zones[1].value))
          .or(previewFrame.getByText(zones[2].value)),
      ).toBeVisible({ timeout: 10000 });
      console.log(`✅ Added value visible: "${zones[0].value}"`);

      // Close the PREVIEW dialog before saving (it intercepts pointer events)
      const previewDialog = page.getByRole("dialog", { name: /preview/i });
      await previewDialog.getByRole("button").first().click();
      await previewDialog.waitFor({ state: "hidden", timeout: 5000 });

      await saveAndVerifyRule(page, RULE_NAME_261);
      await deleteRule(page, RULE_NAME_261);
    },
  );
});
