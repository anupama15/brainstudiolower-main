import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

async function ensureCollectionAndArea(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/rules/${collection}/${area}`);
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

// The "Set up experiment"/"Add Variant" buttons both open the same
// name-a-variant dialog — fill it and confirm.
async function createVariant(page: Page, variantName: string) {
  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ state: "visible" });
  await dialog.getByPlaceholder(/write variant name here/i).fill(variantName);
  await dialog.getByRole("button", { name: /^save$/i }).click();
  await expect(dialog).toHaveCount(0);
  await page.waitForTimeout(300);
}

// Clicks a point on a Traffic Split variant's slider "line" to set its
// percentage. A click may land a point or two off the exact target, so it's
// nudged to the exact value with arrow keys (the click also focuses the
// nearest thumb) — the app auto-redistributes the remainder to the next
// unlocked variant on every change, whether triggered by click or keyboard.
async function setTrafficSplitByLineClick(
  page: Page,
  sliderIndex: number,
  targetPercentage: number,
) {
  const sliderRoot = page.locator(".MuiSlider-root").nth(sliderIndex);
  const box = await sliderRoot.boundingBox();
  if (!box) {
    throw new Error(`Traffic split slider ${sliderIndex} not found`);
  }
  await page.mouse.click(
    box.x + box.width * (targetPercentage / 100),
    box.y + box.height / 2,
  );
  await page.waitForTimeout(200);

  const thumb = page.getByRole("slider").nth(sliderIndex);
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = Number(await thumb.getAttribute("aria-valuenow"));
    if (current === targetPercentage) break;
    await page.keyboard.press(
      current < targetPercentage ? "ArrowRight" : "ArrowLeft",
    );
    await page.waitForTimeout(100);
  }
}

// Types a percentage directly into a Traffic Split variant's own numeric
// input field (each variant row pairs one input with one slider, in the
// same order) — the app auto-redistributes the remainder to the next
// unlocked variant on every change, same as the slider-click flow.
async function setTrafficSplitByInput(
  page: Page,
  variantIndex: number,
  targetPercentage: number,
) {
  const variantRow = page.locator(".sc-hRsOLb").nth(variantIndex);
  const percentageInput = variantRow.locator('input[type="text"]');
  await percentageInput.fill(String(targetPercentage));
  await percentageInput.press("Tab");
  await page.waitForTimeout(200);
}

test.describe("New Rule UI - Experiment", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("40 [EXPERIMENTS] Validate that the user can set up an experiment with 3 variants (30/70/0) by clicking on the Traffic Split line. Validate that the user can re-open the Rule and Traffic Split is saved", async ({
    page,
  }) => {
    test.setTimeout(120000);

    const { collection, area } = getTestTarget();
    const ruleName = `cc-experiment-rule-${Date.now()}`;

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    const nameInput = page.locator("#rule-name");
    await nameInput.waitFor({ state: "visible" });
    await nameInput.fill(ruleName);

    // A/B test lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^a\/b test$/i }).click();

    // Variant 1 is created via "Set up experiment" — this starts the
    // experiment and seeds the traffic split at 100%.
    await page.getByRole("button", { name: /^set up experiment$/i }).click();
    await createVariant(page, "Variant A");

    // Variants 2 and 3 are added via "Add Variant", each starting at 0%.
    await page.getByRole("button", { name: /^add variant$/i }).click();
    await createVariant(page, "Variant B");
    await page.getByRole("button", { name: /^add variant$/i }).click();
    await createVariant(page, "Variant C");

    await expect(page.getByText(/^traffic split$/i)).toBeVisible();
    const trafficSliders = page.getByRole("slider");
    await expect(trafficSliders).toHaveCount(3);

    // Click variant 1's Traffic Split line at the 30% mark — the remainder
    // auto-redistributes to the next unlocked variant, so one click yields
    // the full 30/70/0 split across all three variants.
    await setTrafficSplitByLineClick(page, 0, 30);

    await expect(trafficSliders.nth(0)).toHaveAttribute("aria-valuenow", "30");
    await expect(trafficSliders.nth(1)).toHaveAttribute("aria-valuenow", "70");
    await expect(trafficSliders.nth(2)).toHaveAttribute("aria-valuenow", "0");

    // Publishing an experiment rule shows an extra confirmation ("By
    // creating the rule, you are starting the experiment") after the
    // regular save confirmation.
    await page.getByRole("button", { name: /^publish$/i }).click();
    await page
      .getByRole("button", { name: /^save$/i })
      .last()
      .click();
    const startExperimentOk = page.getByRole("button", { name: /^ok$/i });
    if (await startExperimentOk.isVisible().catch(() => false)) {
      await startExperimentOk.click();
    }
    await page.waitForURL(/\/merchandising\/rules/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});

    // Verify the rule appears in the table and shows as "in experiment".
    const searchInput = page
      .locator('input[placeholder="Search"]:visible')
      .first();
    await searchInput.waitFor({ state: "visible" });
    await searchInput.fill(ruleName);
    await page.waitForLoadState("networkidle").catch(() => {});

    const ruleRow = page
      .getByRole("row", { name: new RegExp(ruleName, "i") })
      .first();
    await expect(ruleRow).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByRole("row", {
        name: new RegExp(`${ruleName}.*in experiment`, "i"),
      }),
    ).toBeVisible({ timeout: 10000 });

    // Re-open the rule and validate the Traffic Split was saved as 30/70/0.
    await ruleRow.click();
    await page.getByRole("button", { name: /^edit rule$/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(
      page.getByRole("heading", { name: /edit rule/i }),
    ).toBeVisible();

    await page.getByRole("button", { name: /^a\/b test$/i }).click();
    const savedTrafficSliders = page.getByRole("slider");
    await expect(savedTrafficSliders).toHaveCount(3);
    await expect(savedTrafficSliders.nth(0)).toHaveAttribute(
      "aria-valuenow",
      "30",
    );
    await expect(savedTrafficSliders.nth(1)).toHaveAttribute(
      "aria-valuenow",
      "70",
    );
    await expect(savedTrafficSliders.nth(2)).toHaveAttribute(
      "aria-valuenow",
      "0",
    );

    // ── Cleanup: delete the test rule ────────────────────────────────────
    await page.goto(`/merchandising/rules/${collection}/${area}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    const cleanupSearchInput = page
      .locator('input[placeholder="Search"]:visible')
      .first();
    await cleanupSearchInput.waitFor({ state: "visible" });
    await cleanupSearchInput.fill(ruleName);
    await page.waitForLoadState("networkidle").catch(() => {});

    const cleanupRow = page
      .getByRole("row", { name: new RegExp(ruleName, "i") })
      .first();
    await cleanupRow.hover();
    await cleanupRow.locator("button:not([disabled])").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page
      .getByRole("button", { name: /^delete$/i })
      .last()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(
      page.getByRole("row", { name: new RegExp(ruleName, "i") }),
    ).toHaveCount(0);
  });

  test("41 [EXPERIMENTS] Validate that the user can set up an experiment with 3 variants (30/70/0) by entering values in the Traffic Split input fields manually. Validate that the user can re-open the Rule and Traffic Split is saved", async ({
    page,
  }) => {
    test.setTimeout(120000);

    const { collection, area } = getTestTarget();
    const ruleName = `cc-experiment-rule-${Date.now()}`;

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    const nameInput = page.locator("#rule-name");
    await nameInput.waitFor({ state: "visible" });
    await nameInput.fill(ruleName);

    // A/B test lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^a\/b test$/i }).click();

    // Variant 1 is created via "Set up experiment" — this starts the
    // experiment and seeds the traffic split at 100%.
    await page.getByRole("button", { name: /^set up experiment$/i }).click();
    await createVariant(page, "Variant A");

    // Variants 2 and 3 are added via "Add Variant", each starting at 0%.
    await page.getByRole("button", { name: /^add variant$/i }).click();
    await createVariant(page, "Variant B");
    await page.getByRole("button", { name: /^add variant$/i }).click();
    await createVariant(page, "Variant C");

    await expect(page.getByText(/^traffic split$/i)).toBeVisible();
    const trafficSliders = page.getByRole("slider");
    await expect(trafficSliders).toHaveCount(3);

    // Type each variant's percentage directly into its own input field.
    await setTrafficSplitByInput(page, 0, 30);
    await setTrafficSplitByInput(page, 1, 70);
    await setTrafficSplitByInput(page, 2, 0);

    await expect(trafficSliders.nth(0)).toHaveAttribute("aria-valuenow", "30");
    await expect(trafficSliders.nth(1)).toHaveAttribute("aria-valuenow", "70");
    await expect(trafficSliders.nth(2)).toHaveAttribute("aria-valuenow", "0");

    // Publishing an experiment rule shows an extra confirmation ("By
    // creating the rule, you are starting the experiment") after the
    // regular save confirmation.
    await page.getByRole("button", { name: /^publish$/i }).click();
    await page
      .getByRole("button", { name: /^save$/i })
      .last()
      .click();
    const startExperimentOk = page.getByRole("button", { name: /^ok$/i });
    if (await startExperimentOk.isVisible().catch(() => false)) {
      await startExperimentOk.click();
    }
    await page.waitForURL(/\/merchandising\/rules/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});

    // Verify the rule appears in the table and shows as "in experiment".
    const searchInput = page
      .locator('input[placeholder="Search"]:visible')
      .first();
    await searchInput.waitFor({ state: "visible" });
    await searchInput.fill(ruleName);
    await page.waitForLoadState("networkidle").catch(() => {});

    const ruleRow = page
      .getByRole("row", { name: new RegExp(ruleName, "i") })
      .first();
    await expect(ruleRow).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByRole("row", {
        name: new RegExp(`${ruleName}.*in experiment`, "i"),
      }),
    ).toBeVisible({ timeout: 10000 });

    // Re-open the rule and validate the Traffic Split was saved as 30/70/0.
    await ruleRow.click();
    await page.getByRole("button", { name: /^edit rule$/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(
      page.getByRole("heading", { name: /edit rule/i }),
    ).toBeVisible();

    await page.getByRole("button", { name: /^a\/b test$/i }).click();
    const savedTrafficSliders = page.getByRole("slider");
    await expect(savedTrafficSliders).toHaveCount(3);
    await expect(savedTrafficSliders.nth(0)).toHaveAttribute(
      "aria-valuenow",
      "30",
    );
    await expect(savedTrafficSliders.nth(1)).toHaveAttribute(
      "aria-valuenow",
      "70",
    );
    await expect(savedTrafficSliders.nth(2)).toHaveAttribute(
      "aria-valuenow",
      "0",
    );

    // ── Cleanup: delete the test rule ────────────────────────────────────
    await page.goto(`/merchandising/rules/${collection}/${area}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    const cleanupSearchInput = page
      .locator('input[placeholder="Search"]:visible')
      .first();
    await cleanupSearchInput.waitFor({ state: "visible" });
    await cleanupSearchInput.fill(ruleName);
    await page.waitForLoadState("networkidle").catch(() => {});

    const cleanupRow = page
      .getByRole("row", { name: new RegExp(ruleName, "i") })
      .first();
    await cleanupRow.hover();
    await cleanupRow.locator("button:not([disabled])").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page
      .getByRole("button", { name: /^delete$/i })
      .last()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(
      page.getByRole("row", { name: new RegExp(ruleName, "i") }),
    ).toHaveCount(0);
  });

  test("42 [EXPERIMENTS] Validate that the user can't edit an experiment (just Info&Triggers and Experiment tab is editable)", async ({
    page,
  }) => {
    test.setTimeout(120000);

    const { collection, area } = getTestTarget();
    const ruleName = `cc-experiment-rule-${Date.now()}`;

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    const nameInput = page.locator("#rule-name");
    await nameInput.waitFor({ state: "visible" });
    await nameInput.fill(ruleName);

    // A/B test lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^a\/b test$/i }).click();
    await page.getByRole("button", { name: /^set up experiment$/i }).click();
    await createVariant(page, "Variant A");
    // Publishing requires at least 2 variants.
    await page.getByRole("button", { name: /^add variant$/i }).click();
    await createVariant(page, "Variant B");

    await page.getByRole("button", { name: /^publish$/i }).click();
    await page
      .getByRole("button", { name: /^save$/i })
      .last()
      .click();
    const startExperimentOk = page.getByRole("button", { name: /^ok$/i });
    if (await startExperimentOk.isVisible().catch(() => false)) {
      await startExperimentOk.click();
    }
    await page.waitForURL(/\/merchandising\/rules/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});

    const searchInput = page
      .locator('input[placeholder="Search"]:visible')
      .first();
    await searchInput.waitFor({ state: "visible" });
    await searchInput.fill(ruleName);
    await page.waitForLoadState("networkidle").catch(() => {});

    const ruleRow = page
      .getByRole("row", { name: new RegExp(ruleName, "i") })
      .first();
    await expect(ruleRow).toBeVisible({ timeout: 10000 });

    // Re-open the started experiment for edit — this is where the
    // Info/Trigger/Experiment vs. Recall/Ranking/Facets/Content editability
    // split is enforced.
    await ruleRow.click();
    await page.getByRole("button", { name: /^edit rule$/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(
      page.getByRole("heading", { name: /edit rule/i }),
    ).toBeVisible();
    await expect(page.getByText(/experiment is enabled/i)).toBeVisible();

    // Recall — not editable.
    await page.getByRole("button", { name: /^recall$/i }).click();
    await expect(
      page.getByRole("combobox", { name: /^product id$/i }).first(),
    ).toBeDisabled();

    // Ranking — not editable.
    await page.getByRole("button", { name: /^ranking$/i }).click();
    const pinProductsPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /pin products/i });
    await expect(pinProductsPanel.getByRole("combobox").first()).toBeDisabled();
    await expect(
      pinProductsPanel.getByRole("button", { name: /add new position/i }),
    ).toBeDisabled();

    // Facets — not editable.
    await page.getByRole("button", { name: /^facets$/i }).click();
    await expect(
      page.locator('input[type="checkbox"], [role="switch"]').first(),
    ).toBeDisabled();

    // Content — not editable.
    await page.getByRole("button", { name: /^content$/i }).click();
    await expect(
      page.getByRole("combobox", { name: /search template name/i }),
    ).toBeDisabled();

    // Trigger — editable.
    await page.getByRole("button", { name: /^trigger$/i }).click();
    await expect(
      page.getByRole("button", { name: /add trigger/i }).first(),
    ).toBeEnabled();

    // Info — editable (tab loads and renders its own content normally).
    await page.getByRole("button", { name: /^info$/i }).click();
    await expect(page.getByText(/^rule information$/i)).toBeVisible();

    // A/B test (Experiment) — editable.
    await page.getByRole("button", { name: /^a\/b test$/i }).click();
    await expect(
      page.getByRole("button", { name: /^add variant$/i }),
    ).toBeEnabled();

    // ── Cleanup: delete the test rule ────────────────────────────────────
    await page.goto(`/merchandising/rules/${collection}/${area}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    const cleanupSearchInput = page
      .locator('input[placeholder="Search"]:visible')
      .first();
    await cleanupSearchInput.waitFor({ state: "visible" });
    await cleanupSearchInput.fill(ruleName);
    await page.waitForLoadState("networkidle").catch(() => {});

    const cleanupRow = page
      .getByRole("row", { name: new RegExp(ruleName, "i") })
      .first();
    await cleanupRow.hover();
    await cleanupRow.locator("button:not([disabled])").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page
      .getByRole("button", { name: /^delete$/i })
      .last()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(
      page.getByRole("row", { name: new RegExp(ruleName, "i") }),
    ).toHaveCount(0);
  });
});
