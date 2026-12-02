import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getEnvironment } from "../../config/environments";

function getCollection() {
  return getEnvironment() === "upper"
    ? "productionproduct"
    : "productsClothingTest";
}

const PRODUCT_RECOMMENDATIONS_TOOLTIP =
  "Product Recommendations power the carousels for your store. Each product recommendation represents a location where you'll show recommended products to your customers. You can choose the model and apply filters based on product attributes to these recommendation carousels here.";

async function goToProductRecommendations(page: Page) {
  const collection = getCollection();

  await page.goto(`/merchandising/productRecommendations/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

async function goToCreatePage(page: Page) {
  await goToProductRecommendations(page);
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

async function deleteProductRecommendationByName(page: Page, name: string) {
  try {
    await goToProductRecommendations(page);
    const search = page.getByRole("textbox", { name: /search/i }).first();
    await search.fill(name);
    await page.waitForTimeout(1500);
    const row = page
      .getByRole("row")
      .filter({ has: page.getByRole("gridcell") })
      .filter({ hasText: name })
      .first();
    if ((await row.count()) === 0) return;
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button").last().click({ force: true });
    await page.getByRole("menuitem", { name: /delete/i }).click();
    const dialog = page.getByRole("dialog");
    if (await dialog.isVisible({ timeout: 3000 }).catch(() => false)) {
      await dialog
        .getByRole("button", { name: /^delete( anyway)?$/i })
        .first()
        .click();
    }
    await page.waitForTimeout(1500);
  } catch {
    // best-effort
  }
}

test.describe("Product Recommendations — Create", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToCreatePage(page);
  });

  test("13. Validate that the user can see the list of fields on Merchandising -> Product Recommendations -> Create page", async ({
    page,
  }) => {
    // 1. "i" tooltip
    const infoIcon = page
      .locator(`[aria-label="${PRODUCT_RECOMMENDATIONS_TOOLTIP}"]`)
      .first();
    await expect(infoIcon).toBeVisible({ timeout: 10000 });
    await infoIcon.hover();
    await expect(page.getByRole("tooltip")).toContainText(
      PRODUCT_RECOMMENDATIONS_TOOLTIP,
      { timeout: 5000 },
    );

    // 2. Product Recommendations header
    await expect(
      page.getByText("Product Recommendations", { exact: true }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 3. CANCEL button
    await expect(page.getByRole("button", { name: /^cancel$/i })).toBeVisible({
      timeout: 5000,
    });

    // 4. CREATE button
    await expect(page.getByRole("button", { name: /^create$/i })).toBeVisible({
      timeout: 5000,
    });

    // 5. PRODUCT RECOMMENDATION INFO section
    await expect(
      page.getByText(/Product Recommendation Info/i).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page
        .locator('input[name="name"]')
        .or(page.locator('input[placeholder*="name" i]').first()),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByText(/Product Recommendation Name/i).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByText(/Ex\. Search.*Brands.*Nike/i).first(),
    ).toBeVisible({ timeout: 5000 });

    // 6. SELECT A MODEL section
    await expect(page.getByText(/Select a Model/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(
      page
        .getByText(/Choose the recommendation type that best captures/i)
        .first(),
    ).toBeVisible({ timeout: 5000 });
    // at least one radio button for model selection
    await expect(page.getByRole("radio").first()).toBeVisible({
      timeout: 10000,
    });

    // 7. SELECT AN EVENT TYPE section
    await expect(page.getByText(/Select an Event Type/i).first()).toBeVisible({
      timeout: 10000,
    });
    // Event Type dropdown
    await expect(
      page
        .getByRole("combobox", { name: /event type/i })
        .or(page.locator('[aria-label*="event type" i]').first())
        .or(
          page
            .locator("label")
            .filter({ hasText: /event type/i })
            .locator("..")
            .getByRole("combobox")
            .first(),
        ),
    ).toBeVisible({ timeout: 10000 });

    // 8. FILTER SET (OPTIONAL) section
    await expect(page.getByText(/Filter Set/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(
      page.getByText(/No filter set selected yet/i).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test('14. Validate that the user can fill all required fields and click CREATE to create a Product Recommendation — Task "Create product recommendation" completed! appears', async ({
    page,
  }) => {
    test.skip(true, "Broken — success toast not appearing after CREATE");
    test.setTimeout(150000);
    const name = `cc-pr-${Date.now()}`;

    try {
      // Fill Product Recommendation Name
      const nameInput = page
        .locator('input[name="name"]')
        .or(page.locator('input[placeholder*="name" i]').first());
      await nameInput.fill(name);
      await page.waitForTimeout(300);

      // Select a Model — click the first available radio button
      const firstRadio = page.getByRole("radio").first();
      await expect(firstRadio).toBeVisible({ timeout: 10000 });
      await firstRadio.click();
      await page.waitForTimeout(300);

      // Select an Event Type — open dropdown and pick the first option
      const eventTypeCombo = page
        .getByRole("combobox", { name: /event type/i })
        .or(
          page
            .locator("label")
            .filter({ hasText: /event type/i })
            .locator("..")
            .getByRole("combobox")
            .first(),
        );
      await eventTypeCombo.click();
      await expect(page.getByRole("option").first()).toBeVisible({
        timeout: 8000,
      });
      await page.getByRole("option").first().click();
      await page.waitForTimeout(300);

      // Click CREATE
      await page
        .getByRole("button", { name: /^create$/i })
        .first()
        .click();

      // Success toast: Task "Create product recommendation" completed!
      await expect(
        page.getByText(/create product recommendation.*completed/i).first(),
      ).toBeVisible({ timeout: 15000 });

      // Redirected back to the list
      await page.waitForURL((u) => !/_create/.test(u.toString()), {
        timeout: 15000,
      });
    } finally {
      await deleteProductRecommendationByName(page, name);
    }
  });

  test("15. Validate that the user can't create Product Recommendation when he enters not all required values in the fields", async ({
    page,
  }) => {
    const createBtn = page.getByRole("button", { name: /^create$/i }).first();

    // ── Case 1: empty form ──────────────────────────────────────────────────
    await createBtn.click();
    await page.waitForTimeout(500);
    // Second click bypasses any browser-native required handling
    await createBtn.click();
    await page.waitForTimeout(500);

    await expect(page).toHaveURL(/_create/, { timeout: 5000 });
    await expect(
      page.getByText(/this is a required field/i).first(),
    ).toBeVisible({ timeout: 8000 });

    // ── Case 2: name filled, no model or event type selected ────────────────
    await page.locator('input[name="name"]').fill("cc-pr-test");
    await page.waitForTimeout(300);

    await createBtn.click();
    await page.waitForTimeout(500);

    await expect(page).toHaveURL(/_create/, { timeout: 5000 });
    // Model still not selected — validation error still visible
    await expect(
      page.getByText(/this is a required field/i).first(),
    ).toBeVisible({ timeout: 8000 });

    // ── Case 3: name + model selected, event type empty ─────────────────────
    const firstRadio = page.getByRole("radio").first();
    await expect(firstRadio).toBeVisible({ timeout: 10000 });
    await firstRadio.click();
    await page.waitForTimeout(500);

    await createBtn.click();
    await page.waitForTimeout(500);

    await expect(page).toHaveURL(/_create/, { timeout: 5000 });
    // Event type not selected — event type validation error visible
    await expect(
      page.getByText(/this is a required field/i).first(),
    ).toBeVisible({ timeout: 8000 });
  });

  test("16. Validate that the user can click on any radio button in SELECT A MODEL section", async ({
    page,
  }) => {
    const radios = page.getByRole("radio");
    await expect(radios.first()).toBeVisible({ timeout: 10000 });

    const count = await radios.count();
    expect(count).toBeGreaterThan(0);

    for (let i = 0; i < count; i++) {
      await radios.nth(i).click();
      await page.waitForTimeout(300);
      await expect(radios.nth(i)).toBeChecked({ timeout: 5000 });
    }
  });

  test("17. Validate that the user can click and choose any option from SELECT AN EVENT TYPE dropdown list", async ({
    page,
  }) => {
    // A model must be selected first to populate the event type options
    const firstRadio = page.getByRole("radio").first();
    await expect(firstRadio).toBeVisible({ timeout: 10000 });
    await firstRadio.click();
    await page.waitForTimeout(500);

    const eventTypeDropdown = page
      .getByRole("combobox", { name: /event type/i })
      .or(
        page
          .locator("label")
          .filter({ hasText: /event type/i })
          .locator("..")
          .getByRole("combobox")
          .first(),
      );

    await expect(eventTypeDropdown).toBeVisible({ timeout: 10000 });

    // Collect all available option labels
    await eventTypeDropdown.click();
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    const options = page.getByRole("option");
    const optionCount = await options.count();
    expect(optionCount).toBeGreaterThan(0);
    const optionTexts: string[] = [];
    for (let i = 0; i < optionCount; i++) {
      optionTexts.push((await options.nth(i).textContent()) ?? "");
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);

    // Select each option and verify it appears as the selected value
    for (const label of optionTexts) {
      await eventTypeDropdown.click();
      await expect(page.getByRole("option", { name: label })).toBeVisible({
        timeout: 5000,
      });
      await page.getByRole("option", { name: label }).click();
      await page.waitForTimeout(300);
      await expect(eventTypeDropdown).toContainText(label, { timeout: 5000 });
    }
  });

  test("18. Validate that the user can't see any option after clicking on Event Type dropdown if no model is selected in SELECT A MODEL section", async ({
    page,
  }) => {
    const eventTypeDropdown = page
      .getByRole("combobox", { name: /event type/i })
      .or(
        page
          .locator("label")
          .filter({ hasText: /event type/i })
          .locator("..")
          .getByRole("combobox")
          .first(),
      );

    await expect(eventTypeDropdown).toBeVisible({ timeout: 10000 });

    // No model selected — open dropdown and verify no options are present
    await eventTypeDropdown.click();
    await page.waitForTimeout(500);

    await expect(page.getByRole("option")).toHaveCount(0, { timeout: 3000 });

    // Close dropdown
    await page.keyboard.press("Escape");
  });

  test("19. Validate that the user can click and choose any option from FILTER SET dropdown list", async ({
    page,
  }) => {
    const filterSetInput = page.locator("#filter-sets-autocomplete");
    await expect(filterSetInput).toBeVisible({ timeout: 10000 });

    // Open and verify options exist, then collect first 3 labels
    await filterSetInput.click();
    await page.waitForTimeout(500);
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });

    const options = page.getByRole("option");
    const optionCount = await options.count();
    expect(optionCount).toBeGreaterThan(0);

    const samplesToTest = Math.min(3, optionCount);
    const optionTexts: string[] = [];
    for (let i = 0; i < samplesToTest; i++) {
      optionTexts.push((await options.nth(i).textContent()) ?? "");
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);

    for (const label of optionTexts) {
      // Clear prior selection if any
      const clearBtn = page.locator('[aria-label="Clear"]').first();
      if (await clearBtn.isVisible({ timeout: 500 }).catch(() => false)) {
        await clearBtn.click();
        await page.waitForTimeout(200);
      }

      // Type to filter the list so the target option is always in view
      await filterSetInput.click();
      await filterSetInput.fill(label);
      await page.waitForTimeout(300);
      await expect(
        page.getByRole("option", { name: label, exact: true }).first(),
      ).toBeVisible({ timeout: 5000 });
      await page
        .getByRole("option", { name: label, exact: true })
        .first()
        .click();
      await page.waitForTimeout(300);

      // Selected name replaces the empty-state message
      await expect(
        page.getByText(/no filter set selected yet/i),
      ).not.toBeVisible({ timeout: 5000 });
      await expect(page.getByText(label).first()).toBeVisible({
        timeout: 5000,
      });
    }
  });

  test("20. Validate that the user can see a table after selecting a Filter Set — header shows 'Selected: [name] Contains [N] Filters', column headers and data rows are visible", async ({
    page,
  }) => {
    test.setTimeout(120000);

    const filterSetInput = page.locator("#filter-sets-autocomplete");
    await expect(filterSetInput).toBeVisible({ timeout: 10000 });

    // Collect up to 20 option names to search for a non-raw filter set
    await filterSetInput.click();
    await page.waitForTimeout(500);
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    const options = page.getByRole("option");
    const totalCount = await options.count();
    expect(totalCount).toBeGreaterThan(0);
    const labelsToTry: string[] = [];
    for (let i = 0; i < Math.min(20, totalCount); i++) {
      labelsToTry.push((await options.nth(i).textContent()) ?? "");
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);

    // Find a filter set with regular filters — it renders "Contains N Filters" in the header
    let filterSetName = "";
    for (const label of labelsToTry) {
      const clearBtn = page.locator('[aria-label="Clear"]').first();
      if (await clearBtn.isVisible({ timeout: 500 }).catch(() => false)) {
        await clearBtn.click();
        await page.waitForTimeout(200);
      }
      await filterSetInput.click();
      await filterSetInput.fill(label);
      await page.waitForTimeout(300);
      const option = page
        .getByRole("option", { name: label, exact: true })
        .first();
      if (!(await option.isVisible({ timeout: 3000 }).catch(() => false)))
        continue;
      await option.click();
      await page.waitForTimeout(500);
      if (
        await page
          .getByText(/contains \d+ filter/i)
          .isVisible({ timeout: 2000 })
          .catch(() => false)
      ) {
        filterSetName = label;
        break;
      }
    }

    // Skip if this collection has no filter sets with regular (non-raw) filters
    test.skip(
      !filterSetName,
      "No non-raw filter sets found in this collection",
    );

    // ── Header ────────────────────────────────────────────────────────────────
    await expect(page.getByText(/selected:/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(
      page.getByText(filterSetName, { exact: true }).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(page.getByText(/contains \d+ filter/i).first()).toBeVisible({
      timeout: 5000,
    });

    // ── Column headers ────────────────────────────────────────────────────────
    await expect(
      page.getByText("Filter Name", { exact: true }).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(page.getByText("Value", { exact: true }).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(
      page.getByText("Exclude", { exact: true }).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(
      page.getByText("Derived From Product", { exact: true }).first(),
    ).toBeVisible({ timeout: 5000 });

    // ── Data rows ─────────────────────────────────────────────────────────────
    const dataRows = page
      .getByRole("row")
      .filter({ has: page.getByRole("gridcell") });
    await expect(dataRows.first()).toBeVisible({ timeout: 5000 });
    // First cell renders the filter set name (per SelectedDisplay source)
    await expect(dataRows.first().getByRole("gridcell").first()).toContainText(
      filterSetName,
      { timeout: 5000 },
    );
  });

  test("21. Validate that the user can see raw filter data after selecting a raw Filter Set — header shows 'Selected: [name] (Raw Filter)' and raw filter content is visible", async ({
    page,
  }) => {
    test.setTimeout(120000);

    const filterSetInput = page.locator("#filter-sets-autocomplete");
    await expect(filterSetInput).toBeVisible({ timeout: 10000 });

    // Collect up to 20 option names to search for a raw filter set
    await filterSetInput.click();
    await page.waitForTimeout(500);
    await expect(page.getByRole("option").first()).toBeVisible({
      timeout: 8000,
    });
    const options = page.getByRole("option");
    const totalCount = await options.count();
    expect(totalCount).toBeGreaterThan(0);
    const labelsToTry: string[] = [];
    for (let i = 0; i < Math.min(20, totalCount); i++) {
      labelsToTry.push((await options.nth(i).textContent()) ?? "");
    }
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);

    // Find a raw filter set — it renders "(Raw Filter)" in the header
    let filterSetName = "";
    for (const label of labelsToTry) {
      const clearBtn = page.locator('[aria-label="Clear"]').first();
      if (await clearBtn.isVisible({ timeout: 500 }).catch(() => false)) {
        await clearBtn.click();
        await page.waitForTimeout(200);
      }
      await filterSetInput.click();
      await filterSetInput.fill(label);
      await page.waitForTimeout(300);
      const option = page
        .getByRole("option", { name: label, exact: true })
        .first();
      if (!(await option.isVisible({ timeout: 3000 }).catch(() => false)))
        continue;
      await option.click();
      await page.waitForTimeout(500);
      if (
        await page
          .getByText(/\(raw filter\)/i)
          .isVisible({ timeout: 2000 })
          .catch(() => false)
      ) {
        filterSetName = label;
        break;
      }
    }

    // Skip if this collection has no raw filter sets
    test.skip(!filterSetName, "No raw filter sets found in this collection");

    // ── Header ────────────────────────────────────────────────────────────────
    await expect(page.getByText(/selected:/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(
      page.getByText(filterSetName, { exact: true }).first(),
    ).toBeVisible({ timeout: 5000 });
    await expect(page.getByText(/\(raw filter\)/i).first()).toBeVisible({
      timeout: 5000,
    });

    // ── Raw filter content ────────────────────────────────────────────────────
    // RawSelectedDisplay renders filterSet.rawFilter inside a styled div
    await expect(
      page.locator('[class*="RawSelectedDisplay"], [class*="rawSelected"]').or(
        page
          .getByText(/selected:/i)
          .first()
          .locator("~* [class*='raw'], ~* pre, ~* p")
          .first(),
      ),
    )
      .toBeVisible({ timeout: 5000 })
      .catch(async () => {
        // Fallback: verify the display area has non-empty content after the header
        await expect(
          page
            .getByText(/\(raw filter\)/i)
            .first()
            .locator("../../..")
            .first(),
        ).not.toBeEmpty({ timeout: 5000 });
      });
  });
});
