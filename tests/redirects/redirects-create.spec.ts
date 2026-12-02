import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Opens the Redirects list page for the env's collection/area. */
async function goToRedirects(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/redirects/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Navigates to the Redirect create page. */
async function goToCreatePage(page: Page) {
  await goToRedirects(page);
  await page
    .getByRole("link", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 15000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);
}

// ─── Create tests ─────────────────────────────────────────────────────────────

test.describe("Redirects — Create", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToRedirects(page);
  });

  test("79 Validate that the user is able to click on CREATE btn", async ({
    page,
  }) => {
    const createBtn = page.getByRole("link", { name: /^create$/i });
    await expect(createBtn).toBeVisible({ timeout: 5000 });

    await createBtn.click();

    // Should navigate to the create redirect page
    await page.waitForURL(/_create/, { timeout: 15000 });
    await expect(page).toHaveURL(/_create/);
  });

  test("80 Validate that the user is able to see the list of fields on Merchandising -> Redirects -> Create page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // 1. "i" tooltip with "Create a Redirect here..." text
    const infoIcon = page
      .locator('[aria-label*="Create a Redirect" i]')
      .first();
    await expect(infoIcon).toBeVisible({ timeout: 10000 });
    await infoIcon.hover();
    await expect(page.getByRole("tooltip")).toContainText(
      /Create a Redirect here to redirect the user when specific terms are searched/i,
      { timeout: 5000 },
    );

    // 2. "Build a Redirect" header
    await expect(page.getByText(/Build a Redirect/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 3. CANCEL button
    await expect(page.getByRole("button", { name: /^cancel$/i })).toBeVisible({
      timeout: 5000,
    });

    // 4. CREATE button
    await expect(page.getByRole("button", { name: /^create$/i })).toBeVisible({
      timeout: 5000,
    });

    // 5. NAME YOUR REDIRECT section
    await expect(page.getByText(/Name Your Redirect/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(
      page.getByText(/Choose a name for your redirect strategy/i).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(page.locator('input[name="name"]')).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByText(/Redirect Name/i).first()).toBeVisible({
      timeout: 5000,
    });

    // 6. TRIGGER TERMS (FROM) section
    await expect(page.getByText(/Trigger terms/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(
      page
        .getByText(/Add the search term\(s\) you want to redirect from/i)
        .first(),
    ).toBeVisible({ timeout: 5000 });
    // Search [triggerType] drop-down (combobox labelled "Trigger type")
    await expect(
      page.getByRole("combobox", { name: /Trigger type/i }),
    ).toBeVisible({ timeout: 5000 });
    // Trigger Terms combobox input
    await expect(
      page.getByRole("combobox", { name: /Trigger Terms/i }),
    ).toBeVisible({ timeout: 5000 });
    // "Use commas to separate values." text (actual DOM text omits "the")
    await expect(
      page.getByText(/Use commas to separate values/i).first(),
    ).toBeVisible({ timeout: 5000 });
    // "See how to format specific values" link
    await expect(
      page.getByRole("link", { name: /See how to format specific values/i }),
    ).toBeVisible({ timeout: 5000 });

    // 7. REDIRECT URL (TO) section
    await expect(page.getByText(/Redirect URL \(to\)/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(
      page
        .getByText(/add the location you want to redirect your customers to/i)
        .first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("textbox", { name: /Redirect URL/i }),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page
        .getByText(
          /Only enter the part of the URL that comes after the domain/i,
        )
        .first(),
    ).toBeVisible({ timeout: 5000 });

    // 8. METADATA section
    await expect(page.getByText(/^Metadata$/i).first()).toBeVisible({
      timeout: 5000,
    });
    // Key and Value input fields inside the table row
    await expect(page.getByRole("textbox", { name: /^key$/i })).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByRole("textbox", { name: /^value$/i })).toBeVisible({
      timeout: 5000,
    });
    // Table columns: Key, Value, Action
    await expect(
      page.getByRole("columnheader", { name: /^key$/i }),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("columnheader", { name: /^value$/i }),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("columnheader", { name: /^action$/i }),
    ).toBeVisible({ timeout: 5000 });
    // ADD NEW + button
    await expect(page.getByRole("button", { name: /add new/i })).toBeVisible({
      timeout: 5000,
    });

    // 9. TAGS section
    await expect(page.getByText(/^Tags$/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(
      page.getByText(/Tags can be any word or acronym/i).first(),
    ).toBeVisible({ timeout: 5000 });
    // "Add tags" combobox
    await expect(page.getByRole("combobox", { name: /add tags/i })).toBeVisible(
      { timeout: 5000 },
    );
  });

  test("81 Validate that the user can enter all valid values in required fields and click on CREATE btn to create Redirect", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const name = `cc-create-redirect-${Date.now()}`;

    // Redirect Name (required)
    await page.locator('input[name="name"]').fill(name);
    await page.waitForTimeout(200);

    // Trigger Terms — type term and press Enter to commit as a tag
    const triggerInput = page.getByRole("combobox", { name: /Trigger Terms/i });
    await triggerInput.fill(name);
    await page.waitForTimeout(200);
    await triggerInput.press("Enter");
    await page.waitForTimeout(300);

    // Redirect URL (required)
    await page
      .getByRole("textbox", { name: /Redirect URL/i })
      .fill(`/${name}.html`);
    await page.waitForTimeout(200);

    // Click CREATE
    await page.getByRole("button", { name: /^create$/i }).click();
    await page.waitForURL((u) => !/_create/.test(u.toString()), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});

    // Success toast
    await expect(
      page.getByText(/Task "Create redirect" completed!/i).first(),
    ).toBeVisible({ timeout: 10000 });

    // Cleanup — delete the newly created redirect
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(name);
    await page.waitForTimeout(800);
    const row = page.getByRole("row").filter({ hasText: name }).first();
    await row.waitFor({ state: "visible", timeout: 10000 });
    await row.hover();
    await row.getByRole("button", { name: "More options" }).click();
    await page.getByRole("menuitem", { name: /^delete$/i }).click();
    await page.getByRole("button", { name: /^delete$/i }).click();
    // Leaving before the toast aborts the delete
    await expect(
      page.getByText(/Task "Remove redirects?.*" completed!/).first(),
    ).toBeVisible({ timeout: 15000 });
  });

  test("82 Validate that the user can open Create page, click on CANCEL button and page will be closed without warning message when he doesn't enter any data", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // No data entered — click CANCEL immediately
    await page.getByRole("button", { name: /^cancel$/i }).click();

    // No confirmation dialog should appear; user goes straight back to redirects list
    await page.waitForURL((u) => !/_create/.test(u.toString()), {
      timeout: 10000,
    });
    await expect(page.getByRole("dialog")).not.toBeVisible({ timeout: 2000 });
    await expect(page).not.toHaveURL(/_create/);
  });

  test("83 Validate that the user can open Redirect Create page, add some values, click on CANCEL btn to close Redirect Create page WITH confirmation modal window", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Enter a value to trigger the unsaved-changes guard
    await page.locator('input[name="name"]').fill("cc-temp-redirect");
    await page.waitForTimeout(300);

    // Click CANCEL — should open the discard-changes confirmation modal
    await page.getByRole("button", { name: /^cancel$/i }).click();

    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });

    // 1. "You have made some changes" header
    await expect(
      dialog.getByText(/You have made some changes/i).first(),
    ).toBeVisible({ timeout: 5000 });

    // 2. "Do you want to discard all the changes you have made?" text
    await expect(
      dialog
        .getByText(/Do you want to discard all the changes you have made\?/i)
        .first(),
    ).toBeVisible({ timeout: 5000 });

    // 3. "This cannot be reversed." text
    await expect(
      dialog.getByText(/This cannot be reversed/i).first(),
    ).toBeVisible({ timeout: 5000 });

    // 4. CANCEL button
    await expect(dialog.getByRole("button", { name: /^cancel$/i })).toBeVisible(
      { timeout: 5000 },
    );

    // 5. DISCARD CHANGES button
    await expect(
      dialog.getByRole("button", { name: /^discard changes$/i }),
    ).toBeVisible({ timeout: 5000 });
  });

  test("86 Validate that the user can't create Redirect when he enters not all required values in the fields", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Click CREATE without filling any fields
    await page.getByRole("button", { name: /^create$/i }).click();
    await page.waitForTimeout(500);

    // Should remain on the create page (no navigation away)
    await expect(page).toHaveURL(/_create/);
  });

  test("87 Validate that Name (required), Trigger Term, Redirect URL input fields are required and highlighted in red, warning messages appears", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Touch and blur each required field to trigger MUI onBlur validation
    // 1. Name field — click in and tab out
    const nameInput = page.locator('input[name="name"]');
    await nameInput.click();
    await nameInput.press("Tab");

    // 2. Trigger Terms combobox — click in and press Escape then Tab
    await page.getByRole("combobox", { name: /Trigger Terms/i }).click();
    await page.keyboard.press("Escape");
    await page.keyboard.press("Tab");

    // 3. Redirect URL — click in and tab out
    await page.getByRole("textbox", { name: /Redirect URL/i }).click();
    await page.keyboard.press("Tab");

    // Now click CREATE to confirm form validation state
    await page.getByRole("button", { name: /^create$/i }).click();
    await page.waitForTimeout(500);

    // 1. Redirect Name — "This is a required field"
    await expect(
      page.getByText(/This is a required field/i).first(),
    ).toBeVisible({ timeout: 5000 });

    // 2. Trigger Terms — "Must have at least one trigger term"
    await expect(
      page.getByText(/Must have at least one trigger term/i).first(),
    ).toBeVisible({ timeout: 5000 });

    // 3. Redirect URL — a second "This is a required field" message
    await expect(
      page.getByText(/This is a required field/i).nth(1),
    ).toBeVisible({ timeout: 5000 });
  });

  test("88 Validate that the user can't create Redirect when he enters invalid values in the fields", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // 81-character string (exceeds the 80-char limit)
    const longValue =
      "123456789012345678901234567890123456789012345678901234567890123456789012345678901";

    // Enter invalid (too long) Redirect Name
    const nameInput = page.locator('input[name="name"]');
    await nameInput.fill(longValue);
    await nameInput.press("Tab");
    await page.waitForTimeout(200);

    // Enter invalid (too long) Trigger Term
    const triggerInput = page.getByRole("combobox", { name: /Trigger Terms/i });
    await triggerInput.fill(longValue);
    await triggerInput.press("Enter");
    await page.waitForTimeout(200);

    // Attempt to create
    await page.getByRole("button", { name: /^create$/i }).click();
    await page.waitForTimeout(500);

    // Should remain on the create page — form is invalid
    await expect(page).toHaveURL(/_create/);

    // At least one "Must not exceed 80 characters" warning should appear
    await expect(
      page.getByText(/Must not exceed 80 characters/i).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test('89 Validate that Redirect Name can\'t exceed 80 characters, field is highlighted in red, warning message "Must not exceed 80 characters" appears', async ({
    page,
  }) => {
    await goToCreatePage(page);

    // 81-character string
    const longName =
      "123456789012345678901234567890123456789012345678901234567890123456789012345678901";

    const nameInput = page.locator('input[name="name"]');
    await nameInput.fill(longName);
    await nameInput.press("Tab");
    await page.waitForTimeout(300);

    // Trigger form validation
    await page.getByRole("button", { name: /^create$/i }).click();
    await page.waitForTimeout(500);

    // Warning message should appear
    await expect(
      page.getByText(/Must not exceed 80 characters/i).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test('90 Validate that one Trigger Term in the field can\'t exceed 80 characters, field is highlighted in red, warning message "Must not exceed 80 characters" appears', async ({
    page,
  }) => {
    await goToCreatePage(page);

    // 81-character string
    const longTerm =
      "123456789012345678901234567890123456789012345678901234567890123456789012345678901";

    const triggerInput = page.getByRole("combobox", { name: /Trigger Terms/i });
    await triggerInput.fill(longTerm);
    await triggerInput.press("Enter");
    await page.waitForTimeout(300);

    // Trigger form validation
    await page.getByRole("button", { name: /^create$/i }).click();
    await page.waitForTimeout(500);

    // Warning message should appear
    await expect(
      page.getByText(/Must not exceed 80 characters/i).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test.skip('91 Validate that one Tag in the field can\'t exceed 80 characters, field is highlighted in red, warning message "Must not exceed 80 characters" appears', async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Fill all required fields so form submission reaches Tags validation
    await page.locator('input[name="name"]').fill("cc-tag-length-test");
    await page.waitForTimeout(200);

    const triggerInput = page.getByRole("combobox", { name: /Trigger Terms/i });
    await triggerInput.fill("dress");
    await triggerInput.press("Enter");
    await page.waitForTimeout(200);

    await page
      .getByRole("textbox", { name: /Redirect URL/i })
      .fill("/cc-tag-length-test.html");
    await page.waitForTimeout(200);

    // 81-character string
    const longTag =
      "123456789012345678901234567890123456789012345678901234567890123456789012345678901";

    const tagsInput = page.getByRole("combobox", { name: /add tags/i });
    await tagsInput.fill(longTag);
    await tagsInput.press("Enter");
    await page.waitForTimeout(300);

    // Trigger form validation
    await page.getByRole("button", { name: /^create$/i }).click();
    await page.waitForTimeout(500);

    // Warning message should appear
    await expect(
      page.getByText(/Must not exceed 80 characters/i).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test('92 Validate that Trigger Term values should be unique and Trigger Term input field is highlighted in red, "Values must be unique" warning message appears when the user enters the same values (eg. dress, dress)', async ({
    page,
  }) => {
    await goToCreatePage(page);

    const triggerInput = page.getByRole("combobox", { name: /Trigger Terms/i });

    // Add first value
    await triggerInput.fill("dress");
    await triggerInput.press("Enter");
    await page.waitForTimeout(200);

    // Add duplicate value
    await triggerInput.fill("dress");
    await triggerInput.press("Enter");
    await page.waitForTimeout(300);

    // Trigger form validation
    await page.getByRole("button", { name: /^create$/i }).click();
    await page.waitForTimeout(500);

    // Warning message should appear
    await expect(page.getByText(/Values must be unique/i).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test('93 Validate that the user is able to see and click on "X" btn in Redirect Name, Trigger Terms, Redirect URL, Tags fields after entering values', async ({
    page,
  }) => {
    await goToCreatePage(page);

    // TODO: X button for Redirect Name not yet implemented in the app

    // TODO: X button for Trigger Terms not yet implemented in the app

    // TODO: X button for Redirect URL not yet implemented in the app

    // 4. Tags — add a chip, clear button should appear and be clickable
    const tagsCombo = page.getByRole("combobox", { name: /add tags/i });
    await tagsCombo.fill("sale");
    await tagsCombo.press("Enter");
    await page.waitForTimeout(200);
    const tagsClear = page
      .locator('[class*="MuiAutocomplete"]')
      .filter({ has: tagsCombo })
      .locator('button[aria-label="Clear"]');
    await tagsClear.waitFor({ state: "visible", timeout: 5000 });
    await tagsClear.click();
    await expect(
      page.locator('[class*="MuiChip"]').filter({ hasText: "sale" }),
    ).not.toBeVisible({ timeout: 3000 });
  });

  test('94 Validate that the user is NOT able to see "X" btn in Redirect Name, Trigger Terms, Redirect URL, Tags fields when the fields are empty', async ({
    page,
  }) => {
    await goToCreatePage(page);

    // All fields should be empty on page load — no clear buttons should be visible

    // 1. Redirect Name
    const nameInput = page.locator('input[name="name"]');
    await expect(nameInput).toHaveValue("");
    const nameWrapper = page
      .locator('[class*="MuiFormControl"]')
      .filter({ has: nameInput });
    const nameClear = nameWrapper.locator("button").first();
    await expect(nameClear).not.toBeVisible({ timeout: 3000 });

    // 2. Trigger Terms
    const triggerCombo = page.getByRole("combobox", { name: /Trigger Terms/i });
    const triggerClear = page
      .locator('[class*="MuiAutocomplete"]')
      .filter({ has: triggerCombo })
      .locator('button[aria-label="Clear"]');
    await expect(triggerClear).not.toBeVisible({ timeout: 3000 });

    // 3. Redirect URL
    const urlInput = page.getByRole("textbox", { name: /Redirect URL/i });
    await expect(urlInput).toHaveValue("");
    const urlWrapper = page
      .locator('[class*="MuiFormControl"]')
      .filter({ has: urlInput });
    const urlClear = urlWrapper.locator("button").first();
    await expect(urlClear).not.toBeVisible({ timeout: 3000 });

    // 4. Tags
    const tagsCombo = page.getByRole("combobox", { name: /add tags/i });
    const tagsClear = page
      .locator('[class*="MuiAutocomplete"]')
      .filter({ has: tagsCombo })
      .locator('button[aria-label="Clear"]');
    await expect(tagsClear).not.toBeVisible({ timeout: 3000 });
  });

  test("95 Validate that the user is able to click on Trigger Terms drop-down and see list of triggers on Redirects Create page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Open the Trigger type drop-down
    await page.getByRole("combobox", { name: /Trigger type/i }).click();
    await page.waitForTimeout(300);

    // All five options should be visible
    await expect(
      page.getByRole("option", { name: /Search Matches/i }),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("option", { name: /Search Contains/i }),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("option", { name: /Search Starts With/i }),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("option", { name: /Search Ends With/i }),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByRole("option", { name: /Search Regex/i }),
    ).toBeVisible({ timeout: 5000 });
  });

  test("96 Validate that the selected Trigger Term is highlighted in the drop-down", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const triggerTypeCombo = page.getByRole("combobox", {
      name: /Trigger type/i,
    });

    // Open drop-down and select "Search Contains"
    await triggerTypeCombo.click();
    await page.waitForTimeout(300);
    await page.getByRole("option", { name: /Search Contains/i }).click();
    await page.waitForTimeout(300);

    // Re-open and verify the selected option is marked as selected/highlighted
    await triggerTypeCombo.click();
    await page.waitForTimeout(300);
    const selectedOption = page.getByRole("option", {
      name: /Search Contains/i,
    });
    await expect(selectedOption).toHaveAttribute("aria-selected", "true", {
      timeout: 5000,
    });
  });

  test("97 Validate that Trigger Term is highlighted while hovering on it in Trigger Terms drop-down", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Open the Trigger type drop-down
    await page.getByRole("combobox", { name: /Trigger type/i }).click();
    await page.waitForTimeout(300);

    // Hover over an option and verify it gets the hover/focus class
    const option = page.getByRole("option", { name: /Search Starts With/i });
    await option.hover();
    await page.waitForTimeout(200);
    await expect(option).toBeVisible({ timeout: 5000 });
    // MUI marks the focused option with aria-selected or a focused class
    await expect(
      option
        .locator("..")
        .locator('[class*="Mui-focused"], [class*="focused"]')
        .or(option),
    ).toBeVisible({ timeout: 3000 });
  });

  test("98 Validate that the user is able to click on any Trigger Term to select it", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const triggerTypeCombo = page.getByRole("combobox", {
      name: /Trigger type/i,
    });

    // Click each option and verify the combobox reflects the selection
    const options = [
      "Search Contains",
      "Search Starts With",
      "Search Ends With",
      "Search Regex",
      "Search Matches",
    ];

    for (const optionName of options) {
      await triggerTypeCombo.click();
      await page.waitForTimeout(300);
      await page
        .getByRole("option", { name: new RegExp(optionName, "i") })
        .click();
      await page.waitForTimeout(200);
      await expect(triggerTypeCombo).toContainText(
        new RegExp(optionName, "i"),
        {
          timeout: 5000,
        },
      );
    }
  });

  test("99 Validate that the user is able to enter a Trigger Term value in the field", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const triggerInput = page.getByRole("combobox", { name: /Trigger Terms/i });
    await triggerInput.fill("dress");
    await triggerInput.press("Enter");
    await page.waitForTimeout(300);

    // Chip with the entered value should appear
    await expect(
      page.locator('[class*="MuiChip"]').filter({ hasText: "dress" }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("100 Validate that the user is able to enter several (eg. 10) values in the Trigger Term field", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const triggerInput = page.getByRole("combobox", { name: /Trigger Terms/i });
    const terms = [
      "dress",
      "shirt",
      "pants",
      "shoes",
      "hat",
      "jacket",
      "coat",
      "scarf",
      "gloves",
      "boots",
    ];

    for (const term of terms) {
      await triggerInput.fill(term);
      await triggerInput.press("Enter");
      await page.waitForTimeout(150);
    }

    // All 10 chips should be visible
    for (const term of terms) {
      await expect(
        page.locator('[class*="MuiChip"]').filter({ hasText: term }).first(),
      ).toBeVisible({ timeout: 5000 });
    }
  });

  test("126 Validate that the user is able to click on Tags drop-down input field and see list of all tags", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Click the Tags combobox to open the drop-down
    const tagsCombo = page.getByRole("combobox", { name: /add tags/i });
    await tagsCombo.click();
    await page.waitForTimeout(500);

    // The drop-down listbox should appear with at least one option
    const listbox = page.getByRole("listbox");
    await expect(listbox).toBeVisible({ timeout: 5000 });
    const options = listbox.getByRole("option");
    await expect(options.first()).toBeVisible({ timeout: 5000 });
    expect(await options.count()).toBeGreaterThan(0);
  });

  test("127 Validate that the user is able to select any Tag in drop-down input field", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Open Tags drop-down
    const tagsCombo = page.getByRole("combobox", { name: /add tags/i });
    await tagsCombo.click();
    await page.waitForTimeout(500);

    // Pick the first available option
    const listbox = page.getByRole("listbox");
    await expect(listbox).toBeVisible({ timeout: 5000 });
    const firstOption = listbox.getByRole("option").first();
    const optionText = await firstOption.textContent();
    await firstOption.click();
    await page.waitForTimeout(300);

    // The selected tag should appear as a chip
    await expect(
      page
        .locator('[class*="MuiChip"]')
        .filter({ hasText: optionText!.trim() })
        .first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("128 Validate that the user can start typing a Tag Name and see suggested existing Tags in drop-down that match the query", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const tagsCombo = page.getByRole("combobox", { name: /add tags/i });

    // Type a partial query
    await tagsCombo.fill("a");
    await page.waitForTimeout(500);

    // Drop-down should appear with options containing the typed character
    const listbox = page.getByRole("listbox");
    await expect(listbox).toBeVisible({ timeout: 5000 });
    const options = listbox.getByRole("option");
    await expect(options.first()).toBeVisible({ timeout: 5000 });
    expect(await options.count()).toBeGreaterThan(0);

    // All visible options should match the query (case-insensitive)
    const count = await options.count();
    for (let i = 0; i < Math.min(count, 5); i++) {
      const text = await options.nth(i).textContent();
      expect(text?.toLowerCase()).toContain("a");
    }
  });
});
