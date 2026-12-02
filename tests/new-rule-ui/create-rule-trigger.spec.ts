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

// Every Trigger Type except "Search Matches", which renders with copyEnabled={false}
// (no duplicate button) and is therefore not applicable to this check.
const COPYABLE_TRIGGER_TYPES = [
  "Search Contains",
  "Search Starts With",
  "Search Ends With",
  "Search Regex",
  "Navigation Selected",
  "Navigation Range",
  "Navigation Value",
  "Custom Parameter",
];

// Delete has no such exclusion — every Trigger Type, including Search Matches, renders it.
const ALL_TRIGGER_TYPES = ["Search Matches", ...COPYABLE_TRIGGER_TYPES];

test.describe("New Rule UI - Trigger Copy", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("5 Validate that each and every Trigger Type (except Search Matches) can be copied", async ({
    page,
  }) => {
    test.setTimeout(120000);

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Trigger conditions live on the "Trigger" panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^trigger$/i }).click();

    const addTriggerButton = page
      .getByRole("button", { name: /^add trigger$/i })
      .first();

    // The Trigger panel seeds one condition group by default; only add one
    // via "Add condition" if none exists yet.
    if ((await addTriggerButton.count()) === 0) {
      await page.getByRole("button", { name: /add condition/i }).click();
    }

    for (const triggerTypeName of COPYABLE_TRIGGER_TYPES) {
      await addTriggerButton.click();
      await page
        .getByRole("menuitem", {
          name: new RegExp(`^${triggerTypeName}$`, "i"),
        })
        .click();

      // The trigger-type menu keeps its items mounted (hidden) after closing,
      // so scope the title count to visible elements to skip the stale menu item.
      const visibleTitle = page
        .getByText(triggerTypeName, { exact: true })
        .and(page.locator(":visible"));

      await expect(visibleTitle).toHaveCount(1);

      const duplicateButton = page
        .getByLabel(/^duplicate this trigger type$/i)
        .last();
      await duplicateButton.click();

      await expect(visibleTitle).toHaveCount(2);

      // Clean up both copies so the next iteration starts from a clean slate.
      const deleteButton = page.getByLabel(/^delete this trigger type$/i);
      await deleteButton.last().click();
      await deleteButton.last().click();
      await expect(visibleTitle).toHaveCount(0);
    }
  });

  test("6 Validate that each and every Trigger Set can be copied", async ({
    page,
  }) => {
    test.setTimeout(90000);

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Trigger conditions live on the "Trigger" panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^trigger$/i }).click();
    await page.waitForTimeout(500);

    const duplicateSetButton = page.getByLabel(/^duplicate this trigger set$/i);
    const addConditionButton = page.getByRole("button", {
      name: /add condition/i,
    });

    // Make sure there are at least 2 trigger sets so every existing set gets exercised.
    while ((await duplicateSetButton.count()) < 2) {
      await addConditionButton.click();
      await page.waitForTimeout(500);
    }

    const setCount = await duplicateSetButton.count();

    for (let i = 0; i < setCount; i++) {
      const beforeCount = await duplicateSetButton.count();
      await duplicateSetButton.nth(i).click();
      await expect(duplicateSetButton).toHaveCount(beforeCount + 1);

      // Remove the newly appended duplicate before testing the next set.
      await page
        .getByLabel(/^delete this trigger set$/i)
        .last()
        .click();
      await expect(duplicateSetButton).toHaveCount(beforeCount);
    }
  });

  test("7 Validate that each and every Trigger Set can be removed", async ({
    page,
  }) => {
    test.setTimeout(90000);

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Trigger conditions live on the "Trigger" panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^trigger$/i }).click();
    await page.waitForTimeout(500);

    const deleteSetButton = page.getByLabel(/^delete this trigger set$/i);
    const addConditionButton = page.getByRole("button", {
      name: /add condition/i,
    });

    // Make sure there are at least 2 trigger sets so every existing set gets exercised.
    while ((await deleteSetButton.count()) < 2) {
      await addConditionButton.click();
      await page.waitForTimeout(500);
    }

    const setCount = await deleteSetButton.count();

    for (let i = 0; i < setCount; i++) {
      const beforeCount = await deleteSetButton.count();
      await deleteSetButton.first().click();
      await expect(deleteSetButton).toHaveCount(beforeCount - 1);
    }

    await expect(deleteSetButton).toHaveCount(0);
  });

  test("8 Validate that each and every Trigger Type can be removed", async ({
    page,
  }) => {
    test.setTimeout(120000);

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Trigger conditions live on the "Trigger" panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^trigger$/i }).click();

    const addTriggerButton = page
      .getByRole("button", { name: /^add trigger$/i })
      .first();

    // The Trigger panel seeds one condition group by default; only add one
    // via "Add condition" if none exists yet.
    if ((await addTriggerButton.count()) === 0) {
      await page.getByRole("button", { name: /add condition/i }).click();
    }

    for (const triggerTypeName of ALL_TRIGGER_TYPES) {
      await addTriggerButton.click();
      await page
        .getByRole("menuitem", {
          name: new RegExp(`^${triggerTypeName}$`, "i"),
        })
        .click();

      // The trigger-type menu keeps its items mounted (hidden) after closing,
      // so scope the title count to visible elements to skip the stale menu item.
      const visibleTitle = page
        .getByText(triggerTypeName, { exact: true })
        .and(page.locator(":visible"));

      await expect(visibleTitle).toHaveCount(1);

      await page
        .getByLabel(/^delete this trigger type$/i)
        .last()
        .click();
      await expect(visibleTitle).toHaveCount(0);
    }
  });

  test("9 Validate that each and every Trigger Set has APPLY TO PREVIEW btn at the bottom right corner of the Set", async ({
    page,
  }) => {
    test.setTimeout(90000);

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Trigger conditions live on the "Trigger" panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^trigger$/i }).click();
    await page.waitForTimeout(500);

    const addConditionButton = page.getByRole("button", {
      name: /add condition/i,
    });
    const addTriggerButton = page.getByRole("button", {
      name: /^add trigger$/i,
    });
    const applyToPreviewButton = page.getByRole("button", {
      name: /^apply to preview$/i,
    });

    // Make sure there are at least 2 trigger sets so every existing set gets exercised.
    while ((await addTriggerButton.count()) < 2) {
      await addConditionButton.click();
      await page.waitForTimeout(500);
    }

    const setCount = await addTriggerButton.count();
    await expect(applyToPreviewButton).toHaveCount(setCount);

    for (let i = 0; i < setCount; i++) {
      const addTriggerBox = await addTriggerButton.nth(i).boundingBox();
      const applyBox = await applyToPreviewButton.nth(i).boundingBox();

      expect(addTriggerBox).not.toBeNull();
      expect(applyBox).not.toBeNull();

      // Same row as "Add Trigger" — the last row rendered inside the Set...
      expect(Math.abs(applyBox!.y - addTriggerBox!.y)).toBeLessThan(20);
      // ...but positioned to its right, i.e. the bottom-right corner of the Set.
      expect(applyBox!.x).toBeGreaterThan(
        addTriggerBox!.x + addTriggerBox!.width,
      );
    }
  });

  test('10 Validate that the user is able to see Not Editable chip "Applied" for Trigger set which is applied (applied means APPLY TO PREVIEW btn is selected)', async ({
    page,
  }) => {
    test.setTimeout(90000);

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Trigger conditions live on the "Trigger" panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^trigger$/i }).click();

    const addTriggerButton = page
      .getByRole("button", { name: /^add trigger$/i })
      .first();

    // The Trigger panel seeds one condition group by default; only add one
    // via "Add condition" if none exists yet.
    if ((await addTriggerButton.count()) === 0) {
      await page.getByRole("button", { name: /add condition/i }).click();
    }

    const appliedChip = page.getByText("Applied", { exact: true });
    await expect(appliedChip).toHaveCount(0);

    // A trigger set can't be applied to preview until it has at least one trigger.
    await addTriggerButton.click();
    await page.getByRole("menuitem", { name: /^search contains$/i }).click();

    const applyToPreviewButton = page
      .getByRole("button", { name: /^apply to preview$/i })
      .first();
    await expect(applyToPreviewButton).toBeEnabled();
    await applyToPreviewButton.click();

    await expect(appliedChip).toBeVisible();
    await expect(appliedChip).toHaveCount(1);

    // The chip is a plain, non-interactive tag — not an editable input/button.
    const tagName = await appliedChip.evaluate((el) => el.tagName);
    expect(tagName).toBe("SPAN");
  });

  test('11 Validate that the user is able to re-select Trigger Set and Make it Applied via clicking on "APPLY TO PREVIEW" btn', async ({
    page,
  }) => {
    test.setTimeout(90000);

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Trigger conditions live on the "Trigger" panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^trigger$/i }).click();
    await page.waitForTimeout(500);

    const addConditionButton = page.getByRole("button", {
      name: /add condition/i,
    });
    const addTriggerButton = page.getByRole("button", {
      name: /^add trigger$/i,
    });
    const applyToPreviewButton = page.getByRole("button", {
      name: /^apply to preview$/i,
    });

    // Make sure there are at least 2 trigger sets to re-select between.
    while ((await addTriggerButton.count()) < 2) {
      await addConditionButton.click();
      await page.waitForTimeout(500);
    }

    // Give both sets a previewable trigger so both "Apply to Preview" buttons are enabled.
    for (let i = 0; i < 2; i++) {
      await addTriggerButton.nth(i).click();
      // The trigger-type menu keeps its items mounted (hidden) after closing,
      // so scope to visible elements to skip the previous set's stale menu.
      await page
        .getByRole("menuitem", { name: /^search contains$/i })
        .and(page.locator(":visible"))
        .click();
    }

    const appliedChip = page.getByText("Applied", { exact: true });
    const firstCheckbox = applyToPreviewButton.nth(0).getByRole("checkbox");
    const secondCheckbox = applyToPreviewButton.nth(1).getByRole("checkbox");

    await applyToPreviewButton.nth(0).click();
    await expect(appliedChip).toHaveCount(1);
    await expect(firstCheckbox).toBeChecked();
    await expect(secondCheckbox).not.toBeChecked();

    // Re-selecting a different trigger set should make it the applied one instead.
    await applyToPreviewButton.nth(1).click();
    await expect(appliedChip).toHaveCount(1);
    await expect(secondCheckbox).toBeChecked();
    await expect(firstCheckbox).not.toBeChecked();
  });
});
