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

test.describe("New Rule UI - Ranking", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("23 [RANKING] Validate that the user can collapse+expand Pin Products section", async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Ranking lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^ranking$/i }).click();

    const pinProductsPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /pin products/i });
    const toggleButton = pinProductsPanel.getByRole("button", {
      name: /collapse section|expand section/i,
    });
    const panelContent = pinProductsPanel.locator(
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

  test("24 [RANKING] Validate that the user can collapse+expand Bias Products section", async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Ranking lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^ranking$/i }).click();

    const biasProductsPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /bias products/i });
    const toggleButton = biasProductsPanel.getByRole("button", {
      name: /collapse section|expand section/i,
    });
    const panelContent = biasProductsPanel.locator(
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

  test("25 [RANKING] Validate that the user can collapse+expand Boost Products section", async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Ranking lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^ranking$/i }).click();

    const boostProductsPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /boost products/i });
    const toggleButton = boostProductsPanel.getByRole("button", {
      name: /collapse section|expand section/i,
    });
    const panelContent = boostProductsPanel.locator(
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

  test("26 [RANKING] Validate that the user can collapse+expand Bury Products section", async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Ranking lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^ranking$/i }).click();

    const buryProductsPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /bury products/i });
    const toggleButton = buryProductsPanel.getByRole("button", {
      name: /collapse section|expand section/i,
    });
    const panelContent = buryProductsPanel.locator(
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

  test("27 [RANKING] Validate that the user can Delete values from Pin Products section via clicking on CLEAR btn, Trash btn and Remove btn", async ({
    page,
  }) => {
    test.setTimeout(90000);

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Ranking lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^ranking$/i }).click();

    const pinProductsPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /pin products/i });
    const clearAllButton = pinProductsPanel.getByRole("button", {
      name: /^clear all$/i,
    });

    async function addProduct(searchTerm: string) {
      // The Product combobox loses its "Product" accessible name once it
      // holds a chip, so re-locate it positionally (last combobox) each time.
      await pinProductsPanel.getByRole("combobox").last().focus();
      await page.keyboard.type(searchTerm);
      const option = page.getByRole("option").first();
      await option.waitFor({ state: "visible", timeout: 15000 });
      await option.click();
      await page.waitForTimeout(500);
    }

    await expect(clearAllButton).toBeDisabled();

    // Product chip's accessible name is the raw catalog product ID (format
    // varies by catalog), so match the chip via its "chip-value" marker
    // rather than assuming an ID prefix.
    const productChips = pinProductsPanel
      .getByRole("button")
      .filter({ has: page.locator('[data-selector="chip-value"]') });

    // Validate that the user can delete chip by clicking on "x".
    await addProduct("shirt");
    await expect(productChips).toHaveCount(1);
    await expect(clearAllButton).toBeEnabled();

    await productChips.first().hover();
    await productChips.first().locator(".MuiChip-deleteIcon").click();
    await expect(productChips).toHaveCount(0);

    // Validate the row-level Trash btn — it removes the entire pinned position
    // (value included), identified by its unique class since the icon has no
    // accessible name. Give the trashed row a product so this actually
    // exercises deleting a value, not just an empty position.
    await addProduct("shirt");
    await pinProductsPanel
      .getByRole("button", { name: /add new position/i })
      .click();
    await addProduct("shoe");

    const positionRows = pinProductsPanel.getByRole("textbox", {
      name: /^#$/i,
    });
    await expect(positionRows).toHaveCount(2);
    await expect(productChips).toHaveCount(2);

    await pinProductsPanel.locator('button[class*="sc-iuJynP"]').last().click();
    await expect(positionRows).toHaveCount(1);
    await expect(productChips).toHaveCount(1);

    // Validate that the user can Delete values via the panel's CLEAR btn.
    await clearAllButton.click();
    await expect(productChips).toHaveCount(0);
    await expect(clearAllButton).toBeDisabled();
  });

  test("28 [RANKING] Validate that the user can Delete values from Boost Products section via clicking on CLEAR btn and Trash btn", async ({
    page,
  }) => {
    test.setTimeout(90000);

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Ranking lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^ranking$/i }).click();

    const boostProductsPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /boost products/i });
    const clearAllButton = boostProductsPanel.getByRole("button", {
      name: /^clear all$/i,
    });

    async function addProduct(searchTerm: string) {
      await boostProductsPanel
        .getByRole("combobox", { name: /^product$/i })
        .first()
        .focus();
      await page.keyboard.type(searchTerm);
      const option = page.getByRole("option").first();
      await option.waitFor({ state: "visible", timeout: 10000 });
      await option.click();
    }

    await expect(clearAllButton).toBeDisabled();

    // Product chip's accessible name is the raw catalog product ID (format
    // varies by catalog), so match the chip via its "chip-value" marker
    // rather than assuming an ID prefix.
    const productChips = boostProductsPanel
      .getByRole("button")
      .filter({ has: page.locator('[data-selector="chip-value"]') });

    // Validate that the user can delete chip by clicking on "x".
    await addProduct("shirt");
    await expect(productChips).toHaveCount(1);
    await expect(clearAllButton).toBeEnabled();

    await productChips.first().hover();
    await productChips.first().locator(".MuiChip-deleteIcon").click();
    await expect(productChips).toHaveCount(0);

    // Validate the Trash btn — it deletes all products in that tier/line at
    // once by removing the whole tier. Adding a product to Tier 1 auto-seeds an
    // empty Tier 2, so the first unlabeled icon button is Tier 1's trash.
    await addProduct("shirt");
    const tierHeadings = boostProductsPanel.getByText(/^Tier \d+$/);
    await expect(tierHeadings).toHaveCount(2);

    await boostProductsPanel.locator("button").nth(2).click();
    await expect(tierHeadings).toHaveCount(1);
    await expect(productChips).toHaveCount(0);

    // Validate that the user can Delete values via the panel's CLEAR btn.
    await addProduct("shirt");
    await expect(productChips).toHaveCount(1);
    await clearAllButton.click();
    await expect(productChips).toHaveCount(0);
    await expect(clearAllButton).toBeDisabled();
  });

  test("29 [RANKING] Validate that the user can Delete values from Bury Products section via clicking on CLEAR btn and Trash btn", async ({
    page,
  }) => {
    test.setTimeout(90000);

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Ranking lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^ranking$/i }).click();

    const buryProductsPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /bury products/i });
    // Bury is a single flat product field with no per-row trash, so its
    // "Trash btn" and "CLEAR btn" are the same panel-level Clear All control.
    const clearAllButton = buryProductsPanel.getByRole("button", {
      name: /^clear all$/i,
    });

    await expect(clearAllButton).toBeDisabled();

    // Validate that the user can delete chip by clicking on "x".
    await buryProductsPanel
      .getByRole("combobox", { name: /^product$/i })
      .focus();
    await page.keyboard.type("shirt");
    const option = page.getByRole("option").first();
    await option.waitFor({ state: "visible", timeout: 10000 });
    await option.click();

    const productChips = buryProductsPanel
      .getByRole("button")
      .filter({ has: page.locator('[data-selector="chip-value"]') });
    await expect(productChips).toHaveCount(1);
    await expect(clearAllButton).toBeEnabled();

    await productChips.first().hover();
    await productChips.first().locator(".MuiChip-deleteIcon").click();
    await expect(productChips).toHaveCount(0);
    await expect(clearAllButton).toBeDisabled();

    // Validate that the user can Delete values via the CLEAR/Trash btn.
    await buryProductsPanel
      .getByRole("combobox", { name: /^product$/i })
      .focus();
    await page.keyboard.type("shirt");
    const option2 = page.getByRole("option").first();
    await option2.waitFor({ state: "visible", timeout: 10000 });
    await option2.click();
    await expect(productChips).toHaveCount(1);

    await clearAllButton.click();
    await expect(productChips).toHaveCount(0);
    await expect(clearAllButton).toBeDisabled();
  });

  test("30 [RANKING] Validate that the user can Delete value from Bias Products section via clicking on CLEAR btn and Trash btn", async ({
    page,
  }) => {
    test.setTimeout(90000);

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Ranking lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^ranking$/i }).click();

    const biasProductsPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /bias products/i });
    // Bias is a single-select dropdown, not a chip field, so its "Trash btn"
    // and "CLEAR btn" are the same panel-level Clear All control (a trash icon).
    const clearAllButton = biasProductsPanel.getByRole("button", {
      name: /^clear all$/i,
    });
    const biasingDropdown = biasProductsPanel.getByRole("combobox", {
      name: /^biasing profile/i,
    });

    await expect(clearAllButton).toBeDisabled();

    // Pick whichever non-default strategy the environment has seeded, rather
    // than assuming a specific strategy name exists.
    await biasingDropdown.click();
    const options = page.getByRole("option");
    await expect(options.first()).toHaveText(/no biasing strategy/i);
    const strategyName = (await options.nth(1).textContent())?.trim() ?? "";
    await options.nth(1).click();

    await expect(
      biasProductsPanel.getByRole("combobox", {
        name: new RegExp(
          `biasing profile.*${strategyName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
          "i",
        ),
      }),
    ).toBeVisible();
    await expect(clearAllButton).toBeEnabled();

    // Validate that the user can delete the selected value via the CLEAR/Trash btn.
    await clearAllButton.click();
    await expect(biasingDropdown).toBeVisible();
    await expect(clearAllButton).toBeDisabled();
  });

  test("31 [RANKING] Validate that the user is able to see the Pin out of stock tooltip text after hovering", async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Ranking lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^ranking$/i }).click();

    const pinProductsPanel = page
      .locator('[data-testid="panel-container"]')
      .filter({ hasText: /pin products/i });
    const tooltipText =
      "When off, products are automatically unpinned when they go Out Of Stock (OOS). When on, products will remain pinned even when they go OOS.";
    // The MUI Tooltip mirrors its title onto the icon's own accessible label,
    // so the same locator finds the trigger before hover and the popup after.
    const infoIcon = pinProductsPanel.getByLabel(tooltipText);

    await expect(page.getByRole("tooltip")).not.toBeVisible();

    await infoIcon.hover();

    await expect(
      page.getByRole("tooltip", { name: tooltipText }),
    ).toBeVisible();
  });
});
