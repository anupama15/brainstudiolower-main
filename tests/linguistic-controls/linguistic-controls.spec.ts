import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

// ─── Test Data ────────────────────────────────────────────────────────────────

// List A – 100 unique terms
const LIST_A =
  "Shirt, Pants, Dress, Jacket, Coat, Sweater, Blouse, Skirt, Jeans, Shorts, Socks, Underwear, Bra, T-shirt, Polo, Cardigan, Hoodie, Vest, Tuxedo, Suit, Tie, Scarf, Hat, Cap, Beanie, Boots, Shoes, Sneakers, Sandals, Slippers, Gloves, Mittens, Belt, Buckle, Zipper, Button, Collar, Cuff, Hem, Seam, Pocket, Lapel, Sleeve, Neckline, Waistband, Strap, Lace, Ribbon, Embroidery, Pattern, Plaid, Striped, Polka dot, Floral, Denim, Cotton, Silk, Wool, Polyester, Fleece, Leather, Suede, Velvet, Linen, Satin, Nylon, Spandex, Corduroy, Tweed, Cashmere, Chiffon, Khaki, Sweatshirt, Tank top, Camisole, Leggings, Capris, Overalls, Jumpsuit, Romper, Bodysuit, Poncho, Shawl, Cape, Kimono, Robe, Pajamas, Nightgown, Boxer shorts, Briefs, Tights, Stockings, Suspenders, Garter, Apron, Windbreaker, Raincoat, Blazer, Tunic, Cloak";

// List B – 101st term (to exceed limit)
const LIST_B_EXTRA = "Anorak";

// First 99 terms of List A
const LIST_A_99 = LIST_A.split(", ").slice(0, 99).join(", ");

// 101 short tokens for TC-13 — triggers the over-limit state faster without stressing the SPA
const SHORT_LIST_101 = Array.from({ length: 101 }, (_, i) => `t${i + 1}`).join(
  ", ",
);

// ─── Navigation Helpers ───────────────────────────────────────────────────────

/** Maps human-readable tab names to the ?type= query param value. */
const TAB_TYPE: Record<string, string> = {
  "One-Way Synonym": "ONE_WAY_SYNONYM",
  "Two-Way Synonyms": "TWO_WAY_SYNONYM",
  "Do Not Associate": "DO_NOT_ASSOCIATE",
  "Ignore Action": "IGNORE",
  Replacement: "REPLACEMENT",
};

async function goToLinguisticControls(page: Page, type?: string) {
  const { collection, area } = getTestTarget();
  const query = type ? `?type=${type}` : "";
  const url = `/merchandising/linguisticControls/${collection}/${area}${query}`;
  // retry up to 3 times if the proxy returns a transient upstream error
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.goto(url);
    await page.waitForLoadState("networkidle").catch(() => {});
    if (!(await page.locator("text=no healthy upstream").isVisible())) break;
    await page.waitForTimeout(5000);
  }
  // Lower sometimes hangs on "Loading." — reload until the list renders
  for (let i = 0; i < 2; i++) {
    const loaded = await page
      .getByRole("tablist")
      .waitFor({ timeout: 15000 })
      .then(() => true)
      .catch(() => false);
    if (loaded) break;
    await page.reload();
    await page.waitForLoadState("networkidle").catch(() => {});
  }
  await page.waitForTimeout(1000);
}

