import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

async function ensureCollectionAndArea(page: Page, queryString = "") {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/rules/${collection}/${area}${queryString}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});

  if ((await page.content()).includes(area)) {
    return;
  }

  const areaDropdown = page
    .locator(
      '[data-testid="area-select"], [aria-label*="area" i], [aria-label*="Area" i]',
    )
    .first();
  await areaDropdown.click();
  await page.locator('input[placeholder="Search"]').last().fill(area);
  await page.getByRole("option", { name: new RegExp(area, "i") }).click();
  await page
    .locator('button:has-text("APPLY"):not([disabled])')
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
}

test.describe("New Rule UI - Recall", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("12 [RECALL], Validate that the user can collapse+expand Products section", async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Recall lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^recall$/i }).click();

    // "Products" is the "Include or exclude products by ID" panel — scope by its
    // own heading text since both Recall panels share the same data-testid.
    const productsPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /include or exclude products by id/i });
    const toggleButton = productsPanel.getByRole("button", {
      name: /collapse section|expand section/i,
    });
    const panelContent = productsPanel.locator('[data-testid="panel-content"]');

    // Expanded by default.
    await expect(panelContent).toBeVisible();
    await expect(toggleButton).toHaveAttribute(
      "aria-label",
      /collapse section/i,
    );

    // Collapse.
    await toggleButton.click();
    await expect(panelContent).not.toBeVisible();
    await expect(toggleButton).toHaveAttribute("aria-label", /expand section/i);

    // Expand again.
    await toggleButton.click();
    await expect(panelContent).toBeVisible();
    await expect(toggleButton).toHaveAttribute(
      "aria-label",
      /collapse section/i,
    );
  });

  test("13 [RECALL] Validate that the user can collapse+expand Attributes section", async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Recall lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^recall$/i }).click();

    // "Attributes" is the "Include or exclude products by attribute" panel —
    // scope by its own heading text since both Recall panels share the same data-testid.
    const attributesPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /include or exclude products by attribute/i });
    const toggleButton = attributesPanel.getByRole("button", {
      name: /collapse section|expand section/i,
    });
    const panelContent = attributesPanel.locator(
      '[data-testid="panel-content"]',
    );

    // Expanded by default.
    await expect(panelContent).toBeVisible();
    await expect(toggleButton).toHaveAttribute(
      "aria-label",
      /collapse section/i,
    );

    // Collapse.
    await toggleButton.click();
    await expect(panelContent).not.toBeVisible();
    await expect(toggleButton).toHaveAttribute("aria-label", /expand section/i);

    // Expand again.
    await toggleButton.click();
    await expect(panelContent).toBeVisible();
    await expect(toggleButton).toHaveAttribute(
      "aria-label",
      /collapse section/i,
    );
  });

  test("14 [RECALL] Validate that the user can collapse+expand Filter By Search section by clicking on gear icon", async ({
    page,
  }) => {
    // The app resolves this flag via a query-params provider that takes priority
    // over LaunchDarkly (see feature-flags-service-init.ts), so force it on here.
    await ensureCollectionAndArea(page, "?enableRecallSearchFiltering=1");

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Recall lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^recall$/i }).click();

    // Skip defensively in case the override above doesn't apply on this environment.
    const gearButton = page.getByRole("button", {
      name: /^filter by search$/i,
    });
    if ((await gearButton.count()) === 0) {
      test.skip(
        true,
        "Filter by search feature flag not enabled on this environment",
      );
    }

    const filterBySearchPanel = page.getByText("Filter by search", {
      exact: true,
    });
    const searchValueInput = page.getByRole("combobox", { name: /^value$/i });

    // Collapsed by default.
    await expect(filterBySearchPanel).toHaveCount(0);
    await expect(searchValueInput).toHaveCount(0);
    await expect(gearButton).toHaveAttribute("aria-expanded", "false");

    // Expand via the gear icon.
    await gearButton.click();
    await expect(filterBySearchPanel).toBeVisible();
    await expect(searchValueInput).toBeVisible();
    await expect(gearButton).toHaveAttribute("aria-expanded", "true");

    // Collapse again via the gear icon.
    await gearButton.click();
    await expect(filterBySearchPanel).toHaveCount(0);
    await expect(searchValueInput).toHaveCount(0);
    await expect(gearButton).toHaveAttribute("aria-expanded", "false");
  });

  test("15 [RECALL] Validate that the user can Delete Products section at the Recall tab by clicking on Trash btn", async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Recall lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^recall$/i }).click();

    // "Products" is the "Include or exclude products by ID" panel.
    const productsPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /include or exclude products by id/i });

    // The "Include" row is the first Product ID field/Clear All (trash) pair in the panel.
    const productIdInput = productsPanel
      .getByRole("combobox", { name: /^product id$/i })
      .first();
    const clearAllButton = productsPanel
      .getByRole("button", { name: /^clear all$/i })
      .first();

    await expect(clearAllButton).toBeDisabled();

    const productId = `test-product-${Date.now()}`;
    // This input renders with a 0px computed width (a known compact-input clipping
    // issue, ref. S4R-11321), which fails Playwright's visibility check for
    // click/fill — focus() has no such check, so drive it via the keyboard instead.
    await productIdInput.focus();
    await page.keyboard.type(productId);
    await page.keyboard.press("Enter");

    await expect(page.getByText(productId)).toBeVisible();
    await expect(clearAllButton).toBeEnabled();

    // Delete the Products section content via the trash button.
    await clearAllButton.click();

    await expect(page.getByText(productId)).toHaveCount(0);
    await expect(clearAllButton).toBeDisabled();
  });

  test("16 [RECALL] Validate that the user can Delete Attributes section at the Recall tab by clicking on Trash btn", async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Recall lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^recall$/i }).click();

    // "Attributes" is the "Include or exclude products by attribute" panel.
    const attributesPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /include or exclude products by attribute/i });

    const conditionHeadings = attributesPanel.getByText(/^Condition \d+$/);
    await expect(conditionHeadings).toHaveCount(1);

    // Adding a second condition group enables the (section-level) trash button —
    // a lone condition can't be deleted.
    await attributesPanel
      .getByRole("button", { name: /add condition group/i })
      .click();
    await expect(conditionHeadings).toHaveCount(2);

    // The first "Delete this trigger set" button in DOM order is the group/section-level
    // trash button, rendered before that group's own per-attribute-row delete button.
    const deleteSectionButton = attributesPanel
      .getByRole("button", { name: /^delete this trigger set$/i })
      .first();
    await expect(deleteSectionButton).toBeEnabled();

    await deleteSectionButton.click();

    await expect(conditionHeadings).toHaveCount(1);
  });

  test('17 [RECALL] Validate that the user can Delete Products at Include Field by clicking on "x" btn for Recall tab', async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Recall lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^recall$/i }).click();

    // "Products" is the "Include or exclude products by ID" panel.
    const productsPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /include or exclude products by id/i });

    // The "Include" row is the first Product ID field/Clear All (trash) pair in the panel.
    const productIdInput = productsPanel
      .getByRole("combobox", { name: /^product id$/i })
      .first();
    const autocomplete = productsPanel.locator(".MuiAutocomplete-root").first();

    const productId = `test-product-${Date.now()}`;
    // This input renders with a 0px computed width (a known compact-input clipping
    // issue, ref. S4R-11321), which fails Playwright's visibility check for
    // click/fill — focus() has no such check, so drive it via the keyboard instead.
    await productIdInput.focus();
    await page.keyboard.type(productId);
    await page.keyboard.press("Enter");

    await expect(page.getByText(productId)).toBeVisible();

    // The input's own "x" (Clear) button is hidden while the input is focused, and only
    // renders on hover once a product is added — distinct from the row-level "Clear All" btn.
    // Hover the wrapper (not the input itself, which can render 0px wide, ref. S4R-11321).
    await page.keyboard.press("Tab");
    await autocomplete.hover();
    const clearButton = autocomplete.getByRole("button", {
      name: "Clear",
      exact: true,
    });
    await clearButton.click();

    await expect(page.getByText(productId)).toHaveCount(0);
  });

  test('18 [RECALL] Validate that the user can Delete Products at Exclude Field by clicking on "x" btn for Recall tab', async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Recall lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^recall$/i }).click();

    // "Products" is the "Include or exclude products by ID" panel.
    const productsPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /include or exclude products by id/i });

    // The "Exclude" row is the last Product ID field/Clear All (trash) pair in the panel.
    const productIdInput = productsPanel
      .getByRole("combobox", { name: /^product id$/i })
      .last();
    const autocomplete = productsPanel.locator(".MuiAutocomplete-root").last();

    const productId = `test-product-${Date.now()}`;
    // This input renders with a 0px computed width (a known compact-input clipping
    // issue, ref. S4R-11321), which fails Playwright's visibility check for
    // click/fill — focus() has no such check, so drive it via the keyboard instead.
    await productIdInput.focus();
    await page.keyboard.type(productId);
    await page.keyboard.press("Enter");

    await expect(page.getByText(productId)).toBeVisible();

    // The input's own "x" (Clear) button is hidden while the input is focused, and only
    // renders on hover once a product is added — distinct from the row-level "Clear All" btn.
    // Hover the wrapper (not the input itself, which can render 0px wide, ref. S4R-11321).
    await page.keyboard.press("Tab");
    await autocomplete.hover();
    const clearButton = autocomplete.getByRole("button", {
      name: "Clear",
      exact: true,
    });
    await clearButton.click();

    await expect(page.getByText(productId)).toHaveCount(0);
  });

  test("19 [RECALL] Validate that the user can Delete Condition for Attributes at the Recall tab by clicking on trash btn when user have at least 2 conditions", async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Recall lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^recall$/i }).click();

    // "Attributes" is the "Include or exclude products by attribute" panel.
    const attributesPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /include or exclude products by attribute/i });

    const conditionHeadings = attributesPanel.getByText(/^Condition \d+$/);
    const deleteConditionButton = attributesPanel.getByRole("button", {
      name: /^delete this trigger set$/i,
    });

    // Build up at least 3 conditions so every extra one gets exercised by the loop below.
    while ((await conditionHeadings.count()) < 3) {
      await attributesPanel
        .getByRole("button", { name: /add condition group/i })
        .click();
    }

    const startCount = await conditionHeadings.count();

    // Delete conditions one at a time down to the minimum of 1 — a lone condition can't be deleted.
    for (let remaining = startCount; remaining > 1; remaining--) {
      await expect(conditionHeadings).toHaveCount(remaining);
      await deleteConditionButton.first().click();
      await expect(conditionHeadings).toHaveCount(remaining - 1);
    }

    await expect(conditionHeadings).toHaveCount(1);
  });

  test('20 [RECALL] Validate that the user can Delete Condition Values for Attributes at the Recall tab by clicking on "x" btn', async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Recall lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^recall$/i }).click();

    // "Attributes" is the "Include or exclude products by attribute" panel.
    const attributesPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /include or exclude products by attribute/i });

    // Pick the first available attribute to reveal the Value field.
    await attributesPanel
      .getByRole("combobox", { name: /^attribute$/i })
      .click();
    await page.getByRole("option").first().click();

    const valueInput = attributesPanel.getByRole("combobox", {
      name: /^value$/i,
    });
    const valueChipA = attributesPanel.getByRole("button", {
      name: "condition-value-1",
    });
    const valueChipB = attributesPanel.getByRole("button", {
      name: "condition-value-2",
    });

    await valueInput.focus();
    await page.keyboard.type("condition-value-1");
    await page.keyboard.press("Enter");

    // The Value combobox loses its "Value" accessible name once it holds a
    // chip, so re-locate it positionally (last combobox) for the 2nd entry.
    await attributesPanel.getByRole("combobox").last().focus();
    await page.keyboard.type("condition-value-2");
    await page.keyboard.press("Enter");
    await expect(valueChipA).toBeVisible();
    await expect(valueChipB).toBeVisible();

    // The Value field's own "x" (Clear) button deletes every chip in that
    // input at once, rather than a single chip at a time.
    await attributesPanel
      .getByRole("button", { name: /^clear$/i })
      .last()
      .click();

    await expect(valueChipA).toHaveCount(0);
    await expect(valueChipB).toHaveCount(0);
  });

  test('21 [RECALL] Validate that the user can Delete Filter By Search  by clicking on "x" btn', async ({
    page,
  }) => {
    // The app resolves this flag via a query-params provider that takes priority
    // over LaunchDarkly (see feature-flags-service-init.ts), so force it on here.
    await ensureCollectionAndArea(page, "?enableRecallSearchFiltering=1");

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Recall lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^recall$/i }).click();

    // Skip defensively in case the override above doesn't apply on this environment.
    const gearButton = page.getByRole("button", {
      name: /^filter by search$/i,
    });
    if ((await gearButton.count()) === 0) {
      test.skip(
        true,
        "Filter by search feature flag not enabled on this environment",
      );
    }

    // Collapsed by default — the Value field only renders once expanded via the gear icon.
    await gearButton.click();

    const searchValueInput = page.getByRole("combobox", { name: /^value$/i });
    const autocomplete = page
      .locator(".MuiAutocomplete-root")
      .filter({ has: searchValueInput });

    const searchValue = `test-search-${Date.now()}`;
    await searchValueInput.focus();
    await page.keyboard.type(searchValue);
    await page.keyboard.press("Enter");

    await expect(page.getByText(searchValue)).toBeVisible();

    // The input's own "x" (Clear) button is hidden while the input is focused, and only
    // renders on hover once a value is added — same as the Recall Products fields.
    // Hover the wrapper (not the input itself, which can render 0px wide, ref. S4R-11321).
    await page.keyboard.press("Tab");
    await autocomplete.hover();
    const clearButton = autocomplete.getByRole("button", {
      name: "Clear",
      exact: true,
    });
    await clearButton.click();

    await expect(page.getByText(searchValue)).toHaveCount(0);
  });

  test("22 [RECALL] Validate that all chips can be deleted for the Recall tab", async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Recall lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^recall$/i }).click();

    // "Attributes" is the "Include or exclude products by attribute" panel.
    const attributesPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /include or exclude products by attribute/i });

    // Pick the first available attribute to reveal the Value field.
    await attributesPanel
      .getByRole("combobox", { name: /^attribute$/i })
      .click();
    await page.getByRole("option").first().click();

    const values = ["chip-1", "chip-2", "chip-3"];
    for (const value of values) {
      // The Value combobox loses its "Value" accessible name once it holds a
      // chip, so re-locate it positionally (last combobox) for every entry.
      await attributesPanel.getByRole("combobox").last().focus();
      await page.keyboard.type(value);
      await page.keyboard.press("Enter");
    }

    const valueChips = attributesPanel.getByRole("button", {
      name: new RegExp(`^(${values.join("|")})$`),
    });
    await expect(valueChips).toHaveCount(values.length);

    // Delete each chip one at a time via its own hover-revealed "x" delete
    // icon, rather than the field's "Clear" (delete-all) button.
    for (let remaining = values.length; remaining > 0; remaining--) {
      const chip = valueChips.first();
      await chip.hover();
      await chip.locator(".MuiChip-deleteIcon").click();
      await expect(valueChips).toHaveCount(remaining - 1);
    }
  });
});
