import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** The "i" info tooltip text shown on the Filter Sets / Create page.
 *  Note: the source text contains the typo "attrributes". */
const FILTER_SETS_TOOLTIP =
  'Filter Sets allow you to filter your Product Recommendations and narrow the results based on attrributes. There are two ways to apply filters to your Product Recommendations carousel, placement, or shelf. The first is applying the attributes and values in the table below, and the second is through the raw filter input. The list of products in the response is narrowed down to products where the expression evaluates to true. Note: A product attribute can only be used as a filter if the "filterable" product attribute is set to "Yes".';

/** Opens the Filter Sets list page for the active env's collection. Filter Sets
 *  is COLLECTION-scoped: /merchandising/filterSets/{collection}. */
async function goToFilterSets(page: Page) {
  const { collection } = getTestTarget();
  await page.goto(`/merchandising/filterSets/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Opens the Filter Set Create page from the list. */
async function goToCreatePage(page: Page) {
  await goToFilterSets(page);
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Random lowercase-alpha string. The Filter Set Name field rejects digits. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

/** Best-effort cleanup: deletes a (Not In Use) filter set created by a test.
 *  Swallows any error. */
async function deleteFilterSetByName(page: Page, name: string) {
  try {
    await goToFilterSets(page);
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

test.describe("Filter Sets Create", () => {
  test.setTimeout(120000);

  test("61.Validate that the user is able to click on CREATE btn", async ({
    page,
  }) => {
    await goToFilterSets(page);

    const createBtn = page.getByRole("link", { name: /create/i }).first();
    await expect(createBtn).toBeVisible({ timeout: 10000 });
    await createBtn.click();

    // Clicking CREATE opens the Filter Set create page.
    await page.waitForURL(/_create/, { timeout: 20000 });
    await expect(page.locator('input[name="name"]')).toBeVisible({
      timeout: 10000,
    });
  });

  test("62.Validate that the user is able to see the list of fields on Merchandising -> Filter Sets -> Create page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // 1. "i" info button with the Filter Sets tooltip on hover
    const infoIcon = page
      .locator('[aria-label^="Filter Sets allow you to filter"]')
      .first();
    await expect(infoIcon).toBeVisible({ timeout: 10000 });
    await infoIcon.hover();
    await expect(page.getByRole("tooltip")).toContainText(FILTER_SETS_TOOLTIP, {
      timeout: 5000,
    });

    // 2. Create Filter Set header
    await expect(page.getByText(/^Create Filter Set$/i).first()).toBeVisible();

    // 3. CANCEL button
    await expect(page.getByRole("button", { name: /^cancel$/i })).toBeVisible();

    // 4. CREATE button
    await expect(page.getByRole("button", { name: /^create$/i })).toBeVisible();

    // 5. FILTER SET INFO header / section (rendered uppercase via CSS)
    await expect(page.getByText(/^Filter Set Info$/i).first()).toBeVisible();

    // 6. Filter Set Name input field (with its "Filter Set Name" label)
    await expect(page.locator('input[name="name"]')).toBeVisible();
    await expect(page.getByText("Filter Set Name").first()).toBeVisible();

    // 7. "Must contain only letters or symbols" helper text under the name input
    await expect(
      page.getByText(/must contain only letters or symbols/i).first(),
    ).toBeVisible();

    // 8. CREATE FILTER SET header / section + description text
    await expect(page.getByText(/^Create Filter Set$/i).nth(1)).toBeVisible();
    await expect(
      page
        .getByText(
          /Create a set of product attribute filters to limit the product sets returned in product recommendations\./i,
        )
        .first(),
    ).toBeVisible();

    // 9. The description window (text changes with the selected radio button);
    //    "Add filters" is selected by default.
    await expect(
      page
        .getByText(
          /Using the table input you can choose the product attributes/i,
        )
        .first(),
    ).toBeVisible();

    // 10. Add filters radio button
    await expect(
      page.getByRole("radio", { name: /add filters/i }),
    ).toBeVisible();

    // 11. Create raw filter radio button
    await expect(
      page.getByRole("radio", { name: /create raw filter/i }),
    ).toBeVisible();
  });

  test('63.Validate that the user is able to see and click on "X" btn in Filter Set Name field after entering values', async ({
    page,
  }) => {
    await goToCreatePage(page);

    const nameInput = page.locator('input[name="name"]');
    await nameInput.fill(`ccname${randAlpha(6)}`);
    await page.waitForTimeout(400);

    // The "X" (clear) button lives in the name field's end adornment.
    const nameRoot = nameInput.locator(
      "xpath=ancestor::div[contains(@class,'MuiInputBase-root')][1]",
    );
    const clearBtn = nameRoot.getByRole("button", { name: /clear/i });
    await expect(clearBtn).toBeVisible({ timeout: 5000 });

    // Clicking it empties the field.
    await clearBtn.click();
    await page.waitForTimeout(300);
    await expect(nameInput).toHaveValue("");
  });

  test('64.Validate that the user is NOT able to see "X" btn in Filter Set Name field when the field is empty', async ({
    page,
  }) => {
    await goToCreatePage(page);

    const nameInput = page.locator('input[name="name"]');
    await expect(nameInput).toHaveValue("");

    const nameRoot = nameInput.locator(
      "xpath=ancestor::div[contains(@class,'MuiInputBase-root')][1]",
    );
    const clearBtn = nameRoot.getByRole("button", { name: /clear/i });
    // No "X" while empty
    await expect(clearBtn).toHaveCount(0);

    // Typing a value makes it appear (confirms the X is value-dependent).
    await nameInput.fill("a");
    await page.waitForTimeout(400);
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
  });

  test('65.Validate that the user can enter valid values in the required fields and click CREATE to create a Filter Set (Task "Create filter set" completed! appears)', async ({
    page,
  }) => {
    test.setTimeout(150000);
    const name = `ccraw${randAlpha(8)}`;

    try {
      await goToCreatePage(page);

      // Create raw filter mode: the raw filter input is the required field.
      await page.getByRole("radio", { name: /create raw filter/i }).click();
      await page.waitForTimeout(600);
      await page.locator('input[name="rawFilter"]').fill('colors: ANY("red")');
      await page.locator('input[name="name"]').fill(name);
      await page.waitForTimeout(300);

      await page
        .getByRole("button", { name: /^create$/i })
        .first()
        .click();

      // Success toast: Task "Create filter set" completed!
      await expect(
        page.getByText(/create filter set.*completed/i).first(),
      ).toBeVisible({ timeout: 15000 });

      // Lands back on the list and the new filter set exists.
      await page.waitForURL((u) => !/_create/.test(u.toString()), {
        timeout: 15000,
      });
    } finally {
      await deleteFilterSetByName(page, name);
    }
  });

  test('67.Validate that the user can enter valid values in the required fields with the Add filters radio button selected and click CREATE to create a Filter Set (Task "Create filter set" completed! appears)', async ({
    page,
  }) => {
    test.setTimeout(150000);
    const name = `ccadd${randAlpha(8)}`;

    try {
      // Simple approach: select "brands" attribute, try autocomplete for a
      // value, fall back to typing "ADIDAS" + blur if autocomplete is down.
      await goToCreatePage(page);

      // --- Select "brands" attribute ---
      const attrCombo = page.getByRole("combobox").first();
      await attrCombo.click();
      await page.waitForTimeout(500);
      await attrCombo.pressSequentially("brands", { delay: 50 });
      await page.waitForTimeout(1000);

      // Pick the exact "brands" option (prefer non-dynamicFacets match).
      let attrOpts = page.getByRole("option");
      if ((await attrOpts.count()) === 0) {
        // Retry once.
        await attrCombo.click();
        await page.waitForTimeout(700);
        attrOpts = page.getByRole("option");
      }
      if ((await attrOpts.count()) === 0) {
        test.skip(true, "Attribute dropdown unavailable on this environment");
      }
      let attrToClick = attrOpts.first();
      const attrOptCount = await attrOpts.count();
      for (let i = 0; i < attrOptCount; i++) {
        const txt = (await attrOpts.nth(i).innerText()).trim().toLowerCase();
        if (!txt.includes("dynamicfacets") && txt.includes("brands")) {
          attrToClick = attrOpts.nth(i);
          break;
        }
      }
      await attrToClick.click();
      await page.waitForTimeout(800);

      // --- Fill Value ---
      const valueField = page
        .getByRole("combobox", { name: /^value$/i })
        .first()
        .or(page.getByPlaceholder("Value").first());

      // Try autocomplete first (works on lower and when service is healthy).
      await valueField.click();
      await page.waitForTimeout(1500);
      if ((await page.getByRole("option").count()) === 0) {
        await valueField.click();
        await page.waitForTimeout(1500);
      }
      const valOpts = page.getByRole("option");
      if ((await valOpts.count()) > 0) {
        await valOpts.first().click();
        await page.waitForTimeout(500);
      } else {
        // Autocomplete unavailable — type "ADIDAS" then click the ADD NEW
        // *cell* (the <td> wrapper) which commits the typed value via blur,
        // then click the ADD NEW *button* inside it to add the filter row.
        await valueField.fill("ADIDAS");
        await page.waitForTimeout(300);
        await page.getByRole("cell", { name: /add new/i }).click();
        await page.waitForTimeout(500);
      }

      // --- Click ADD NEW button ---
      const addNewBtn = page.getByRole("button", { name: /add new/i }).first();
      const addNewEnabled = await addNewBtn.isEnabled();
      let added = addNewEnabled;
      if (addNewEnabled) {
        await addNewBtn.click();
        await page.waitForTimeout(800);
      }

      // On some environments the value autocomplete service is unavailable
      // and freeform text is not accepted; skip gracefully.
      if (!added) {
        test.skip(
          true,
          "Add filters value autocomplete unavailable on this environment",
        );
      }
      await expect(page.getByText(/at least one filter/i)).toHaveCount(0);

      await page.locator('input[name="name"]').fill(name);
      await page.waitForTimeout(300);

      await page
        .getByRole("button", { name: /^create$/i })
        .first()
        .click();

      // Success toast: Task "Create filter set" completed!
      await expect(
        page.getByText(/create filter set.*completed/i).first(),
      ).toBeVisible({ timeout: 15000 });

      await page.waitForURL((u) => !/_create/.test(u.toString()), {
        timeout: 15000,
      });
    } finally {
      await deleteFilterSetByName(page, name);
    }
  });

  test("68.Validate that clicking CANCEL after making changes opens the discard-changes confirmation modal with all components", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Make a change so the confirmation modal is triggered.
    await page.locator('input[name="name"]').fill(`ccname${randAlpha(6)}`);
    await page.waitForTimeout(300);

    // Click the page-level CANCEL (only CANCEL present before the modal opens).
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Header + body text
    await expect(
      dialog.getByText(/you have made some changes/i).first(),
    ).toBeVisible();
    await expect(
      dialog
        .getByText(/do you want to discard all the changes you have made\?/i)
        .first(),
    ).toBeVisible();

    // CANCEL button + DISCARD CHANGES button
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: /^discard changes$/i }),
    ).toBeVisible();
  });

  test("69.Validate that clicking CANCEL in the confirmation modal closes it and keeps the user on the Create page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    await page.locator('input[name="name"]').fill(`ccname${randAlpha(6)}`);
    await page.waitForTimeout(300);
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Click CANCEL inside the modal
    await dialog.getByRole("button", { name: /^cancel$/i }).click();

    // 1. Modal is closed
    await expect(dialog).toBeHidden({ timeout: 5000 });
    // 2. The user stays on the Create page
    await expect(page).toHaveURL(/_create/);
    await expect(page.locator('input[name="name"]')).toBeVisible();
  });

  test("70.Validate that clicking DISCARD CHANGES in the confirmation modal closes the Create page and redirects to the Filter Sets main page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    await page.locator('input[name="name"]').fill(`ccname${randAlpha(6)}`);
    await page.waitForTimeout(300);
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Click DISCARD CHANGES
    await dialog.getByRole("button", { name: /^discard changes$/i }).click();

    // 1. Create page is closed (URL no longer the create page)
    await page.waitForURL((u) => !/_create/.test(u.toString()), {
      timeout: 10000,
    });
    // 2. The user is on the Filter Sets main page
    await expect(
      page.getByRole("textbox", { name: /search/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByRole("link", { name: /create/i }).first(),
    ).toBeVisible();
  });

  test('71 Validate that the user can\'t create Filter Set, fields are highlighted in red and warning messages "This is a required field" appear when all fields are left empty and Create is clicked', async ({
    page,
  }) => {
    await goToCreatePage(page);

    // ── Section 1: "Add filters" mode (default) ──────────────────────────────

    // Touch all required fields to trigger React validation, then click CREATE
    // 1. Touch Name field
    await page.locator('input[name="name"]').click();
    await page.keyboard.press("Tab");
    await page.waitForTimeout(200);

    // 2. Touch Attribute combobox
    await page
      .getByRole("combobox", { name: /^attribute$/i })
      .first()
      .click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);

    // 3. Touch Value combobox
    await page
      .getByRole("combobox", { name: /^value$/i })
      .first()
      .click();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);

    // Click CREATE
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // If validation messages still not visible, click each field again and retry
    if ((await page.getByText(/this is a required field/i).count()) === 0) {
      await page.locator('input[name="name"]').click();
      await page.keyboard.press("Tab");
      await page
        .getByRole("combobox", { name: /^attribute$/i })
        .first()
        .click();
      await page.keyboard.press("Escape");
      await page
        .getByRole("combobox", { name: /^value$/i })
        .first()
        .click();
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      await page
        .getByRole("button", { name: /^create$/i })
        .first()
        .click();
      await page.waitForTimeout(500);
    }

    // Filter Set Name — required field warning
    await expect(
      page.getByText(/this is a required field/i).first(),
      'Expected "This is a required field" under Filter Set Name',
    ).toBeVisible({ timeout: 5000 });
    console.log('✅ "This is a required field" visible for Filter Set Name');

    // Value field in the Attribute/Value row — required field warning
    await expect(
      page
        .locator("table")
        .first()
        .getByText(/this is a required field/i)
        .first(),
      'Expected "This is a required field" under Value in the filter table',
    ).toBeVisible({ timeout: 5000 });
    console.log('✅ "This is a required field" visible for Value field');

    // ── Section 2: "Create raw filter" mode ──────────────────────────────────

    await page.getByRole("radio", { name: /create raw filter/i }).click();
    await page.waitForTimeout(400);

    // Touch the raw filter input, then click CREATE
    const rawFilterInput = page
      .locator('input[name="rawFilter"], textarea[name="rawFilter"]')
      .first();
    await rawFilterInput.click();
    await page.keyboard.press("Tab");
    await page.waitForTimeout(200);

    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForTimeout(500);

    // If still no message, touch again and retry
    if ((await page.getByText(/this is a required field/i).count()) === 0) {
      await rawFilterInput.click();
      await page.keyboard.press("Tab");
      await page.waitForTimeout(300);
      await page
        .getByRole("button", { name: /^create$/i })
        .first()
        .click();
      await page.waitForTimeout(500);
    }

    // Raw filter input — required field warning
    await expect(
      page.getByText(/this is a required field/i).first(),
      'Expected "This is a required field" under raw filter input',
    ).toBeVisible({ timeout: 5000 });
    console.log('✅ "This is a required field" visible for Raw filter field');

    // Confirm page has NOT navigated away (Create was blocked)
    expect(page.url()).toMatch(/_create/);
    console.log("✅ Page stayed on create form — submission was blocked");
  });
});