async function openCreateForm(page: Page, tab: string) {
  const type = TAB_TYPE[tab] ?? tab.toUpperCase().replace(/\s+/g, "_");
  await goToLinguisticControls(page, type);
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Types text into a chip/tag combobox by dispatching real keyboard events
 * so comma keystrokes trigger chip creation, then commits the last token. */
async function typeIntoCombobox(
  page: Page,
  combobox: ReturnType<Page["getByRole"]>,
  text: string,
) {
  await combobox.click();
  await page.keyboard.type(text);
  await page.keyboard.press("Enter");
}

async function attemptSave(page: Page) {
  const saveBtn = page
    .getByRole("button", { name: /^(save|submit|create)$/i })
    .first();
  await saveBtn.click();
  await page.waitForTimeout(1000);
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

test.describe("Linguistic Controls — 100-Term Limit Validation", () => {
  test.setTimeout(120000);

  // ── TC-01: One-Way Synonym — Trigger Term counter at 100 ────────────────────
  test("TC-01: One-Way Synonym — Trigger Term inline counter shows 100/100 at limit", async ({
    page,
  }) => {
    await openCreateForm(page, "One-Way Synonym");

    const triggerField = page.getByRole("combobox").first();
    await triggerField.click();
    await page.keyboard.type(LIST_A);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);

    await expect(page.locator("text=/100\\s*\\/\\s*100/")).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator("text=101/100")).not.toBeVisible();
  });

  // ── TC-02: One-Way Synonym — Trigger Term exceeds 100-term limit ─────────────
  test("TC-02: One-Way Synonym — Trigger Term counter shows 101/100 and form does not save", async ({
    page,
  }) => {
    await openCreateForm(page, "One-Way Synonym");

    const triggerField = page.getByRole("combobox").first();
    await typeIntoCombobox(page, triggerField, `${LIST_A}, ${LIST_B_EXTRA}`);
    await page.waitForTimeout(500);

    await expect(page.locator("text=101/100")).toBeVisible({ timeout: 10000 });

    await attemptSave(page);
    expect(page.url()).toMatch(/_create|create/i);
  });

  // ── TC-03: One-Way Synonym — One-Way Synonym(s) counter at 100 ───────────────
  test("TC-03: One-Way Synonym — One-Way Synonym(s) inline counter shows 100/100 at limit", async ({
    page,
  }) => {
    await openCreateForm(page, "One-Way Synonym");

    const synonymField = page.getByRole("combobox").last();
    await synonymField.click();
    await page.keyboard.type(LIST_A);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);

    await expect(page.locator("text=/100\\s*\\/\\s*100/")).toBeVisible({
      timeout: 10000,
    });
    await expect(page.locator("text=101/100")).not.toBeVisible();
  });

  // ── TC-04: One-Way Synonym — One-Way Synonym(s) exceeds 100-term limit ────────
  test("TC-04: One-Way Synonym — One-Way Synonym(s) counter shows 101/100 and form does not save", async ({
    page,
  }) => {
    await openCreateForm(page, "One-Way Synonym");

    const synonymField = page.getByRole("combobox").last();
    await typeIntoCombobox(page, synonymField, `${LIST_A}, ${LIST_B_EXTRA}`);
    await page.waitForTimeout(500);

    await expect(page.locator("text=101/100")).toBeVisible({ timeout: 10000 });

    await attemptSave(page);
    expect(page.url()).toMatch(/_create|create/i);
  });

  // ── TC-05: Two-Way Synonyms — Inline counter displays at 100 terms ───────────
  test("TC-05: Two-Way Synonyms — inline counter shows 100/100 at limit", async ({
    page,
  }) => {
    await openCreateForm(page, "Two-Way Synonyms");

    const termField = page.getByRole("combobox", { name: /synonym/i });

    // This is a chip/tag input — typing commas triggers chip creation.
    // Use keyboard.type() so each comma keystroke is dispatched natively.
    await termField.click();
    await page.keyboard.type(LIST_A);
    await page.keyboard.press("Enter"); // confirm the last term
    await page.waitForTimeout(500);

    // Inline counter should show 100/100
    const counter = page.locator("text=/100\\s*\\/\\s*100/");
    await expect(counter).toBeVisible({ timeout: 10000 });

    // The synonym-limit error must NOT be shown at exactly 100 terms
    await expect(page.locator("text=101/100")).not.toBeVisible();
  });

  // ── TC-06: Two-Way Synonyms — Error when exceeding 100-term limit ───────────
  test("TC-06: Two-Way Synonyms — counter shows 101/100 and form does not save", async ({
    page,
  }) => {
    await openCreateForm(page, "Two-Way Synonyms");

    const termField = page.getByRole("combobox", { name: /synonym/i });

    // Enter 100 terms then add the 101st
    await typeIntoCombobox(page, termField, `${LIST_A}, ${LIST_B_EXTRA}`);
    await page.waitForTimeout(500);

    // Counter must show 101/100 (error state — turns red in the UI)
    await expect(page.locator("text=101/100")).toBeVisible({ timeout: 10000 });

    await attemptSave(page);

    // Form must NOT navigate away — still on the create page
    expect(page.url()).toMatch(/_create|create/i);
  });

  // ── TC-07: Do Not Associate — Trigger Term counter at 100 ──────────────────
  test("TC-07: Do Not Associate — trigger term inline counter shows 100/100", async ({
    page,
  }) => {
    await openCreateForm(page, "Do Not Associate");

    const triggerField = page.getByRole("combobox").first();

    await typeIntoCombobox(page, triggerField, LIST_A);
    await page.waitForTimeout(500);

    const counter = page.locator("text=/100\\s*\\/\\s*100/");
    await expect(counter).toBeVisible({ timeout: 10000 });

    // Counter at exactly 100 — must NOT be in over-limit state
    await expect(page.locator("text=101/100")).not.toBeVisible();
  });

  // ── TC-08: Do Not Associate — Trigger Term exceeds 100-term limit ───────────
  test("TC-08: Do Not Associate — trigger term error when exceeding 100-term limit", async ({
    page,
  }) => {
    await openCreateForm(page, "Do Not Associate");

    const triggerField = page.getByRole("combobox").first();

    await typeIntoCombobox(page, triggerField, `${LIST_A}, ${LIST_B_EXTRA}`);
    await page.waitForTimeout(500);

    // Counter must show 101/100 (error state)
    await expect(page.locator("text=101/100")).toBeVisible({ timeout: 10000 });

    await attemptSave(page);

    // Form must NOT navigate away
    expect(page.url()).toMatch(/_create|create/i);
  });

  // ── TC-09: Do Not Associate — "Do Not Associate Term" field exceeds limit ───
  test("TC-09: Do Not Associate — 'Do Not Associate Term' error when exceeding 100-term limit", async ({
    page,
  }) => {
    await openCreateForm(page, "Do Not Associate");

    // The Do Not Associate Term field is the second combobox on this form
    const doNotAssocField = page.getByRole("combobox").last();

    await typeIntoCombobox(page, doNotAssocField, `${LIST_A}, ${LIST_B_EXTRA}`);
    await page.waitForTimeout(500);

    // Counter must show 101/100 (error state)
    await expect(page.locator("text=101/100")).toBeVisible({ timeout: 10000 });

    await attemptSave(page);

    // Form must NOT navigate away
    expect(page.url()).toMatch(/_create|create/i);
  });

  // ── TC-10: Ignore Action — Term field exceeds 100-term limit ────────────────
  test("TC-10: Ignore Action — error message when exceeding 100-term limit", async ({
    page,
  }) => {
    await openCreateForm(page, "Ignore Action");

    const termField = page.getByRole("combobox").first();

    await typeIntoCombobox(page, termField, `${LIST_A}, ${LIST_B_EXTRA}`);
    await page.waitForTimeout(500);

    // Counter must show 101/100 (error state)
    await expect(page.locator("text=101/100")).toBeVisible({ timeout: 10000 });

    await attemptSave(page);

    // Form must NOT navigate away
    expect(page.url()).toMatch(/_create|create/i);
  });

  // ── TC-11: Ignore Action — Inline counter at limit boundary ─────────────────
  test("TC-11: Ignore Action — counter updates in real-time; shows 99/100 then 100/100", async ({
    page,
  }) => {
    await openCreateForm(page, "Ignore Action");

    const termField = page.getByRole("combobox").first();

    // Step 1: type 99 terms
    await typeIntoCombobox(page, termField, LIST_A_99);
    await page.waitForTimeout(500);

    await expect(page.locator("text=/99\\s*\\/\\s*100/")).toBeVisible({
      timeout: 10000,
    });

    // Step 2: add the 100th term (click back into field and type just the extra term)
    const termAt100 = LIST_A.split(", ")[99];
    await termField.click();
    await page.keyboard.type(termAt100);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);

    await expect(page.locator("text=/100\\s*\\/\\s*100/")).toBeVisible({
      timeout: 10000,
    });
  });

  // ── TC-12: Replacement — Trigger Term field exceeds 100-term limit ────────────
  test("TC-12: Replacement — trigger term error when exceeding 100-term limit", async ({
    page,
  }) => {
    await openCreateForm(page, "Replacement");

    const triggerField = page.getByRole("combobox").first();

    await typeIntoCombobox(page, triggerField, `${LIST_A}, ${LIST_B_EXTRA}`);
    await page.waitForTimeout(500);

    // Counter must show 101/100 (error state)
    await expect(page.locator("text=101/100")).toBeVisible({ timeout: 10000 });

    await attemptSave(page);

    // Form must NOT navigate away
    expect(page.url()).toMatch(/_create|create/i);
  });

  // ── TC-13: Validate error message is NOT generic ─────────────────────────────
  test("TC-13: Error messages are descriptive and not generic across all tabs", async ({
    page,
  }) => {
    test.setTimeout(600000); // 5 tabs × ~60s typing each + navigation overhead
    const tabs = [
      "One-Way Synonym",
      "Two-Way Synonyms",
      "Do Not Associate",
      "Ignore Action",
      "Replacement",
    ];

    for (const tab of tabs) {
      await openCreateForm(page, tab);

      const field = page.getByRole("combobox").first();
      await typeIntoCombobox(page, field, SHORT_LIST_101);
      await page.waitForTimeout(500);

      // The over-limit indicator (101/100 red counter) must be visible — specific, not generic
      await expect(page.locator("text=101/100")).toBeVisible({
        timeout: 10000,
      });

      // Generic errors must NOT be shown
      await expect(
        page.locator("text=/something went wrong|error occurred/i"),
      ).not.toBeVisible();
    }
  });

  // ── TC-14: Counter visibility in description text ───────────────────────────
  test("TC-14: CREATE form shows 0/100 counter and limit hint before any input", async ({
    page,
  }) => {
    test.setTimeout(200000); // 5-tab loop — needs extra headroom for cookie banner handling
    const tabs = [
      "One-Way Synonym",
      "Two-Way Synonyms",
      "Do Not Associate",
      "Ignore Action",
      "Replacement",
    ];

    for (const tab of tabs) {
      await openCreateForm(page, tab);

      // Counter starts at 0/100
      await expect(page.locator("text=/0\\s*\\/\\s*100/").first()).toBeVisible({
        timeout: 10000,
      });

      // Helper/description text mentions the 100-item limit
      await expect(page.locator("text=/100 item limit/i").first()).toBeVisible({
        timeout: 10000,
      });
    }
  });
});

