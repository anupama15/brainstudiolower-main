import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Random lowercase-alpha string. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

/** Navigates to the Rules page for the active collection/area. */
async function goToRules(page: Page) {
  const { collection, area } = getTestTarget();
  await page.goto(`/merchandising/rules/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Navigates to the Tag Management page. */
async function goToTagManagement(page: Page) {
  await page.goto("/merchandising/tags");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Data rows of a list page (Tags/Facets/Biasing/Redirects are grids; legacy pages use tables). */
function listRows(page: Page): Locator {
  return page.locator('[role="rowgroup"] [role="row"], table tbody tr');
}

/** Searches Tag Management for `name` and returns the matching row locator. */
async function findTagRow(page: Page, name: string): Promise<Locator> {
  await goToTagManagement(page);
  await page
    .getByRole("textbox", { name: /search/i })
    .first()
    .fill(name);
  await page.waitForTimeout(1000);
  return listRows(page).filter({ hasText: name });
}

/** Deletes the row named `name` on the list page at `url` (via "..." -> Delete), if present. */
async function deleteByName(page: Page, url: string, name: string) {
  await page.goto(url);
  await page.waitForLoadState("networkidle").catch(() => {});
  const search = page.locator('input[placeholder="Search"]:visible').first();
  await search.waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
  await search.fill(name).catch(() => {});
  await page.waitForTimeout(1000);
  const row = listRows(page).filter({ hasText: name }).first();
  if (!(await row.isVisible({ timeout: 10000 }).catch(() => false))) return;
  await row.locator("button:not([disabled])").last().click({ timeout: 10000 });
  await page
    .getByRole("menuitem", { name: /^delete/i })
    .click({ timeout: 10000 });
  // Some pages (e.g. Biasing Strategy) delete straight from the menu with no confirm dialog.
  const confirmBtn = page.getByRole("button", { name: /^delete$/i }).last();
  if (await confirmBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await confirmBtn.click({ timeout: 10000 });
  }
  await expect(row).toBeHidden({ timeout: 15000 });
  console.log(`🧹 Deleted "${name}" from ${url}`);
}

/**
 * Opens the Rule Create form on its Info section. Returns true for the New Rule
 * UI (sidebar panels, lower) and false for the legacy tabbed form (upper).
 */
async function openRuleCreateInfoTab(page: Page): Promise<boolean> {
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/create|_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});

  const tabs = page.getByRole("tab");
  const infoPanelBtn = page.getByRole("button", { name: /^info$/i });
  await expect(tabs.first().or(infoPanelBtn)).toBeVisible({ timeout: 20000 });
  if (await infoPanelBtn.isVisible()) return true;

  // Click the "Info & Trigger Sets" tab if not already active
  const infoTab = tabs
    .filter({ hasText: /info.*trigger|trigger.*info/i })
    .first();
  if ((await infoTab.count()) > 0) {
    await infoTab.click();
    await page.waitForTimeout(500);
  }
  return false;
}

/** The rule name input for either rule form. */
function ruleNameInput(page: Page, isNewRuleUi: boolean): Locator {
  return isNewRuleUi
    ? page.locator("#rule-name")
    : page
        .locator('input[placeholder*="Name" i], input[name*="name" i]')
        .first();
}

/** Saves the rule: Publish -> Save (New Rule UI) or [Review] -> Save (legacy). */
async function saveRule(page: Page, isNewRuleUi: boolean) {
  if (isNewRuleUi) {
    await page.getByRole("button", { name: /^publish$/i }).click();
  } else {
    const reviewBtn = page.getByRole("button", { name: /^review$/i }).first();
    if (await reviewBtn.isVisible().catch(() => false)) {
      await reviewBtn.click();
      await page.waitForTimeout(1000);
    }
  }
  await page
    .getByRole("button", { name: /^save$/i })
    .last()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);
}

/** Leaves the rule form without saving (Exit / CANCEL, then discard if asked). */
async function discardRule(page: Page) {
  await page
    .getByRole("button", { name: /^(cancel|exit)$/i })
    .first()
    .click();
  await page.waitForTimeout(1000);
  const dialog = page.getByRole("dialog").first();
  if (await dialog.isVisible({ timeout: 3000 }).catch(() => false)) {
    await dialog
      .getByRole("button", { name: /discard|leave|exit|yes/i })
      .first()
      .click();
    await page.waitForTimeout(1500);
  }
}

/** Opens the Ranking section of the rule form. */
async function openRankingSection(page: Page, isNewRuleUi: boolean) {
  if (isNewRuleUi) {
    await page.getByRole("button", { name: /^ranking$/i }).click();
  } else {
    await page.getByRole("tab").nth(2).click();
  }
  await page.waitForTimeout(1000);
}

/** Opens Ranking -> Bias Products -> new biasing strategy dialog. */
async function openNewBiasingStrategyDialog(page: Page, isNewRuleUi: boolean) {
  // The New Rule UI shows Bias products already expanded with "Create New Biasing Strategy".
  if (!isNewRuleUi) {
    const biasSectionBtn = page
      .getByRole("button", { name: /bias products/i })
      .first();
    await expect(biasSectionBtn).toBeVisible({ timeout: 10000 });
    await biasSectionBtn.click();
    await page.waitForTimeout(800);
  }
  const addBiasingBtn = page
    .getByRole("button", { name: /(add|create) new biasing strategy/i })
    .first();
  await expect(addBiasingBtn).toBeVisible({ timeout: 10000 });
  await addBiasingBtn.click();
  await page.waitForTimeout(800);
}

/** Turns on the legacy "Add tags" switch if present (New Rule UI shows the field directly). */
async function enableAddTagsIfNeeded(page: Page) {
  const addTagsSwitch = page.getByRole("switch", { name: /add tags/i }).first();
  if (!(await addTagsSwitch.isVisible({ timeout: 3000 }).catch(() => false)))
    return;
  if (!(await addTagsSwitch.isChecked().catch(() => false))) {
    await addTagsSwitch.click({ force: true });
    await page.waitForTimeout(600);
  }
}

test.describe("Tag Management — Create via Rules", () => {
  test.setTimeout(120000);

  /** Things to delete after each test, in order (rules/biasing before the tag they use). */
  let cleanup: { url: string; name: string }[] = [];
  const rulesUrl = () => {
    const { collection, area } = getTestTarget();
    return `/merchandising/rules/${collection}/${area}`;
  };
  const biasingUrl = () => {
    const { collection, area } = getTestTarget();
    return `/merchandising/biasingProfiles/${collection}/${area}`;
  };

  test.afterEach(async ({ page }) => {
    test.setTimeout(test.info().timeout + 120000);
    for (const { url, name } of cleanup) {
      await deleteByName(page, url, name).catch((e) =>
        console.log(`⚠️ Cleanup of "${name}" failed: ${e}`),
      );
    }
    cleanup = [];
  });

  test("66.Validate that the user is able to create new Tags on Merchandising -> Rules -> Create/Edit -> Info & Trigger Sets tab -> RULE INFO section -> Add tags via clicking on CREATE TAG+ button -> click on SAVE btn", async ({
    page,
  }) => {
    const newTagName = `cctag${randAlpha(8)}`;

    // Step 1: Navigate to Rules page
    await goToRules(page);
    await expect(
      page.getByRole("link", { name: /create/i }).first(),
    ).toBeVisible({
      timeout: 10000,
    });

    // Step 2: Open Rule Create form and go to Info & Trigger Sets tab
    const isNewRuleUi = await openRuleCreateInfoTab(page);

    // Step 3: Fill the Rule Name so the form is valid enough to save
    const ruleName = `ccrule${randAlpha(6)}`;
    cleanup = [
      { url: rulesUrl(), name: ruleName },
      { url: "/merchandising/tags", name: newTagName },
    ];
    await ruleNameInput(page, isNewRuleUi).fill(ruleName);
    await ruleNameInput(page, isNewRuleUi).press("Tab");
    await page.waitForTimeout(300);

    // Step 4: Enable the "Add tags" switch so the tag section becomes visible
    await enableAddTagsIfNeeded(page);

    // Step 5: Type the new tag name into the "Add tags" combobox
    // and select the "CREATE TAG+" option that appears in the dropdown
    const tagCombobox = page
      .getByRole("combobox", { name: /add tags/i })
      .first();
    await expect(tagCombobox).toBeVisible({ timeout: 10000 });
    await tagCombobox.fill(newTagName);
    await page.waitForTimeout(500);

    // Click the "CREATE TAG+" option in the dropdown, or press Enter
    const createTagOption = page
      .getByRole("option", { name: /create tag\+?/i })
      .first();
    if (await createTagOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await createTagOption.click();
    } else {
      await tagCombobox.press("Enter");
    }
    await page.waitForTimeout(800);

    // Step 6: Save the rule
    await saveRule(page, isNewRuleUi);

    // Step 7: Verify "Create tag … completed!" toast on the Rules page
    await expect(page.getByText(/create tag.*completed/i).first()).toBeVisible({
      timeout: 10000,
    });

    // Step 8: Navigate to Tag Management and verify the new tag appears in the table
    await expect((await findTagRow(page, newTagName)).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("68.Validate that the user is NOT able to create new Tags when clicking CANCEL on Merchandising -> Rules -> Create/Edit -> Info & Trigger Sets tab -> RULE INFO section -> Add tags via clicking on CREATE TAG+ button -> click on CANCEL btn", async ({
    page,
  }) => {
    const newTagName = `cctag${randAlpha(8)}`;

    // Step 1: Navigate to Rules page
    await goToRules(page);
    await expect(
      page.getByRole("link", { name: /create/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // Step 2: Open Rule Create form (Info & Triggers tab)
    const isNewRuleUi = await openRuleCreateInfoTab(page);
    // In case the CANCEL path unexpectedly persists the tag.
    cleanup = [{ url: "/merchandising/tags", name: newTagName }];

    // Step 3: Fill rule name
    await ruleNameInput(page, isNewRuleUi).fill(`ccrule${randAlpha(6)}`);
    await page.waitForTimeout(300);

    // Step 4: Enable the "Add tags" switch
    await enableAddTagsIfNeeded(page);

    // Step 5: Type the new tag name into the "Add tags" combobox
    const tagCombobox = page
      .getByRole("combobox", { name: /add tags/i })
      .first();
    await expect(tagCombobox).toBeVisible({ timeout: 10000 });
    await tagCombobox.fill(newTagName);
    await page.waitForTimeout(500);

    // Select "CREATE TAG+" option or press Enter to stage the tag
    const createTagOption = page
      .getByRole("option", { name: /create tag\+?/i })
      .first();
    if (await createTagOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await createTagOption.click();
    } else {
      await tagCombobox.press("Enter");
    }
    await page.waitForTimeout(800);

    // Step 6: Click CANCEL instead of SAVE — discard the whole rule creation
    await discardRule(page);

    // Step 7: Verify "Create tag … completed!" toast does NOT appear
    await expect(page.getByText(/create tag.*completed/i).first()).toBeHidden({
      timeout: 5000,
    });

    // Step 8: Navigate to Tag Management and verify the tag was NOT created
    await expect(await findTagRow(page, newTagName)).toHaveCount(0);
  });

  test("69.Validate that the user is able to create new Tags on Merchandising -> Rules -> Create/Edit -> Ranking tab -> Bias Products section -> Add new Biasing strategy -> Add tags via clicking on CREATE TAG+ button -> click on SAVE btn", async ({
    page,
  }) => {
    test.setTimeout(150000);
    const newTagName = `cctag${randAlpha(8)}`;
    const ruleName = `ccrule${randAlpha(6)}`;
    const biasName = `ccbias${randAlpha(6)}`;
    cleanup = [
      { url: rulesUrl(), name: ruleName },
      { url: biasingUrl(), name: biasName },
      { url: "/merchandising/tags", name: newTagName },
    ];

    // Step 1: Navigate to Rules page
    await goToRules(page);
    await expect(
      page.getByRole("link", { name: /create/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // Step 2: Open Rule Create form
    const isNewRuleUi = await openRuleCreateInfoTab(page);

    // Step 3: Fill the Rule Name on the Info & Triggers tab
    await ruleNameInput(page, isNewRuleUi).fill(ruleName);
    await ruleNameInput(page, isNewRuleUi).press("Tab");
    await page.waitForTimeout(300);

    // Step 4: Navigate to the Ranking section
    await openRankingSection(page, isNewRuleUi);

    // Step 5: Expand the "Bias Products" section and click "Add new Biasing strategy"
    await openNewBiasingStrategyDialog(page, isNewRuleUi);

    // Step 6: The "New Biasing Strategy" dialog opens
    const dialog = page.getByRole("dialog", { name: /new biasing strategy/i });
    await expect(dialog).toBeVisible({ timeout: 10000 });

    // Fill the required Name field
    await dialog
      .getByRole("textbox", { name: /name \(required\)/i })
      .fill(biasName);
    await page.waitForTimeout(300);

    // Step 7: Type the new tag name into the "Add tags" combobox inside the dialog
    const tagCombobox = dialog
      .getByRole("combobox", { name: /add tags/i })
      .first();
    await expect(tagCombobox).toBeVisible({ timeout: 10000 });
    await tagCombobox.fill(newTagName);
    await page.waitForTimeout(500);

    // Click the "CREATE TAG+" option in the dropdown, or press Enter
    const createTagOption = page
      .getByRole("option", { name: /create tag\+?/i })
      .first();
    if (await createTagOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await createTagOption.click();
    } else {
      await tagCombobox.press("Enter");
    }
    await page.waitForTimeout(800);

    // Fill the required Attribute field with a system attribute — custom
    // `attributes.*` ones may be "not indexable" and block the Create button.
    const attributeCombobox = dialog.getByRole("combobox").last();
    await attributeCombobox.click();
    await attributeCombobox.fill("brands");
    await page.waitForTimeout(500);
    const brandsOption = page
      .getByRole("option", { name: /^brands$/i })
      .first();
    if (await brandsOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await brandsOption.click();
    } else {
      await page.getByRole("option").first().click();
    }
    await page.waitForTimeout(500);

    // Step 8: Click "Create" inside the dialog to save the biasing strategy
    await dialog.getByRole("button", { name: /^create$/i }).click();
    // Wait for the dialog to close before proceeding
    await expect(dialog).toBeHidden({ timeout: 10000 });
    await page.waitForTimeout(500);

    // Step 9: Save the rule
    await saveRule(page, isNewRuleUi);

    // The "Create tag" toast fires when the biasing dialog's Create button is clicked
    // (it may have already appeared and dismissed by this point).
    // Primary verification is done in Step 11 via Tag Management.

    // Step 11: Navigate to Tag Management and verify the new tag appears in the table
    await expect((await findTagRow(page, newTagName)).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("71.Validate that the user is NOT able to create new Tags on Merchandising -> Rules -> Create/Edit -> Ranking tab -> Bias Products section -> Add new Biasing strategy -> Add tags via clicking on CREATE TAG+ button / clicking out of the field -> click on CANCEL btn", async ({
    page,
  }) => {
    test.setTimeout(150000);
    const newTagName = `cctag${randAlpha(8)}`;
    const ruleName = `ccrule${randAlpha(6)}`;
    cleanup = [{ url: "/merchandising/tags", name: newTagName }];

    // Step 1: Navigate to Rules page
    await goToRules(page);
    await expect(
      page.getByRole("link", { name: /create/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // Step 2: Open Rule Create form
    const isNewRuleUi = await openRuleCreateInfoTab(page);

    // Step 3: Fill the Rule Name on the Info & Triggers tab
    await ruleNameInput(page, isNewRuleUi).fill(ruleName);
    await page.waitForTimeout(300);

    // Step 4: Navigate to the Ranking section
    await openRankingSection(page, isNewRuleUi);

    // Step 5: Expand the "Bias Products" section and click "Add new Biasing strategy"
    await openNewBiasingStrategyDialog(page, isNewRuleUi);

    // Step 6: The "New Biasing Strategy" dialog opens
    const dialog = page.getByRole("dialog", { name: /new biasing strategy/i });
    await expect(dialog).toBeVisible({ timeout: 10000 });

    // Fill the required Name field
    await dialog
      .getByRole("textbox", { name: /name \(required\)/i })
      .fill(`ccbias${randAlpha(6)}`);
    await page.waitForTimeout(300);

    // Step 7: Type the new tag name into the "Add tags" combobox inside the dialog
    const tagCombobox = dialog
      .getByRole("combobox", { name: /add tags/i })
      .first();
    await expect(tagCombobox).toBeVisible({ timeout: 10000 });
    await tagCombobox.fill(newTagName);
    await page.waitForTimeout(500);

    // Click the "CREATE TAG+" option in the dropdown, or click out of the field
    const createTagOption = page
      .getByRole("option", { name: /create tag\+?/i })
      .first();
    if (await createTagOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await createTagOption.click();
    } else {
      // Click outside the combobox to dismiss the dropdown without selecting
      await page.mouse.click(0, 0);
    }
    await page.waitForTimeout(800);

    // Step 8: Click CANCEL inside the biasing strategy dialog instead of Create
    const cancelDialogBtn = dialog
      .getByRole("button", { name: /^cancel$/i })
      .first();
    await expect(cancelDialogBtn).toBeVisible({ timeout: 5000 });
    await cancelDialogBtn.click();
    await page.waitForTimeout(1000);

    // Step 9: Leave the rule form without saving
    await discardRule(page);

    // Step 10: Verify "Create tag … completed!" toast does NOT appear on the Rules page
    await expect(page.getByText(/create tag.*completed/i).first()).toBeHidden({
      timeout: 5000,
    });

    // Step 11: Navigate to Tag Management and verify the tag was NOT created
    await expect(await findTagRow(page, newTagName)).toHaveCount(0);
  });

  test("72.Validate that the user is able to create new Tags on Merchandising -> Facets -> Create/Edit -> Tags section -> Add tags via clicking on CREATE TAG+ button -> click on SAVE btn", async ({
    page,
  }) => {
    test.setTimeout(150000);
    const newTagName = `cctag${randAlpha(8)}`;
    const { collection, area } = getTestTarget();
    cleanup = [{ url: "/merchandising/tags", name: newTagName }];

    // Step 1: Navigate to the Facets page
    await page.goto(`/merchandising/navigations/${collection}/${area}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Step 2: Open the first existing facet via "..." -> Edit
    const firstRow = listRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    await firstRow.hover();
    await firstRow.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: /edit/i }).click();
    await expect(page).toHaveURL(/[?&]id=\d+/, { timeout: 20000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // Step 3: Locate the Tags section and type the new tag name
    const tagCombobox = page
      .getByRole("combobox", { name: /add tags/i })
      .first();
    await expect(tagCombobox).toBeVisible({ timeout: 10000 });
    await tagCombobox.fill(newTagName);
    await page.waitForTimeout(500);

    // Click the "CREATE TAG+" option in the dropdown, or press Enter
    const createTagOption = page
      .getByRole("option", { name: /create tag\+?/i })
      .first();
    if (await createTagOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await createTagOption.click();
    } else {
      await tagCombobox.press("Enter");
    }
    await page.waitForTimeout(800);

    // Step 4: Click SAVE
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(2000);

    // Step 5: Verify "Create tag … completed!" toast appears on the navigations page
    await expect(page.getByText(/create tag.*completed/i).first()).toBeVisible({
      timeout: 10000,
    });

    // Step 6: Navigate to Tag Management and verify the new tag appears in the table
    await expect((await findTagRow(page, newTagName)).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("74.Validate that the user is NOT able to create new Tags on Merchandising -> Facets -> Create/Edit -> Tags section -> Add tags via clicking on CREATE TAG+ button / clicking out of the field -> click on CANCEL btn", async ({
    page,
  }) => {
    test.setTimeout(150000);
    const newTagName = `cctag${randAlpha(8)}`;
    const { collection, area } = getTestTarget();
    cleanup = [{ url: "/merchandising/tags", name: newTagName }];

    // Step 1: Navigate to the Facets page
    await page.goto(`/merchandising/navigations/${collection}/${area}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Step 2: Open the first existing facet via "..." -> Edit
    const firstRow = listRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    await firstRow.hover();
    await firstRow.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: /edit/i }).click();
    await expect(page).toHaveURL(/[?&]id=\d+/, { timeout: 20000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // Step 3: Locate the Tags section combobox and type the new tag name
    const tagCombobox = page
      .getByRole("combobox", { name: /add tags/i })
      .first();
    await expect(tagCombobox).toBeVisible({ timeout: 10000 });
    await tagCombobox.fill(newTagName);
    await page.waitForTimeout(500);

    // Click the "CREATE TAG+" option in the dropdown, or click out of the field
    const createTagOption = page
      .getByRole("option", { name: /create tag\+?/i })
      .first();
    if (await createTagOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await createTagOption.click();
    } else {
      // Click outside the combobox to dismiss the dropdown without selecting
      await page.mouse.click(0, 0);
    }
    await page.waitForTimeout(800);

    // Step 4: Click CANCEL to discard the facet edit
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(1000);

    // If a confirmation modal appears, click DISCARD CHANGES
    const confirmDialog = page.getByRole("dialog").first();
    if (await confirmDialog.isVisible({ timeout: 3000 }).catch(() => false)) {
      await confirmDialog
        .getByRole("button", { name: /discard changes/i })
        .click();
      await page.waitForTimeout(1500);
    }

    // Step 5: Verify "Create tag … completed!" toast does NOT appear on the navigations page
    await expect(page.getByText(/create tag.*completed/i).first()).toBeHidden({
      timeout: 5000,
    });

    // Step 6: Navigate to Tag Management and verify the tag was NOT created
    await expect(await findTagRow(page, newTagName)).toHaveCount(0);
  });

  test("75.Validate that the user is able to create new Tags on Merchandising -> Biasing Strategy -> Create/Edit -> Tags section -> Add tags via clicking on CREATE TAG+ button -> click on SAVE btn", async ({
    page,
  }) => {
    test.setTimeout(150000);
    const newTagName = `cctag${randAlpha(8)}`;
    const { collection, area } = getTestTarget();
    cleanup = [{ url: "/merchandising/tags", name: newTagName }];

    // Step 1: Navigate to the Biasing Strategy page
    await page.goto(`/merchandising/biasingProfiles/${collection}/${area}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Step 2: Open the first existing biasing strategy via "..." -> Edit
    const firstRow = listRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    await firstRow.hover();
    await firstRow.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: /edit/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // Step 3: Locate the Tags section combobox and type the new tag name
    const tagCombobox = page
      .getByRole("combobox", { name: /add tags/i })
      .first();
    await expect(tagCombobox).toBeVisible({ timeout: 10000 });
    await tagCombobox.fill(newTagName);
    await page.waitForTimeout(500);

    // Click the "CREATE TAG+" option in the dropdown, or press Enter
    const createTagOption = page
      .getByRole("option", { name: /create tag\+?/i })
      .first();
    if (await createTagOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await createTagOption.click();
    } else {
      await tagCombobox.press("Enter");
    }
    await page.waitForTimeout(800);

    // Step 4: Click SAVE
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(2000);

    // Step 5: Verify "Create tag … completed!" toast appears on the biasingProfiles page
    await expect(page.getByText(/create tag.*completed/i).first()).toBeVisible({
      timeout: 10000,
    });

    // Step 6: Navigate to Tag Management and verify the new tag appears in the table
    await expect((await findTagRow(page, newTagName)).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("77.Validate that the user is NOT able to create new Tags on Merchandising -> Biasing Strategy -> Create/Edit -> Tags section -> Add tags via clicking on CREATE TAG+ button / clicking out of the field -> click on CANCEL btn", async ({
    page,
  }) => {
    test.setTimeout(150000);
    const newTagName = `cctag${randAlpha(8)}`;
    const { collection, area } = getTestTarget();
    cleanup = [{ url: "/merchandising/tags", name: newTagName }];

    // Step 1: Navigate to the Biasing Strategy page
    await page.goto(`/merchandising/biasingProfiles/${collection}/${area}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Step 2: Open the first existing biasing strategy via "..." -> Edit
    const firstRow = listRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    await firstRow.hover();
    await firstRow.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: /edit/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // Step 3: Locate the Tags section combobox and type the new tag name
    const tagCombobox = page
      .getByRole("combobox", { name: /add tags/i })
      .first();
    await expect(tagCombobox).toBeVisible({ timeout: 10000 });
    await tagCombobox.fill(newTagName);
    await page.waitForTimeout(500);

    // Click the "CREATE TAG+" option in the dropdown, or click out of the field
    const createTagOption = page
      .getByRole("option", { name: /create tag\+?/i })
      .first();
    if (await createTagOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await createTagOption.click();
    } else {
      // Click outside the combobox to dismiss the dropdown without selecting
      await page.mouse.click(0, 0);
    }
    await page.waitForTimeout(800);

    // Step 4: Click CANCEL to discard the edit
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(1000);

    // If a confirmation modal appears, click DISCARD CHANGES
    const confirmDialog = page.getByRole("dialog").first();
    if (await confirmDialog.isVisible({ timeout: 3000 }).catch(() => false)) {
      await confirmDialog
        .getByRole("button", { name: /discard changes/i })
        .click();
      await page.waitForTimeout(1500);
    }

    // Step 5: Verify "Create tag … completed!" toast does NOT appear on the biasingProfiles page
    await expect(page.getByText(/create tag.*completed/i).first()).toBeHidden({
      timeout: 5000,
    });

    // Step 6: Navigate to Tag Management and verify the tag was NOT created
    await expect(await findTagRow(page, newTagName)).toHaveCount(0);
  });

  test("78.Validate that the user is able to create new Tags on Merchandising -> Redirect -> Create/Edit -> Tags section -> Add tags via clicking on CREATE TAG+ button -> click on SAVE btn", async ({
    page,
  }) => {
    test.setTimeout(150000);
    const newTagName = `cctag${randAlpha(8)}`;
    const { collection, area } = getTestTarget();
    cleanup = [{ url: "/merchandising/tags", name: newTagName }];

    // Step 1: Navigate to the Redirects page
    await page.goto(`/merchandising/redirects/${collection}/${area}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Step 2: Open the first existing redirect via "..." -> Edit
    const firstRow = listRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    await firstRow.hover();
    await firstRow.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: /edit/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // Step 3: Locate the Tags section combobox and type the new tag name
    const tagCombobox = page
      .getByRole("combobox", { name: /add tags/i })
      .first();
    await expect(tagCombobox).toBeVisible({ timeout: 10000 });
    await tagCombobox.fill(newTagName);
    await page.waitForTimeout(500);

    // Click the "CREATE TAG+" option in the dropdown, or press Enter
    const createTagOption = page
      .getByRole("option", { name: /create tag\+?/i })
      .first();
    if (await createTagOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await createTagOption.click();
    } else {
      await tagCombobox.press("Enter");
    }
    await page.waitForTimeout(800);

    // Step 4: Click SAVE
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(2000);

    // Step 5: Verify Task "Create tag" completed! toast appears on the redirects page
    await expect(page.getByText(/create tag.*completed/i).first()).toBeVisible({
      timeout: 10000,
    });

    // Step 6: Navigate to Tag Management and verify the new tag appears in the table
    await expect((await findTagRow(page, newTagName)).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("79.Validate that the user is NOT able to create new Tags on Merchandising -> Redirect -> Create/Edit -> Tags section -> Add tags via clicking on CREATE TAG+ button / clicking out of the field -> click on CANCEL btn", async ({
    page,
  }) => {
    test.setTimeout(150000);
    const newTagName = `cctag${randAlpha(8)}`;
    const { collection, area } = getTestTarget();
    cleanup = [{ url: "/merchandising/tags", name: newTagName }];

    // Step 1: Navigate to the Redirects page
    await page.goto(`/merchandising/redirects/${collection}/${area}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Step 2: Open the first existing redirect via "..." -> Edit
    const firstRow = listRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    await firstRow.hover();
    await firstRow.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: /edit/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // Step 3: Locate the Tags section combobox and type the new tag name
    const tagCombobox = page
      .getByRole("combobox", { name: /add tags/i })
      .first();
    await expect(tagCombobox).toBeVisible({ timeout: 10000 });
    await tagCombobox.fill(newTagName);
    await page.waitForTimeout(500);

    // Click the "CREATE TAG+" option in the dropdown, or click out of the field
    const createTagOption = page
      .getByRole("option", { name: /create tag\+?/i })
      .first();
    if (await createTagOption.isVisible({ timeout: 3000 }).catch(() => false)) {
      await createTagOption.click();
    } else {
      // Click outside the combobox to dismiss the dropdown without selecting
      await page.mouse.click(0, 0);
    }
    await page.waitForTimeout(800);

    // Step 4: Click CANCEL to discard the redirect edit
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(1000);

    // If a confirmation modal appears, click DISCARD CHANGES
    const confirmDialog = page.getByRole("dialog").first();
    if (await confirmDialog.isVisible({ timeout: 3000 }).catch(() => false)) {
      await confirmDialog
        .getByRole("button", { name: /discard changes/i })
        .click();
      await page.waitForTimeout(1500);
    }

    // Step 5: Verify Task "Create tag" completed! toast does NOT appear on the redirects page
    await expect(page.getByText(/create tag.*completed/i).first()).toBeHidden({
      timeout: 5000,
    });

    // Step 6: Navigate to Tag Management and verify the tag was NOT created
    await expect(await findTagRow(page, newTagName)).toHaveCount(0);
  });
});
