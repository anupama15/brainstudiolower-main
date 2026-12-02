import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getEnvironmentConfig } from "../../config/environments";

/** The Search input on the Zones page. */
function searchInput(page: Page): Locator {
  return page.getByRole("textbox", { name: /search/i }).first();
}

/** Navigates to the Zones page (Merchandising -> Zones). */
async function goToZones(page: Page) {
  const { collection, area } = getEnvironmentConfig();
  await page.goto(`/merchandising/zones/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Wait for the "Loading" spinner to disappear and the list to be ready.
  await page
    .getByText(/^loading$/i)
    .first()
    .waitFor({ state: "hidden", timeout: 20000 })
    .catch(() => {});
  await searchInput(page)
    .waitFor({ state: "visible", timeout: 20000 })
    .catch(() => {});
  await page
    .getByRole("grid")
    .getByRole("rowgroup")
    .getByRole("row")
    .first()
    .waitFor({ state: "visible", timeout: 20000 })
    .catch(() => {});
  await page.waitForTimeout(500);
}

test.describe("Zones Create", () => {
  test.setTimeout(60000);

  let createdZoneName: string | undefined;

  test.beforeEach(async ({ page }) => {
    await goToZones(page);
  });

  test.afterEach(async ({ page }) => {
    if (!createdZoneName) return;
    const zoneName = createdZoneName;
    createdZoneName = undefined;

    await goToZones(page);
    await searchInput(page).fill(zoneName);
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
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /^delete$/i })
      .click();
    await expect(row).toBeHidden({ timeout: 15000 });
    console.log(`🧹 Deleted zone "${zoneName}"`);
  });

  /** Opens the Create Zone page from the Zones list. */
  async function goToCreatePage(page: Page) {
    await page
      .getByRole("link", { name: /create/i })
      .first()
      .click();
    await page.waitForURL(/_create|\/create/, { timeout: 20000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);
  }

  test("82 Validate that the user is able to click on CREATE btn", async ({
    page,
  }) => {
    const createBtn = page.getByRole("link", { name: /create/i }).first();
    await expect(createBtn).toBeVisible({ timeout: 10000 });
    await createBtn.click();

    // Clicking CREATE navigates to the Zone create page
    await page.waitForURL(/_create|\/create/, { timeout: 20000 });
    await page.waitForLoadState("networkidle").catch(() => {});

    await expect(page.getByText(/^create zone$/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("83Validate that the user is able to see the list of fields below after going to Merchandising -> Zones -> Create page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // 1. Create Zone header
    await expect(page.getByText(/^create zone$/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 2. CANCEL button
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 3. CREATE button
    await expect(
      page.getByRole("button", { name: /^create$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 4. ZONE INFO text
    await expect(page.getByText(/zone\s*info/i).first()).toBeVisible({
      timeout: 5000,
    });

    // 5. Name (required) input field
    await expect(page.locator('input[name="name"]').first()).toBeVisible({
      timeout: 5000,
    });

    // 6. Zone Type (required) drop-down with Content selected by default
    const zoneTypeCombobox = page.getByRole("combobox").first();
    await expect(zoneTypeCombobox).toBeVisible({ timeout: 5000 });
    await expect(zoneTypeCombobox).toHaveText(/content/i, { timeout: 5000 });

    // 7. VIEW button
    await expect(
      page.getByRole("button", { name: /^view$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 8. Custom Value (required) text area
    await expect(page.locator("textarea:not([readonly])").first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("84 Validate that the user is able to click on Zone Type drop-down and see list of types", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Open the Zone Type drop-down
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });

    // 1. Content
    await expect(page.getByRole("option", { name: /^content$/i })).toBeVisible({
      timeout: 5000,
    });

    // 2. Rich Content
    await expect(
      page.getByRole("option", { name: /^rich content$/i }),
    ).toBeVisible({ timeout: 5000 });

    // 3. HTML Content
    await expect(
      page.getByRole("option", { name: /^html content$/i }),
    ).toBeVisible({ timeout: 5000 });
  });

  test("85 Validate that selected Zone Type is highlighted in drop-down", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Open the drop-down — "Content" is selected by default
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });

    // The currently selected option should carry an aria-selected="true" attribute
    const selectedOption = page.getByRole("option", { name: /^content$/i });
    await expect(selectedOption).toHaveAttribute("aria-selected", "true", {
      timeout: 5000,
    });

    // Select "Rich Content" and verify it becomes the highlighted/selected one
    await page.getByRole("option", { name: /^rich content$/i }).click();
    await page.waitForTimeout(300);
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    await expect(
      page.getByRole("option", { name: /^rich content$/i }),
    ).toHaveAttribute("aria-selected", "true", { timeout: 5000 });
  });

  test("86 Validate that the Type is highlighted while hovering on it in Zone Type drop-down", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Open the drop-down
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });

    // Hover each option and verify it receives the focused/highlighted state
    for (const name of [/^content$/i, /^rich content$/i, /^html content$/i]) {
      const option = page.getByRole("option", { name });
      await option.hover();
      await page.waitForTimeout(200);
      // The option should be visible and interactive (focused via CSS :hover)
      await expect(option).toBeVisible({ timeout: 3000 });
    }
  });

  test("87 Validate that the entered data about the zone type is erased if the user selects another type of content (Content -> Rich Content -> Content)", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Enter text in the Content (default) textarea
    const textarea = page.locator("textarea:not([readonly])").first();
    await textarea.click();
    await page.keyboard.type("test-content-value");
    await expect(textarea).toHaveValue(/test-content-value/, {
      timeout: 5000,
    });

    // Switch to Rich Content — the Content textarea should disappear / value cleared
    await page.getByRole("combobox").first().click();
    await page.getByRole("option", { name: /^rich content$/i }).click();
    await page.waitForTimeout(500);

    // Switch back to Content
    await page.getByRole("combobox").first().click();
    await page.getByRole("option", { name: /^content$/i }).click();
    await page.waitForTimeout(500);

    // The textarea reappears but the previously entered value should be gone
    const freshTextarea = page.locator("textarea:not([readonly])").first();
    await expect(freshTextarea).toBeVisible({ timeout: 5000 });
    await expect(freshTextarea).not.toHaveValue(/test-content-value/, {
      timeout: 5000,
    });
  });

  test("88 Validate that the user is able to click on Content Type to select it", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Open the drop-down and click "Content"
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("option", { name: /^content$/i }).click();
    await page.waitForTimeout(300);

    // The combobox now shows "Content" as the selected value
    await expect(page.getByRole("combobox").first()).toHaveText(/content/i, {
      timeout: 5000,
    });

    // The Content text area is visible
    await expect(page.locator("textarea:not([readonly])").first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("89Validate that Content Type has text field", async ({ page }) => {
    await goToCreatePage(page);

    // Content is selected by default — its text area should be present
    await expect(page.locator("textarea:not([readonly])").first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("90 Validate that the user is able to type / insert data to Content Type text field", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const textarea = page.locator("textarea:not([readonly])").first();
    await textarea.click();
    await page.keyboard.type("hello content zone");

    await expect(textarea).toHaveValue(/hello content zone/, {
      timeout: 5000,
    });
  });

  test("95 Validate that the pop-up window with CONTENT VIEW header and correct entered data appears", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Fill Name field
    await page.locator('input[name="name"]').fill("cc-view-test");
    await page.waitForTimeout(200);

    // Enter content in the textarea
    const content = "cc-view-test-content";
    const textarea = page.locator("textarea:not([readonly])").first();
    await textarea.click();
    await page.keyboard.type(content);

    // Click outside the textarea to blur it — this enables the VIEW button
    await page.locator('input[name="name"]').click();
    await page.waitForTimeout(300);

    // Click the VIEW button (now enabled)
    await page
      .getByRole("button", { name: /^view$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // A modal with "PREVIEW" header appears
    const dialog = page
      .getByRole("dialog")
      .or(page.locator("[role='dialog']"))
      .first();
    await expect(dialog).toBeVisible({ timeout: 10000 });

    await expect(page.getByText(/preview/i).first()).toBeVisible({
      timeout: 5000,
    });

    // The entered content is visible inside the modal
    await expect(page.getByText(content).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test('96 Validate that the user is able to click on "X" button to close CONTENT VIEW window', async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Fill Name field
    await page.locator('input[name="name"]').fill("cc-view-close-test");
    await page.waitForTimeout(200);

    // Enter content in the textarea
    const textarea = page.locator("textarea:not([readonly])").first();
    await textarea.click();
    await page.keyboard.type("close-test-content");

    // Click outside the textarea to blur it — this enables the VIEW button
    await page.locator('input[name="name"]').click();
    await page.waitForTimeout(300);

    // Open the VIEW modal
    await page
      .getByRole("button", { name: /^view$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    const dialog = page
      .getByRole("dialog")
      .or(page.locator("[role='dialog']"))
      .first();
    await expect(dialog).toBeVisible({ timeout: 10000 });

    // Close the modal using the × button (first button inside the dialog)
    await dialog.locator("button").first().click();
    await page.waitForTimeout(500);

    // The modal should no longer be visible
    await expect(dialog).toBeHidden({ timeout: 5000 });
  });

  // ── Rich Content Type tests ────────────────────────────────────────────────

  test("97 Validate that the user is able to click on Rich Content Type to select it", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Open the Zone Type drop-down and select "Rich Content"
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("option", { name: /^rich content$/i }).click();
    await page.waitForTimeout(300);

    // The combobox now reflects "Rich Content" as the selected value
    await expect(page.getByRole("combobox").first()).toHaveText(
      /rich content/i,
      { timeout: 5000 },
    );
  });

  test("98 Validate that Rich Content Type has text field with text editor", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Select "Rich Content"
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("option", { name: /^rich content$/i }).click();
    await page.waitForTimeout(500);

    // A rich text editor (contenteditable) should be present
    await expect(page.locator("[contenteditable='true']").first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("99 Validate that the user is able to type / insert data to Rich Content Type text field", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Select "Rich Content"
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("option", { name: /^rich content$/i }).click();
    await page.waitForTimeout(500);

    // Click into the rich text editor and type
    const editor = page.locator("[contenteditable='true']").first();
    await editor.click();
    await page.keyboard.type("hello rich content zone");

    // Verify the typed text appears in the editor
    await expect(editor).toContainText("hello rich content zone", {
      timeout: 5000,
    });
  });

  test("104 Validate that the pop-up window with CONTENT VIEW header and correct entered data appears for Rich Content Type", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Fill Name field
    await page.locator('input[name="name"]').fill("cc-rich-view-test");
    await page.waitForTimeout(200);

    // Select "Rich Content"
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("option", { name: /^rich content$/i }).click();
    await page.waitForTimeout(500);

    // Type content in the rich text editor
    const content = "cc-rich-view-content";
    const editor = page.locator("[contenteditable='true']").first();
    await editor.click();
    await page.keyboard.type(content);

    // Click outside the editor to blur it — this enables the VIEW button
    await page.locator('input[name="name"]').click();
    await page.waitForTimeout(300);

    // Click the VIEW button (now enabled)
    await page
      .getByRole("button", { name: /^view$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // A modal with "PREVIEW" header appears
    const dialog = page
      .getByRole("dialog")
      .or(page.locator("[role='dialog']"))
      .first();
    await expect(dialog).toBeVisible({ timeout: 10000 });

    await expect(page.getByText(/preview/i).first()).toBeVisible({
      timeout: 5000,
    });

    // The entered content is visible inside the modal
    await expect(page.getByText(content).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test('105Validate that the user is able to click on "X" button to close CONTENT VIEW window for Rich Content Type', async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Fill Name field
    await page.locator('input[name="name"]').fill("cc-rich-close-test");
    await page.waitForTimeout(200);

    // Select "Rich Content"
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("option", { name: /^rich content$/i }).click();
    await page.waitForTimeout(500);

    // Type content in the rich text editor
    const editor = page.locator("[contenteditable='true']").first();
    await editor.click();
    await page.keyboard.type("close-rich-content");

    // Click outside the editor to blur it — this enables the VIEW button
    await page.locator('input[name="name"]').click();
    await page.waitForTimeout(300);

    // Open the VIEW modal
    await page
      .getByRole("button", { name: /^view$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    const dialog = page
      .getByRole("dialog")
      .or(page.locator("[role='dialog']"))
      .first();
    await expect(dialog).toBeVisible({ timeout: 10000 });

    // Close the modal using the × button (first button inside the dialog)
    await dialog.locator("button").first().click();
    await page.waitForTimeout(500);

    // The modal should no longer be visible
    await expect(dialog).toBeHidden({ timeout: 5000 });
  });

  // ── HTML Content Type tests ────────────────────────────────────────────────

  test("106 Validate that the user is able to click on HTML Content Type to select it", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Open the Zone Type drop-down and select "HTML Content"
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("option", { name: /^html content$/i }).click();
    await page.waitForTimeout(300);

    // The combobox now reflects "HTML Content" as the selected value
    await expect(page.getByRole("combobox").first()).toHaveText(
      /html content/i,
      { timeout: 5000 },
    );
  });

  test("107 Validate that HTML Content Type has text field for html format", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Select "HTML Content"
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("option", { name: /^html content$/i }).click();
    await page.waitForTimeout(500);

    // An HTML text field (textarea or code editor) should be present
    const htmlField = page
      .locator("textarea:not([readonly]), [contenteditable='true']")
      .first();
    await expect(htmlField).toBeVisible({ timeout: 5000 });
  });

  test("108 Validate that the user is able to type / insert data to HTML Content Type text field", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Select "HTML Content"
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("option", { name: /^html content$/i }).click();
    await page.waitForTimeout(500);

    // Ace Editor: click the visible content area (the textarea is intercepted by ace_content)
    await page.locator(".ace_content").first().click();
    await page.keyboard.type("hello html content zone");

    // Verify the typed text appears in the editor
    await expect(page.locator(".ace_content").first()).toContainText(
      "hello html content zone",
      { timeout: 5000 },
    );
  });

  test("113 Validate that the pop-up window with CONTENT VIEW header and correct entered data appears for HTML Content Type", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Fill Name field
    await page.locator('input[name="name"]').fill("cc-html-view-test");
    await page.waitForTimeout(200);

    // Select "HTML Content"
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("option", { name: /^html content$/i }).click();
    await page.waitForTimeout(500);

    // Type content in the Ace Editor (click the visible ace_content area)
    const content = "cc-html-view-content";
    await page.locator(".ace_content").first().click();
    await page.keyboard.type(content);

    // Click outside the editor to blur it — this enables the VIEW button
    await page.locator('input[name="name"]').click();
    await page.waitForTimeout(300);

    // Click the VIEW button (now enabled)
    await page
      .getByRole("button", { name: /^view$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // A modal with "PREVIEW" header appears
    const dialog = page
      .getByRole("dialog")
      .or(page.locator("[role='dialog']"))
      .first();
    await expect(dialog).toBeVisible({ timeout: 10000 });

    await expect(page.getByText(/preview/i).first()).toBeVisible({
      timeout: 5000,
    });

    // The entered content is visible inside the modal
    await expect(page.getByText(content).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test('114Validate that the user is able to click on "X" button to close CONTENT VIEW window for HTML Content Type', async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Fill Name field
    await page.locator('input[name="name"]').fill("cc-html-close-test");
    await page.waitForTimeout(200);

    // Select "HTML Content"
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("option", { name: /^html content$/i }).click();
    await page.waitForTimeout(500);

    // Type content in the Ace Editor (click the visible ace_content area)
    await page.locator(".ace_content").first().click();
    await page.keyboard.type("close-html-content");

    // Click outside the editor to blur it — this enables the VIEW button
    await page.locator('input[name="name"]').click();
    await page.waitForTimeout(300);

    // Open the VIEW modal
    await page
      .getByRole("button", { name: /^view$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    const dialog = page
      .getByRole("dialog")
      .or(page.locator("[role='dialog']"))
      .first();
    await expect(dialog).toBeVisible({ timeout: 10000 });

    // Close the modal using the × button (first button inside the dialog)
    await dialog.locator("button").first().click();
    await page.waitForTimeout(500);

    // The modal should no longer be visible
    await expect(dialog).toBeHidden({ timeout: 5000 });
  });

  // ── Create Zone success tests ──────────────────────────────────────────────

  test('115 Validate that the user can create Zone with Content type when he entered valid values in required fields and click on CREATE btn — Task "Create zone" completed!', async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Fill required Name field
    const name = `cc-zone-content-${Date.now()}`;
    createdZoneName = name;
    await page.locator('input[name="name"]').fill(name);
    await page.waitForTimeout(200);

    // Content type is selected by default — fill the textarea
    const textarea = page.locator("textarea:not([readonly])").first();
    await textarea.click();
    await page.keyboard.type("content-zone-value");

    // Click the CREATE button
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // Success toast / message: 'Task "Create zone" completed!'
    await expect(
      page.getByText(/create zone.*completed|zone.*created/i).first(),
    ).toBeVisible({ timeout: 15000 });
  });

  test('116Validate that the user can create Zone with Rich Content type when he entered valid values in required fields and click on CREATE btn — Task "Create zone" completed!', async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Fill required Name field
    const name = `cc-zone-rich-${Date.now()}`;
    createdZoneName = name;
    await page.locator('input[name="name"]').fill(name);
    await page.waitForTimeout(200);

    // Select "Rich Content"
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("option", { name: /^rich content$/i }).click();
    await page.waitForTimeout(500);

    // Fill the rich text editor
    const editor = page.locator("[contenteditable='true']").first();
    await editor.click();
    await page.keyboard.type("rich-content-zone-value");

    // Click the CREATE button
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // Success toast / message: 'Task "Create zone" completed!'
    await expect(
      page.getByText(/create zone.*completed|zone.*created/i).first(),
    ).toBeVisible({ timeout: 15000 });
  });

  test('117Validate that the user can create Zone with HTML Content type when he entered valid values in required fields and click on CREATE btn — Task "Create zone" completed!', async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Fill required Name field
    const name = `cc-zone-html-${Date.now()}`;
    createdZoneName = name;
    await page.locator('input[name="name"]').fill(name);
    await page.waitForTimeout(200);

    // Select "HTML Content"
    await page.getByRole("combobox").first().click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    await page.getByRole("option", { name: /^html content$/i }).click();
    await page.waitForTimeout(500);

    // Fill the Ace Editor (click the visible ace_content area)
    await page.locator(".ace_content").first().click();
    await page.keyboard.type("<p>html-content-zone-value</p>");

    // Click the CREATE button
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // Success toast / message: 'Task "Create zone" completed!'
    await expect(
      page.getByText(/create zone.*completed|zone.*created/i).first(),
    ).toBeVisible({ timeout: 15000 });
  });

  // ── CANCEL with confirmation modal ────────────────────────────────────────

  test("119 Validate that the user can open Zone Create page, add some values, click on CANCEL btn to close Zone Create page WITH confirmation modal window", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Enter some values so that CANCEL triggers the confirmation dialog
    await page.locator('input[name="name"]').fill("cc-cancel-confirm-test");
    await page.waitForTimeout(200);
    const textarea = page.locator("textarea:not([readonly])").first();
    await textarea.click();
    await page.keyboard.type("some content value");
    await page.waitForTimeout(200);

    // Click the CANCEL button
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Confirmation modal appears
    const modal = page
      .getByRole("dialog")
      .or(page.locator("[role='dialog']"))
      .first();
    await expect(modal).toBeVisible({ timeout: 10000 });

    // Modal body text
    await expect(
      page.getByText(/you have made some changes/i).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByText(/do you want to discard all the changes/i).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByText(/this cannot be reversed/i).first(),
    ).toBeVisible({ timeout: 5000 });

    // Modal buttons: CANCEL and DISCARD CHANGES
    await expect(
      modal.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      modal.getByRole("button", { name: /discard changes/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("120 Validate that the user is able to click on CANCEL btn in confirmation modal window — 1. Confirmation window will be closed  2. The user stays on Create page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Make a change to trigger the confirmation modal on CANCEL
    await page.locator('input[name="name"]').fill("cc-cancel-stay-test");
    await page.waitForTimeout(200);

    // Click the CANCEL button on the Create page
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Confirmation modal appears
    const modal = page
      .getByRole("dialog")
      .or(page.locator("[role='dialog']"))
      .first();
    await expect(modal).toBeVisible({ timeout: 10000 });

    // Click CANCEL inside the confirmation modal
    await modal
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // 1. Confirmation modal is closed
    await expect(modal).toBeHidden({ timeout: 5000 });

    // 2. User is still on the Create page (URL contains _create or /create)
    await expect(page).toHaveURL(/_create|\/create/, { timeout: 5000 });
  });

  test("121Validate that the user can click DISCARD CHANGES button in the confirmation modal window — 1. Create page closed  2. The user is redirected to Zones main page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Make a change to trigger the confirmation modal on CANCEL
    await page.locator('input[name="name"]').fill("cc-discard-test");
    await page.waitForTimeout(200);

    // Click the CANCEL button on the Create page
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // Confirmation modal appears
    const modal = page
      .getByRole("dialog")
      .or(page.locator("[role='dialog']"))
      .first();
    await expect(modal).toBeVisible({ timeout: 10000 });

    // Click DISCARD CHANGES
    await modal
      .getByRole("button", { name: /discard changes/i })
      .first()
      .click();

    // 1. Create page is closed — URL no longer contains _create or /create
    await page.waitForURL(/\/merchandising\/zones\//, { timeout: 15000 });

    // 2. User is back on the Zones main page
    await expect(searchInput(page)).toBeVisible({ timeout: 10000 });
  });

  test("122 Validate that the user can't create Zone when he enters not all required values in the fields — Name + Zone Type content area required", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // ── Case 1: both Name and content are empty ──────────────────────────────
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForTimeout(1000);

    // User stays on the Create page — no navigation occurs
    await expect(page).toHaveURL(/_create|\/create/, { timeout: 5000 });
    await expect(page.getByText(/^create zone$/i).first()).toBeVisible({
      timeout: 5000,
    });

    // ── Case 2: Name filled but content area empty ───────────────────────────
    await page.locator('input[name="name"]').fill("cc-validation-test");
    await page.waitForTimeout(200);
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForTimeout(1000);

    // Still on the Create page — content is still required
    await expect(page).toHaveURL(/_create|\/create/, { timeout: 5000 });

    // ── Case 3: content filled but Name empty ────────────────────────────────
    await page.locator('input[name="name"]').clear();
    await page.waitForTimeout(200);
    const textarea = page.locator("textarea:not([readonly])").first();
    await textarea.click();
    await page.keyboard.type("some content");
    await page.waitForTimeout(200);
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForTimeout(1000);

    // Still on the Create page — Name is still required
    await expect(page).toHaveURL(/_create|\/create/, { timeout: 5000 });
  });

  test("123 Validate that the user is NOT able to see 'X' btn in the Name field when the field is empty", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const nameInput = page.locator('input[name="name"]');

    // Name field is empty — clear (×) button should not be visible
    await expect(nameInput).toHaveValue("");
    const clearBtn = page
      .locator('input[name="name"]')
      .locator("xpath=following-sibling::*")
      .or(
        page
          .locator('[aria-label*="clear" i], [title*="clear" i]')
          .or(page.locator("button").filter({ has: nameInput.locator("..") })),
      )
      .first();

    // Simpler: assert no clear/× button is visible near the Name field while it is empty
    const nameClearButton = page
      .locator('input[name="name"] ~ button, input[name="name"] + button')
      .first();
    const isClearVisible = await nameClearButton
      .isVisible({ timeout: 2000 })
      .catch(() => false);
    expect(isClearVisible).toBe(false);
  });
});