// ─── Suite 1: Required Field Indicators ──────────────────────────────────────

test.describe("Linguistic Controls — Required Field Indicators (S4R-10733)", () => {
  test.setTimeout(120000);

  // TC-1.1: One-Way Synonym – Trigger Term required indicator
  test("TC-1.1: One-Way Synonym — Trigger Term shows required indicator and blocks empty save", async ({
    page,
  }) => {
    await openCreateForm(page, "One-Way Synonym");

    // Required indicator: combobox label contains "*"
    const triggerField = page.getByRole("combobox").first();
    await expect(triggerField).toHaveAccessibleName(/\*/);

    // Attempt save with empty field — form must not navigate away
    await attemptSave(page);
    expect(page.url()).toMatch(/_create|create/i);

    // A required-field validation error must be visible
    await expect(page.locator("text=/required/i").first()).toBeVisible({
      timeout: 10000,
    });
  });

  // TC-1.2: One-Way Synonym – One-Way Synonym(s) required indicator
  test("TC-1.2: One-Way Synonym — One-Way Synonym(s) shows required indicator and blocks empty save", async ({
    page,
  }) => {
    await openCreateForm(page, "One-Way Synonym");

    // Required indicator on second combobox
    const synonymField = page.getByRole("combobox").last();
    await expect(synonymField).toHaveAccessibleName(/\*/);

    // Fill Trigger Term so that field is not the cause of rejection
    const triggerField = page.getByRole("combobox").first();
    await typeIntoCombobox(page, triggerField, "Shirt");

    // Attempt save with One-Way Synonym(s) empty
    await attemptSave(page);
    expect(page.url()).toMatch(/_create|create/i);

    await expect(page.locator("text=/required/i").first()).toBeVisible({
      timeout: 10000,
    });
  });

  // TC-1.3: Two-Way Synonym – Two-Way Synonyms required indicator
  test("TC-1.3: Two-Way Synonym — Two-Way Synonyms shows required indicator and blocks empty save", async ({
    page,
  }) => {
    await openCreateForm(page, "Two-Way Synonyms");

    const synonymField = page.getByRole("combobox").first();
    await expect(synonymField).toHaveAccessibleName(/\*/);

    await attemptSave(page);
    expect(page.url()).toMatch(/_create|create/i);

    await expect(page.locator("text=/required/i").first()).toBeVisible({
      timeout: 10000,
    });
  });

  // TC-1.4: Do Not Associate – Trigger Term required indicator
  test("TC-1.4: Do Not Associate — Trigger Term shows required indicator and blocks empty save", async ({
    page,
  }) => {
    await openCreateForm(page, "Do Not Associate");

    const triggerField = page.getByRole("combobox").first();
    await expect(triggerField).toHaveAccessibleName(/\*/);

    await attemptSave(page);
    expect(page.url()).toMatch(/_create|create/i);

    await expect(page.locator("text=/required/i").first()).toBeVisible({
      timeout: 10000,
    });
  });

  // TC-1.5: Do Not Associate – Do Not Associate Term required indicator
  test("TC-1.5: Do Not Associate — Do Not Associate Term shows required indicator and blocks empty save", async ({
    page,
  }) => {
    await openCreateForm(page, "Do Not Associate");

    const doNotAssocField = page.getByRole("combobox").last();
    await expect(doNotAssocField).toHaveAccessibleName(/\*/);

    // Fill Trigger Term so that field is not the cause of rejection
    const triggerField = page.getByRole("combobox").first();
    await typeIntoCombobox(page, triggerField, "Shirt");

    await attemptSave(page);
    expect(page.url()).toMatch(/_create|create/i);

    await expect(page.locator("text=/required/i").first()).toBeVisible({
      timeout: 10000,
    });
  });

  // TC-1.6: Ignore Action – Ignore Action field required indicator
  test("TC-1.6: Ignore Action — Ignore Action field shows required indicator and blocks empty save", async ({
    page,
  }) => {
    await openCreateForm(page, "Ignore Action");

    const termField = page.getByRole("combobox").first();
    await expect(termField).toHaveAccessibleName(/\*/);

    await attemptSave(page);
    expect(page.url()).toMatch(/_create|create/i);

    await expect(page.locator("text=/required/i").first()).toBeVisible({
      timeout: 10000,
    });
  });

  // TC-1.7: Replacement – Trigger Term required indicator
  test("TC-1.7: Replacement — Trigger Term shows required indicator and blocks empty save", async ({
    page,
  }) => {
    await openCreateForm(page, "Replacement");

    const triggerField = page.getByRole("combobox").first();
    await expect(triggerField).toHaveAccessibleName(/\*/);

    await attemptSave(page);
    expect(page.url()).toMatch(/_create|create/i);

    await expect(page.locator("text=/required/i").first()).toBeVisible({
      timeout: 10000,
    });
  });
});

