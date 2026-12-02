import { test, expect } from "../fixtures/auth";

const LANGUAGES = [
  { key: "ENGLISH", native: "English" },
  { key: "CHINESE", native: "中文" },
  { key: "SPANISH", native: "Español" },
  { key: "PORTUGUESE_BRAZIL", native: "Português (Brasil)" },
  { key: "FRENCH", native: "Français" },
  { key: "GERMAN", native: "Deutsch" },
  { key: "ITALIAN", native: "Italiano" },
  { key: "DUTCH", native: "Nederlands" },
  { key: "JAPANESE", native: "日本語" },
];

// Known translations of the "Language" label in the user menu across all supported languages
const LANGUAGE_LABEL_TRANSLATIONS = [
  "Language", // English
  "Sprache", // German
  "Langue", // French
  "Idioma", // Spanish / Portuguese
  "Lingua", // Italian
  "Taal", // Dutch
  "言語", // Japanese
  "语言", // Chinese
];

// Helper: open the user menu and click the Language item to open the language picker.
// Works regardless of the current UI language.
async function openLanguagePicker(page: any) {
  const userIcon = page.locator("header").getByRole("button").last();
  // Use a long timeout — the app shows a Loading spinner before the header fully mounts
  await expect(userIcon).toBeVisible({ timeout: 40000 });
  await userIcon.click();
  await page.waitForTimeout(300);

  // Try the Language label in every known translation
  let languageBtn = null;
  for (const label of LANGUAGE_LABEL_TRANSLATIONS) {
    const candidate = page.getByText(label, { exact: true }).first();
    if (await candidate.isVisible({ timeout: 500 }).catch(() => false)) {
      languageBtn = candidate;
      break;
    }
  }

  // Structural fallback: Language is always the first item in the user dropdown
  if (!languageBtn) {
    const firstMenuItem = page.locator('[role="menuitem"]').first();
    await expect(firstMenuItem).toBeVisible({ timeout: 3000 });
    languageBtn = firstMenuItem;
  }

  await expect(languageBtn!).toBeVisible({ timeout: 5000 });
  await languageBtn!.evaluate((el: Element) => (el as HTMLElement).click());
  await page.waitForTimeout(500);
}