// ─── Suite 2: Word Limit – Error Clears After Correction ─────────────────────

test.describe("Linguistic Controls — Word Limit Error Clears After Correction (S4R-10733)", () => {
  test.setTimeout(120000);

  /** Types 101 terms into the first combobox, asserts the over-limit counter,
   *  then removes chips via Backspace until the counter is no longer at 101/100. */
  async function overLimitThenRecover(
    page: Page,
    tab: string,
    fieldIndex: number = 0,
  ) {
    await openCreateForm(page, tab);

    const field =
      fieldIndex === 0
        ? page.getByRole("combobox").first()
        : page.getByRole("combobox").last();

    // Step 1: exceed the limit
    await typeIntoCombobox(page, field, `${LIST_A}, Extra`);
    await page.waitForTimeout(500);
    await expect(page.locator("text=101/100")).toBeVisible({ timeout: 10000 });

    // Step 2: remove chips via Backspace until below the limit (remove 2 → 99/100)
    await field.click();
    await page.keyboard.press("Backspace"); // removes last chip → 100
    await page.waitForTimeout(300);
    await page.keyboard.press("Backspace"); // removes next chip → 99
    await page.waitForTimeout(300);

    // Step 3: error state must be gone
    await expect(page.locator("text=101/100")).not.toBeVisible({
      timeout: 10000,
    });
  }

  test("TC-2.1: One-Way Synonym — Trigger Term error clears after removing chips below limit", async ({
    page,
  }) => {
    await overLimitThenRecover(page, "One-Way Synonym", 0);
  });

  test("TC-2.2: One-Way Synonym — One-Way Synonym(s) error clears after removing chips below limit", async ({
    page,
  }) => {
    await overLimitThenRecover(page, "One-Way Synonym", 1);
  });

  test("TC-2.3: Two-Way Synonym — Two-Way Synonyms error clears after removing chips below limit", async ({
    page,
  }) => {
    await overLimitThenRecover(page, "Two-Way Synonyms", 0);
  });

  test("TC-2.4: Do Not Associate — Trigger Term error clears after removing chips below limit", async ({
    page,
  }) => {
    await overLimitThenRecover(page, "Do Not Associate", 0);
  });

  test("TC-2.5: Do Not Associate — Do Not Associate Term error clears after removing chips below limit", async ({
    page,
  }) => {
    await overLimitThenRecover(page, "Do Not Associate", 1);
  });

  test("TC-2.6: Ignore Action — Ignore Action error clears after removing chips below limit", async ({
    page,
  }) => {
    await overLimitThenRecover(page, "Ignore Action", 0);
  });

  test("TC-2.7: Replacement — Trigger Term error clears after removing chips below limit", async ({
    page,
  }) => {
    await overLimitThenRecover(page, "Replacement", 0);
  });
});