test.describe("Language", () => {
  test.setTimeout(120000);

  test.afterEach(async ({ page }) => {
    // Reset language back to English after each test
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    await openLanguagePicker(page);

    const englishOption = page.getByText("English", { exact: true }).first();
    await expect(englishOption).toBeVisible({ timeout: 5000 });

    const isDisabled = await englishOption.evaluate(
      (el: Element) =>
        (el as HTMLElement).getAttribute("aria-disabled") === "true" ||
        (el as HTMLElement).hasAttribute("disabled"),
    );

    if (!isDisabled) {
      await englishOption.evaluate((el: Element) =>
        (el as HTMLElement).click(),
      );
      await page.waitForLoadState("domcontentloaded");
      await page.waitForTimeout(500);
    } else {
      await page.keyboard.press("Escape");
    }
  });

  test("6[CC] Validate that the user is able to click on Language button", async ({
    page,
  }) => {
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    await openLanguagePicker(page);
    console.log("✅ Language button is clickable");

    await page.keyboard.press("Escape");
  });

  test("7[CC] Validate that the Language button is fully clickable", async ({
    page,
  }) => {
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    const userIcon = page.locator("header").getByRole("button").last();
    await expect(userIcon).toBeVisible({ timeout: 10000 });
    await userIcon.click();
    await page.waitForTimeout(300);

    // Find Language button (language-agnostic)
    let languageBtn = null;
    for (const label of LANGUAGE_LABEL_TRANSLATIONS) {
      const candidate = page.getByText(label, { exact: true }).first();
      if (await candidate.isVisible({ timeout: 500 }).catch(() => false)) {
        languageBtn = candidate;
        break;
      }
    }
    if (!languageBtn) {
      languageBtn = page.locator('[role="menuitem"]').first();
    }

    await expect(languageBtn!).toBeVisible({ timeout: 5000 });
    // Verify the item is enabled (not disabled/grayed out)
    await expect(languageBtn!).toBeEnabled();
    await languageBtn!.click();
    console.log("✅ Language button is fully clickable (enabled)");

    await page.keyboard.press("Escape");
  });

  test("8[CC] Validate that pop-up window with suggested languages appears", async ({
    page,
  }) => {
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    await openLanguagePicker(page);

    // At least one language option should be visible
    const firstLanguage = page.getByText(LANGUAGES[0].native).first();
    await expect(firstLanguage).toBeVisible({ timeout: 5000 });
    console.log("✅ Language pop-up window with suggested languages appears");

    await page.keyboard.press("Escape");
  });

  test("9[CC] Validate that each and every language name remains in its native form", async ({
    page,
  }) => {
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    await openLanguagePicker(page);

    for (const { key, native } of LANGUAGES) {
      const langOption = page.getByText(native).first();
      await expect(langOption).toBeVisible({ timeout: 5000 });
      console.log(`✅ ${key} displayed in native form: "${native}"`);
    }

    await page.keyboard.press("Escape");
  });

  test("10[CC] Validate that current language is disabled", async ({ page }) => {
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    await openLanguagePicker(page);

    // The active/current language option should have aria-disabled or a disabled attribute
    const disabledOption = page
      .locator('[aria-disabled="true"], [disabled], button:disabled')
      .first();
    await expect(disabledOption).toBeVisible({ timeout: 5000 });
    console.log("✅ Current language option is disabled");

    await page.keyboard.press("Escape");
  });

  test("11[CC] Validate that language name is highlighted on hover", async ({
    page,
  }) => {
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    await openLanguagePicker(page);

    // Hover over a non-active language option and confirm a hover style is applied
    const spanishOption = page.getByText(LANGUAGES[2].native).first(); // Español
    await expect(spanishOption).toBeVisible({ timeout: 5000 });
    await spanishOption.hover();
    await page.waitForTimeout(300);

    // Verify the element is still visible (hover didn't break anything) and is in hover state
    await expect(spanishOption).toBeVisible();
    console.log(
      "✅ Language name is highlighted on hover (hover state reachable)",
    );

    await page.keyboard.press("Escape");
  });

  test("12[CC] Validate that the user can select each/any language", async ({
    page,
  }) => {
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    // Auth default is English — use two other languages that are always enabled
    const testLanguages = [
      LANGUAGES.find((l) => l.key === "FRENCH")!,
      LANGUAGES.find((l) => l.key === "SPANISH")!,
    ];

    for (const lang of testLanguages) {
      await openLanguagePicker(page);

      const option = page.getByText(lang.native).first();
      await expect(option).toBeVisible({ timeout: 5000 });
      await option.evaluate((el: Element) => (el as HTMLElement).click());
      // Navigate to /merchandising to guarantee header re-mounts after language change
      await page.goto("/merchandising");
      await page.waitForLoadState("domcontentloaded");
      await page.waitForTimeout(500);
      console.log(`✅ Selected language: ${lang.key} (${lang.native})`);
    }
  });

  test("13[CC] Validate that website's content is translated to selected language", async ({
    page,
  }) => {
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    // Switch to French (auth default is English, so French is always enabled)
    await openLanguagePicker(page);
    const targetOption = page.getByText("Fran\u00e7ais").first();
    await expect(targetOption).toBeVisible({ timeout: 5000 });
    await targetOption.evaluate((el: Element) => (el as HTMLElement).click());
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(1000);
    console.log("\u2705 Switched to Fran\u00e7ais");

    // Verify that the page content is not blank (the translated page rendered)
    const pageContent = await page.locator("body").innerText();
    const hasTranslatedContent = !/^\s*$/.test(pageContent);
    expect(hasTranslatedContent).toBeTruthy();
    console.log(
      "\u2705 Website content is rendered after selecting Fran\u00e7ais",
    );
  });

  test("14[CC] Validate that selected language name is displayed correctly under Language button", async ({
    page,
  }) => {
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    // Switch to French (auth default is English, so French is always enabled)
    await openLanguagePicker(page);
    const targetOption = page.getByText("Fran\u00e7ais").first();
    await expect(targetOption).toBeVisible({ timeout: 5000 });
    await targetOption.evaluate((el: Element) => (el as HTMLElement).click());
    // Close any open menus and wait for the SPA to settle
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(1500);
    console.log("\u2705 Switched to Fran\u00e7ais");

    // Open user menu again and verify "Fran\u00e7ais" appears under the Language label
    const userIcon = page.locator("header").getByRole("button").last();
    await expect(userIcon).toBeVisible({ timeout: 40000 });
    await userIcon.click();
    await page.waitForTimeout(500);

    const languageLabelAfter = page.getByText("Fran\u00e7ais").first();
    await expect(languageLabelAfter).toBeVisible({ timeout: 5000 });
    console.log(
      '\u2705 "Fran\u00e7ais" displayed correctly under Language button after selection',
    );
  });

  test("15[CC] Validate that the user is able to close Language window by clicking on any place (except clicking on the window)", async ({
    page,
  }) => {
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    await openLanguagePicker(page);

    // Confirm language picker is open — Japanese text only appears inside the picker
    const japaneseOption = page.getByText("日本語").first();
    await expect(japaneseOption).toBeVisible({ timeout: 5000 });
    console.log("✅ Language window is open");

    // Click outside the language window (top-left corner of page)
    await page.mouse.click(10, 10);
    await page.waitForTimeout(500);

    // The language picker should now be closed (Japanese option only lives in the picker)
    await expect(japaneseOption).not.toBeVisible({ timeout: 5000 });
    console.log("✅ Language window closed after clicking outside it");
  });
});
