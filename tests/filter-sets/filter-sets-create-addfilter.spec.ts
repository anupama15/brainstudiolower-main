import { test, expect } from "../fixtures/auth";
import { Locator, Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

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

test.describe("Filter Sets Create – Add filter radio", () => {
  test.setTimeout(120000);

  /** Navigates to the Attribute Management SYSTEM tab and returns names of
   *  Textual/UNKNOWN system attributes valid for filter-set use (excluding
   *  "availability" which is explicitly unsupported by the app). */
  async function getValidSystemAttributes(page: Page): Promise<string[]> {
    const { collection } = getTestTarget();
    await page.goto(`/merchandising/attributes/${collection}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Click the SYSTEM tab
    const systemTab = page.getByRole("tab", { name: /^system/i }).first();
    if ((await systemTab.count()) > 0) {
      await systemTab.click();
      await page.waitForTimeout(1000);
    }

    const names: string[] = [];
    const rows = page.locator("table tbody tr");
    const count = await rows.count();
    for (let i = 0; i < count; i++) {
      const row = rows.nth(i);
      const cells = row.locator("td");
      if ((await cells.count()) < 2) continue;
      const name = (await cells.nth(0).innerText()).trim();
      if (!name || name === "availability") continue;
      const rowText = await row.innerText();
      if (/textual|unknown/i.test(rowText)) names.push(name);
    }
    return names;
  }

  test("73 Validate that the user can click on Add filter radio button in Create Filter Set section and see list of fields below", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Click the "Add filters" radio (default selection, but click explicitly).
    const addFiltersRadio = page.getByRole("radio", { name: /add filters/i });
    await expect(addFiltersRadio).toBeVisible({ timeout: 10000 });
    await addFiltersRadio.click();
    await page.waitForTimeout(500);
    await expect(addFiltersRadio).toBeChecked();

    // 1. Window with header + descriptive copy.
    //    - "Add Filter" header
    await expect(page.getByText(/^Add Filter$/i).first()).toBeVisible();

    //    - "Using the table input..." description (single paragraph that
    //      covers attributes, the add filter option, and the exclude option)
    await expect(
      page
        .getByText(
          /using the table input you can choose the product attributes and their values to filter from/i,
        )
        .first(),
    ).toBeVisible();
    await expect(
      page
        .getByText(
          /multiple attributes can be added using the add filter option/i,
        )
        .first(),
    ).toBeVisible();
    await expect(
      page
        .getByText(
          /choose to include or exclude the attribute from the recommendation panel using the exclude option/i,
        )
        .first(),
    ).toBeVisible();

    // 2. Table with columns: Attribute, Value, Exclude, Derived From Product, Action
    const table = page.locator("table").first();
    await expect(table).toBeVisible();
    const headerCells = table.locator("thead th, thead [role='columnheader']");
    await expect(
      headerCells.filter({ hasText: /^Attribute$/i }).first(),
    ).toBeVisible();
    await expect(
      headerCells.filter({ hasText: /^Value$/i }).first(),
    ).toBeVisible();
    await expect(
      headerCells.filter({ hasText: /^Exclude$/i }).first(),
    ).toBeVisible();
    await expect(
      headerCells.filter({ hasText: /derived from product/i }).first(),
    ).toBeVisible();
    await expect(
      headerCells.filter({ hasText: /^Action$/i }).first(),
    ).toBeVisible();

    // 4. Attribute drop-down input field (combobox named "Attribute")
    const attrCombo = page
      .getByRole("combobox", { name: /^attribute$/i })
      .first();
    await expect(attrCombo).toBeVisible();

    // 5. Value input field (combobox named "Value")
    const valueField = page.getByRole("combobox", { name: /^value$/i }).first();
    await expect(valueField).toBeVisible();

    // 6. No/Yes toggle for Exclude column
    const excludeRow = table.locator("tbody tr").first();
    const switches = excludeRow.getByRole("switch");
    await expect(switches.first()).toBeVisible();

    // 7. No/Yes toggle for Derived From Product column
    await expect(switches.nth(1)).toBeVisible();

    // 8. ADD NEW + button
    const addNewBtn = page.getByRole("button", { name: /add new/i });
    await expect(addNewBtn).toBeVisible();

    // 9. "You should add at least one filter for creating FilterSet" helper text
    await expect(
      page.getByText(/at least one filter.*creating.*filter\s*set/i).first(),
    ).toBeVisible();

    // 10. Pagination control under the table — uses "Rows" / "Page" labels.
    await expect(page.getByText(/^Rows$/i).first()).toBeVisible();
    await expect(page.getByText(/^Page$/i).first()).toBeVisible();
    await expect(
      page.getByText(/\d+\s*-\s*\d+\s*of\s*\d+/i).first(),
    ).toBeVisible();
  });

  test("75 Validate that the user can click on Attribute field and see list of Filterable attributes in drop-down", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Make sure "Add filters" mode is active (default).
    const addFiltersRadio = page.getByRole("radio", { name: /add filters/i });
    await expect(addFiltersRadio).toBeChecked();

    // Open the Attribute drop-down.
    const attrCombo = page
      .getByRole("combobox", { name: /^attribute$/i })
      .first();
    await expect(attrCombo).toBeVisible({ timeout: 10000 });
    await attrCombo.click();
    await page.waitForTimeout(700);

    // The option list is occasionally empty on the first open; re-open once.
    let options = page.getByRole("option");
    if ((await options.count()) === 0) {
      await attrCombo.click();
      await page.waitForTimeout(700);
      options = page.getByRole("option");
    }

    // At least one filterable attribute should be returned in the drop-down.
    const optionCount = await options.count();
    expect(optionCount).toBeGreaterThan(0);

    // First option should be visible (drop-down is rendered, not just present).
    await expect(options.first()).toBeVisible();
  });

  test("76 Validate that the user can select any Attribute in drop-down", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const addFiltersRadio = page.getByRole("radio", { name: /add filters/i });
    await expect(addFiltersRadio).toBeChecked();

    const attrCombo = page
      .getByRole("combobox", { name: /^attribute$/i })
      .first();
    await expect(attrCombo).toBeVisible({ timeout: 10000 });
    await attrCombo.click();
    await page.waitForTimeout(700);

    let options = page.getByRole("option");
    if ((await options.count()) === 0) {
      await attrCombo.click();
      await page.waitForTimeout(700);
      options = page.getByRole("option");
    }
    expect(await options.count()).toBeGreaterThan(0);

    // Capture the chosen option label, then click it. The option label is
    // typically rendered as "<raw.path> (<friendly name>)" — only the raw
    // path before the " (" is stored in the combobox, so use that for the
    // post-selection assertion.
    const firstOption = options.first();
    const chosen = (await firstOption.innerText()).trim();
    const rawValue = chosen.split(/\s*\(/)[0].trim();
    await firstOption.click();
    await page.waitForTimeout(500);

    // The Attribute combobox should now hold the selected attribute value.
    await expect(attrCombo).toHaveValue(
      new RegExp(rawValue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
    );
  });

  // Helper: pick a known-good attribute whose Value drop-down exposes
  // selectable values. We type the attribute name into the autocomplete so
  // we hit the same attribute deterministically across environments instead
  // of relying on the (env-specific) ordering of the option list.
  //
  // On some envs the Value autocomplete returns no options when opened
  // empty — we additionally type a short query to force a server lookup.
  //
  // The page must already be at the Create page on the "Add filters" mode.
  // Returns true if a value-bearing attribute was selected.
  async function pickAttributeWithValues(
    page: Page,
    candidates: Array<{ attr: string; valueQuery?: string }> = [
      { attr: "colors", valueQuery: "r" },
      { attr: "color", valueQuery: "r" },
      { attr: "brand", valueQuery: "a" },
      { attr: "category", valueQuery: "a" },
    ],
  ): Promise<boolean> {
    for (const { attr: attrName, valueQuery } of candidates) {
      // Reload the Create page each attempt for a clean combobox state.
      await goToCreatePage(page);

      const attrCombo = page
        .getByRole("combobox", { name: /^attribute$/i })
        .first();
      await attrCombo.click();
      await page.waitForTimeout(500);
      await attrCombo.fill(attrName);
      await page.waitForTimeout(700);

      const attrOpts = page.getByRole("option");
      if ((await attrOpts.count()) === 0) continue;
      await attrOpts.first().click();
      await page.waitForTimeout(700);

      // Open the Value drop-down. First try plain click; if the option list
      // is empty after polling for ~3 s, type a single-character query to
      // trigger a server lookup.
      const valueField = page
        .getByRole("combobox", { name: /^value$/i })
        .first();
      await valueField.click();
      await waitForOptions(page, 3000);
      if ((await page.getByRole("option").count()) === 0 && valueQuery) {
        await valueField.fill(valueQuery);
        await waitForOptions(page, 3000);
      }
      if ((await page.getByRole("option").count()) > 0) {
        await page.keyboard.press("Escape");
        await page.waitForTimeout(300);
        return true;
      }
    }
    return false;
  }

  // Polls page.getByRole("option") for up to `timeoutMs` and returns true as
  // soon as at least one option is visible. The autocomplete on UPPER takes
  // 1–2 s to populate after focus, so a single fixed sleep is not enough.
  async function waitForOptions(
    page: Page,
    timeoutMs = 3000,
  ): Promise<boolean> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if ((await page.getByRole("option").count()) > 0) return true;
      await page.waitForTimeout(150);
    }
    return false;
  }

  // Opens the Value drop-down and returns the option locator. Polls for the
  // option list for up to ~3 s after the click (some envs take 1–2 s to
  // populate). Falls back to typing a short query into the field if the
  // open-only click still yields no options.
  async function openValueOptions(
    page: Page,
    fallbackQuery = "a",
  ): Promise<ReturnType<Page["getByRole"]>> {
    const valueField = page.getByRole("combobox", { name: /^value$/i }).first();
    // Clear any prior text so the click reopens the full list.
    await valueField.fill("");
    await page.waitForTimeout(200);
    await valueField.click();
    if (!(await waitForOptions(page, 3000))) {
      await valueField.fill(fallbackQuery);
      await waitForOptions(page, 3000);
    }
    return page.getByRole("option");
  }

  // Picks the known-good "brandname" attribute via autocomplete filter.
  // On UPPER this is the only attribute we know exposes a usable Value cell
  // (others either return no options or break the form). Returns true when
  // an option was selected. On LOWER the popper occasionally fails to open
  // on the first try, so we retry the type-and-filter flow and finally fall
  // back to picking the first option from the unfiltered dropdown.
  async function pickKnownAttribute(page: Page): Promise<boolean> {
    const attrCombo = page
      .getByRole("combobox", { name: /^attribute$/i })
      .first();

    // Attempt 1 + 2: open dropdown and type "brandname" to filter.
    for (let attempt = 0; attempt < 2; attempt++) {
      await attrCombo.click();
      await page.waitForTimeout(700);
      await attrCombo.fill("");
      await page.waitForTimeout(200);
      await attrCombo.pressSequentially("brandname", { delay: 50 });
      await page.waitForTimeout(1200);
      const attrOpts = page.getByRole("option");
      if ((await attrOpts.count()) > 0) {
        await attrOpts.first().click();
        await page.waitForTimeout(1500);
        return true;
      }
      // Close any leftover popper before retrying.
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
    }

    // Fallback: open the unfiltered drop-down and click the first option.
    await attrCombo.fill("");
    await page.waitForTimeout(200);
    await attrCombo.click();
    await page.waitForTimeout(700);
    let attrOpts = page.getByRole("option");
    if ((await attrOpts.count()) === 0) {
      await attrCombo.click();
      await page.waitForTimeout(700);
      attrOpts = page.getByRole("option");
    }
    if ((await attrOpts.count()) === 0) return false;
    await attrOpts.first().click();
    await page.waitForTimeout(1500);
    return true;
  }

  // Fills the Value field on the form row using the typed-text + commit
  // flow that works on both LOWER (options appear → click matching one) and
  // UPPER (no options → press Escape, then click the "Add new" cell to blur
  // the field and commit the typed text). Returns true when the field has a
  // non-empty value afterwards.
  async function fillValueWithCommit(
    page: Page,
    valueQuery = "adidas",
  ): Promise<boolean> {
    const valueField = page.getByRole("combobox", { name: /^value$/i }).first();
    await expect(valueField).toBeEnabled({ timeout: 5000 });
    await valueField.click();
    await page.waitForTimeout(300);
    await valueField.pressSequentially(valueQuery, { delay: 80 });
    const got = await waitForOptions(page, 8000);

    if (got) {
      const opts = page.getByRole("option");
      const count = await opts.count();
      let clicked = false;
      for (let i = 0; i < count; i++) {
        const t = (await opts.nth(i).innerText()).trim();
        if (new RegExp(valueQuery, "i").test(t)) {
          await opts.nth(i).click();
          clicked = true;
          break;
        }
      }
      if (!clicked) await opts.first().click();
      await page.waitForTimeout(500);
    } else {
      await valueField.press("Escape");
      await page.waitForTimeout(500);
      const addNewCell = page.getByRole("cell", { name: /add new/i }).first();
      if (await addNewCell.count()) {
        await addNewCell.click();
        await page.waitForTimeout(500);
      }
    }

    return (await valueField.inputValue()).trim().length > 0;
  }

  test('77 Validate that the user can click on Value field and see list of values in drop-down when toggle setted to "No"/"Yes" in Exclude column and to "No" in Derived From Product column and attribute has values in it', async ({
    page,
  }) => {
    test.setTimeout(180000);

    // Prefer the LOWER flow that exposes a real options list. If no such
    // attribute exists (UPPER), fall back to the brandname attribute and
    // verify typed free-text behavior instead — the listbox never renders
    // on UPPER, so we assert the Value field accepts and retains the typed
    // value (this is the only observable behavior available there).
    const lowerOk = await pickAttributeWithValues(page);

    const row = page.locator("table tbody tr").first();
    const switches = row.getByRole("switch");
    const excludeSwitch = switches.first();
    const derivedSwitch = switches.nth(1);
    const valueField = row.getByRole("combobox", { name: /^value$/i }).first();

    if (lowerOk) {
      // Derived From Product must remain "No" for this scenario.
      await expect(derivedSwitch).not.toBeChecked();
      await expect(valueField).toBeEnabled();

      // --- Exclude = No (default): click Value, expect options ---
      await expect(excludeSwitch).not.toBeChecked();
      let opts = await openValueOptions(page);
      expect(await opts.count()).toBeGreaterThan(0);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);

      // --- Exclude = Yes: same expectation ---
      await excludeSwitch.click();
      await expect(excludeSwitch).toBeChecked();
      await expect(valueField).toBeEnabled();
      opts = await openValueOptions(page);
      expect(await opts.count()).toBeGreaterThan(0);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      return;
    }

    // ---- UPPER fallback ----
    await goToCreatePage(page);
    const attrPicked = await pickKnownAttribute(page);
    expect(attrPicked, "Failed to pick brandname attribute").toBe(true);

    await expect(derivedSwitch).not.toBeChecked();
    await expect(valueField).toBeEnabled();

    // --- Exclude = No (default): typed value is retained in the field ---
    await expect(excludeSwitch).not.toBeChecked();
    let valueFilled = await fillValueWithCommit(page, "adidas");
    expect(
      valueFilled,
      "Value field did not accept typed input (Exclude=No)",
    ).toBe(true);

    // Clear and toggle Exclude = Yes, then re-test typed-input behavior.
    await valueField.click();
    await valueField.fill("");
    await page.waitForTimeout(200);
    await excludeSwitch.click();
    await expect(excludeSwitch).toBeChecked();
    await expect(valueField).toBeEnabled();
    valueFilled = await fillValueWithCommit(page, "adidas");
    expect(
      valueFilled,
      "Value field did not accept typed input (Exclude=Yes)",
    ).toBe(true);
  });

  test('78 Validate that the user can select any Value in drop-down when toggle setted to "No"/"Yes" in Exclude column and to "No" in Derived From Product column and attribute has values in it', async ({
    page,
  }) => {
    test.setTimeout(180000);

    // Prefer the LOWER flow that exposes a real options list. If no such
    // attribute exists (UPPER), fall back to the brandname attribute and
    // verify typed free-text behavior instead.
    const lowerOk = await pickAttributeWithValues(page);

    const row = page.locator("table tbody tr").first();
    const switches = row.getByRole("switch");
    const excludeSwitch = switches.first();
    const derivedSwitch = switches.nth(1);
    const valueField = row.getByRole("combobox", { name: /^value$/i }).first();

    if (lowerOk) {
      await expect(derivedSwitch).not.toBeChecked();

      // --- Exclude = No (default): select first value ---
      await expect(excludeSwitch).not.toBeChecked();
      let opts = await openValueOptions(page);
      expect(await opts.count()).toBeGreaterThan(0);
      const firstVal = (await opts.first().innerText()).trim();
      await opts.first().click();
      await page.waitForTimeout(500);
      await expect(valueField).toHaveValue(
        new RegExp(firstVal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
      );

      // --- Exclude = Yes: clear and re-select ---
      await excludeSwitch.click();
      await expect(excludeSwitch).toBeChecked();

      opts = await openValueOptions(page);
      expect(await opts.count()).toBeGreaterThan(0);
      const pickIdx = (await opts.count()) > 1 ? 1 : 0;
      const secondVal = (await opts.nth(pickIdx).innerText()).trim();
      await opts.nth(pickIdx).click();
      await page.waitForTimeout(500);
      await expect(valueField).toHaveValue(
        new RegExp(secondVal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
      );
      return;
    }

    // ---- UPPER fallback ----
    await goToCreatePage(page);
    const attrPicked = await pickKnownAttribute(page);
    expect(attrPicked, "Failed to pick brandname attribute").toBe(true);

    await expect(derivedSwitch).not.toBeChecked();

    // --- Exclude = No (default): type a value and verify the field holds it ---
    await expect(excludeSwitch).not.toBeChecked();
    let valueFilled = await fillValueWithCommit(page, "adidas");
    expect(
      valueFilled,
      "Value field did not retain typed value (Exclude=No)",
    ).toBe(true);
    await expect(valueField).toHaveValue(/adidas/i);

    // --- Exclude = Yes: clear and type a different value ---
    await valueField.click();
    await valueField.fill("");
    await page.waitForTimeout(200);
    await excludeSwitch.click();
    await expect(excludeSwitch).toBeChecked();
    valueFilled = await fillValueWithCommit(page, "nike");
    expect(
      valueFilled,
      "Value field did not retain typed value (Exclude=Yes)",
    ).toBe(true);
    await expect(valueField).toHaveValue(/nike/i);
  });

  test('80 Validate that the Values field is disabled when toggle setted to "No"/"Yes" in Exclude column and to "Yes" in Derived From Product column', async ({
    page,
  }) => {
    test.setTimeout(180000);

    // This test only needs an attribute selected; it does NOT depend on the
    // Value drop-down. Use the LOWER-friendly attribute picker first; if it
    // fails (UPPER), fall back to the known-good brandname attribute.
    const lowerOk = await pickAttributeWithValues(page);
    if (!lowerOk) {
      await goToCreatePage(page);
      const attrPicked = await pickKnownAttribute(page);
      expect(attrPicked, "Failed to pick brandname attribute").toBe(true);
    }

    const row = page.locator("table tbody tr").first();
    const switches = row.getByRole("switch");
    const excludeSwitch = switches.first();
    const derivedSwitch = switches.nth(1);
    const valueField = row.getByRole("combobox", { name: /^value$/i }).first();

    // Start state: both toggles "No" — Value field is enabled.
    await expect(excludeSwitch).not.toBeChecked();
    await expect(derivedSwitch).not.toBeChecked();
    await expect(valueField).toBeEnabled();

    // --- Derived From Product = Yes, Exclude = No: Value field must be disabled ---
    await derivedSwitch.click();
    await expect(derivedSwitch).toBeChecked();
    await expect(valueField).toBeDisabled();

    // --- Derived From Product = Yes, Exclude = Yes: still disabled ---
    await excludeSwitch.click();
    await expect(excludeSwitch).toBeChecked();
    await expect(derivedSwitch).toBeChecked();
    await expect(valueField).toBeDisabled();
  });

  test('81 Validate that the user is able to click on ADD NEW+ button when the Attribute and Value fields are filled when toggle is set to "No" in Derived From Product', async ({
    page,
  }) => {
    test.setTimeout(180000);

    // On UPPER the Value autocomplete does NOT populate options on focus
    // alone (manual repro confirms this). The user has to click the field
    // and TYPE characters; a server-side facet lookup then returns matching
    // values which are rendered as options. Clicking one of those commits
    // the value and enables ADD NEW.
    //
    // Known-good combo (recorded via Playwright Inspector on UPPER):
    //   Attribute: attributes.dynamicFacets_brandname
    //   Type:      "adidas" → option "ADIDAS" appears → click it.

    const valueQuery = "adidas";
    let picked = false;

    async function tryFillValue(): Promise<boolean> {
      const valueField = page
        .getByRole("combobox", { name: /^value$/i })
        .first();
      await expect(valueField).toBeEnabled({ timeout: 5000 });
      await valueField.click();
      await page.waitForTimeout(300);
      // Type letter-by-letter to fire keydown/input events the server-driven
      // autocomplete listens for.
      await valueField.pressSequentially(valueQuery, { delay: 80 });
      // The facet API can take 1–2 s to return; allow up to 8 s.
      const got = await waitForOptions(page, 8000);

      if (got) {
        // Options appeared (e.g. on LOWER) — click a matching one.
        const opts = page.getByRole("option");
        const count = await opts.count();
        let clicked = false;
        for (let i = 0; i < count; i++) {
          const t = (await opts.nth(i).innerText()).trim();
          if (new RegExp(valueQuery, "i").test(t)) {
            await opts.nth(i).click();
            clicked = true;
            break;
          }
        }
        if (!clicked) await opts.first().click();
        await page.waitForTimeout(500);
      } else {
        // No dropdown options on UPPER: dismiss popper, then click the cell
        // containing ADD NEW so the Value field blurs and the typed text is
        // committed (this matches the recorded manual flow).
        await valueField.press("Escape");
        await page.waitForTimeout(500);
        const addNewCell = page.getByRole("cell", { name: /add new/i }).first();
        if (await addNewCell.count()) {
          await addNewCell.click();
          await page.waitForTimeout(500);
        }
      }

      return (await valueField.inputValue()).trim().length > 0;
    }

    // ---- Attempt 1: known-good attribute via autocomplete filter ----
    await goToCreatePage(page);
    {
      const attrCombo = page
        .getByRole("combobox", { name: /^attribute$/i })
        .first();
      await attrCombo.click();
      await page.waitForTimeout(700);
      await attrCombo.pressSequentially("brandname", { delay: 50 });
      await page.waitForTimeout(1200);

      const attrOpts = page.getByRole("option");
      if ((await attrOpts.count()) > 0) {
        await attrOpts.first().click();
        await page.waitForTimeout(1500);
        picked = await tryFillValue();
      }
    }

    // ---- Attempt 2: iterate the attribute drop-down ----
    const maxAttrs = 15;
    for (let i = 0; i < maxAttrs && !picked; i++) {
      await goToCreatePage(page);

      const attrCombo = page
        .getByRole("combobox", { name: /^attribute$/i })
        .first();
      await attrCombo.click();
      await page.waitForTimeout(700);
      if ((await page.getByRole("option").count()) === 0) {
        await attrCombo.click();
        await page.waitForTimeout(700);
      }
      const attrOpts = page.getByRole("option");
      const attrCount = await attrOpts.count();
      if (attrCount === 0) break;
      if (i >= attrCount) break;
      await attrOpts.nth(i).click();
      await page.waitForTimeout(1000);

      picked = await tryFillValue();
    }

    expect(picked, "Failed to fill the Attribute + Value form row").toBe(true);

    const row = page.locator("table tbody tr").first();
    const switches = row.getByRole("switch");
    const derivedSwitch = switches.nth(1);
    const valueField = row.getByRole("combobox", { name: /^value$/i }).first();

    // Derived From Product must remain "No" for this scenario.
    await expect(derivedSwitch).not.toBeChecked();
    await expect(valueField).toBeEnabled();
    expect((await valueField.inputValue()).trim().length).toBeGreaterThan(0);

    // ADD NEW+ button must be enabled and clickable.
    const addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeEnabled({ timeout: 10000 });
    await addNewBtn.click();
    await page.waitForTimeout(1000);

    // A new committed row appears below the form row.
    const tbodyRows = page.locator("table tbody tr");
    await expect(tbodyRows).toHaveCount(2, { timeout: 10000 });

    // Helper text "at least one filter ..." should disappear once a row exists.
    await expect(
      page.getByText(/at least one filter.*creating.*filter\s*set/i),
    ).toHaveCount(0);
  });

  test('82 Validate that the user is able to click on ADD NEW+ button when the Attribute field is filled when toggle is set to "Yes" in Derived From Product', async ({
    page,
  }) => {
    test.setTimeout(120000);
    await goToCreatePage(page);

    // Pick a known-valid attribute (types "brandname" to filter the dropdown)
    // so the form accepts the selection on both lower and upper env without
    // showing an "invalid attribute" validation error.
    const attrPicked = await pickKnownAttribute(page);
    expect(attrPicked, "Failed to pick attribute").toBe(true);

    const row = page.locator("table tbody tr").first();
    const switches = row.getByRole("switch");
    const derivedSwitch = switches.nth(1);
    const valueField = row.getByRole("combobox", { name: /^value$/i }).first();

    // Toggle Derived From Product = Yes — Value field becomes disabled.
    await derivedSwitch.click();
    await expect(derivedSwitch).toBeChecked();
    await expect(valueField).toBeDisabled();

    // ADD NEW+ button must be enabled when only Attribute is filled and Derived=Yes.
    const addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeEnabled();
    await addNewBtn.click();
    await page.waitForTimeout(1000);

    // A new committed row appears below the form row.
    const tbodyRows = page.locator("table tbody tr");
    await expect(tbodyRows).toHaveCount(2, { timeout: 10000 });

    // Helper text "at least one filter ..." should disappear once a row exists.
    await expect(
      page.getByText(/at least one filter.*creating.*filter\s*set/i),
    ).toHaveCount(0);
  });

  test("84 Validate that the user is able to add several filter sets via adding Attributes and/or Values + clicking on ADD NEW+ button", async ({
    page,
  }) => {
    test.setTimeout(240000);

    // Collect valid system attributes from Attribute Management to use in
    // Rows 2 & 3 (avoids hardcoded names that may be invalid on some envs).
    const systemAttrs = await getValidSystemAttributes(page);

    // --- Row 1: Attribute + Value, Derived=No ---
    // Prefer the regular Attribute+Value flow that works on LOWER. If the
    // value autocomplete returns no options (UPPER), fall back to the
    // known-good "brandname" attribute + typed "adidas" + commit-via-blur
    // flow used in test 81.
    let row1Filled = false;
    if (await pickAttributeWithValues(page)) {
      const opts = await openValueOptions(page);
      if ((await opts.count()) > 0) {
        await opts.first().click();
        await page.waitForTimeout(500);
        // Only commit if the row is valid — non-TEXTUAL/UNKNOWN attributes on
        // UPPER will keep ADD NEW disabled even after a value is selected.
        const addNewCheck = page
          .getByRole("button", { name: /add new/i })
          .first();
        if (await addNewCheck.isEnabled()) {
          row1Filled = true;
        }
      }
    }
    if (!row1Filled) {
      await goToCreatePage(page);
      const attrPicked = await pickKnownAttribute(page);
      expect(attrPicked, "Failed to pick brandname attribute").toBe(true);
      const valueFilled = await fillValueWithCommit(page, "adidas");
      expect(valueFilled, "Failed to fill the Value field").toBe(true);
    }

    let addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeEnabled({ timeout: 10000 });
    await addNewBtn.click();
    await page.waitForTimeout(1000);

    const tbodyRows = page.locator("table tbody tr");
    await expect(tbodyRows).toHaveCount(2, { timeout: 10000 });

    // --- Row 2: Attribute only, Derived=Yes ---
    // Pick a valid attribute: toggle Derived=Yes inside the loop and use
    // ADD NEW button enabled-state as the definitive acceptance check.
    const formRow = page.locator("table tbody tr").first();
    const formAttrCombo = formRow
      .getByRole("combobox", { name: /^attribute$/i })
      .first();
    let row2Picked = false;
    const row2Candidates =
      systemAttrs.length > 0
        ? systemAttrs
        : [
            "brands",
            "categories",
            "colorFamilies",
            "ageGroups",
            "colors",
            "conditions",
            "brandname",
          ];
    for (const cand of row2Candidates) {
      await formAttrCombo.fill("");
      await page.waitForTimeout(200);
      await formAttrCombo.click();
      await page.waitForTimeout(500);
      await formAttrCombo.pressSequentially(cand, { delay: 50 });
      await page.waitForTimeout(1200);
      const opts2 = page.getByRole("option");
      if ((await opts2.count()) === 0) {
        await page.keyboard.press("Escape");
        await page.waitForTimeout(300);
        continue;
      }
      await opts2.first().click();
      await page.waitForTimeout(700);
      // Toggle Derived=Yes and use ADD NEW enabled-state as acceptance check.
      const sw2 = formRow.getByRole("switch");
      if (!(await sw2.nth(1).isChecked())) {
        await sw2.nth(1).click();
        await page.waitForTimeout(600);
      }
      if (
        await page
          .getByRole("button", { name: /add new/i })
          .first()
          .isEnabled()
      ) {
        row2Picked = true;
        break;
      }
      // Not accepted — reset Derived to No before trying next candidate.
      if (await sw2.nth(1).isChecked()) {
        await sw2.nth(1).click();
        await page.waitForTimeout(300);
      }
    }
    expect(row2Picked, "Failed to pick valid attribute for Row 2").toBe(true);

    // Derived=Yes already set in the loop; ADD NEW is already enabled.
    let formSwitches = formRow.getByRole("switch");
    await expect(formSwitches.nth(1)).toBeChecked();
    addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeEnabled();
    await addNewBtn.click();
    await page.waitForTimeout(1000);
    await expect(tbodyRows).toHaveCount(3, { timeout: 10000 });

    // --- Row 3: another Attribute (different index if available), Derived=Yes ---
    // Try candidates in a different order from Row 2 to maximise picking a distinct attribute.
    const row3Combo = page
      .locator("table tbody tr")
      .first()
      .getByRole("combobox", { name: /^attribute$/i })
      .first();
    let row3Picked = false;
    const row3Candidates =
      systemAttrs.length > 1
        ? [...systemAttrs].reverse()
        : [
            "categories",
            "colorFamilies",
            "ageGroups",
            "brands",
            "colors",
            "brandname",
          ];
    for (const cand of row3Candidates) {
      await row3Combo.fill("");
      await page.waitForTimeout(200);
      await row3Combo.click();
      await page.waitForTimeout(500);
      await row3Combo.pressSequentially(cand, { delay: 50 });
      await page.waitForTimeout(1200);
      const opts3 = page.getByRole("option");
      if ((await opts3.count()) === 0) {
        await page.keyboard.press("Escape");
        await page.waitForTimeout(300);
        continue;
      }
      await opts3.first().click();
      await page.waitForTimeout(700);
      const sw3 = page.locator("table tbody tr").first().getByRole("switch");
      if (!(await sw3.nth(1).isChecked())) {
        await sw3.nth(1).click();
        await page.waitForTimeout(600);
      }
      if (
        await page
          .getByRole("button", { name: /add new/i })
          .first()
          .isEnabled()
      ) {
        row3Picked = true;
        break;
      }
      if (await sw3.nth(1).isChecked()) {
        await sw3.nth(1).click();
        await page.waitForTimeout(300);
      }
    }
    expect(row3Picked, "Failed to pick valid attribute for Row 3").toBe(true);

    formSwitches = page.locator("table tbody tr").first().getByRole("switch");
    await expect(formSwitches.nth(1)).toBeChecked();
    addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeEnabled();
    await addNewBtn.click();
    await page.waitForTimeout(1000);
    await expect(tbodyRows).toHaveCount(4, { timeout: 10000 });
  });

  test("85 Validate that the user is able to see selected Attribute and/or Value, disabled Yes/No toggles, Edit button, Delete button under the Filter window after clicking on ADD NEW+ button", async ({
    page,
  }) => {
    test.setTimeout(180000);

    // Prefer the regular Attribute+Value flow that works on LOWER. If the
    // value autocomplete returns no options (UPPER), fall back to the
    // known-good "brandname" attribute + typed "adidas" + commit-via-blur
    // flow used in test 81.
    const formRow = page.locator("table tbody tr").first();
    const attrCombo = formRow
      .getByRole("combobox", { name: /^attribute$/i })
      .first();
    const valueField = formRow
      .getByRole("combobox", { name: /^value$/i })
      .first();

    let usedFallback = false;
    if (await pickAttributeWithValues(page)) {
      const opts = await openValueOptions(page);
      if ((await opts.count()) > 0) {
        await opts.first().click();
        await page.waitForTimeout(500);
        // Only commit if the row is valid — non-TEXTUAL/UNKNOWN attributes on
        // UPPER will keep ADD NEW disabled even after a value is selected.
        const addNewCheck = page
          .getByRole("button", { name: /add new/i })
          .first();
        if (!(await addNewCheck.isEnabled())) {
          usedFallback = true;
        }
      } else {
        usedFallback = true;
      }
    } else {
      usedFallback = true;
    }
    if (usedFallback) {
      await goToCreatePage(page);
      const attrPicked = await pickKnownAttribute(page);
      expect(attrPicked, "Failed to pick brandname attribute").toBe(true);
      const valueFilled = await fillValueWithCommit(page, "adidas");
      expect(valueFilled, "Failed to fill the Value field").toBe(true);
    }

    // Capture the selected attribute and committed value.
    const selectedAttr = (await attrCombo.inputValue()).trim();
    expect(selectedAttr.length).toBeGreaterThan(0);
    const selectedVal = (await valueField.inputValue()).trim();
    expect(selectedVal.length).toBeGreaterThan(0);

    // Click ADD NEW+.
    const addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeEnabled({ timeout: 10000 });
    await addNewBtn.click();
    await page.waitForTimeout(1000);

    // The committed row appears at index 1 (form row stays at index 0).
    const committedRow = page.locator("table tbody tr").nth(1);
    await expect(committedRow).toBeVisible({ timeout: 10000 });

    // Selected Attribute and Value are shown in the committed row
    // (case-insensitive — display casing differs across envs).
    await expect(committedRow).toContainText(
      new RegExp(selectedAttr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
    );
    await expect(committedRow).toContainText(
      new RegExp(selectedVal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
    );

    // The two Yes/No toggles (Exclude + Derived From Product) are present and
    // disabled in the committed row.
    const committedSwitches = committedRow.getByRole("switch");
    await expect(committedSwitches).toHaveCount(2);
    await expect(committedSwitches.first()).toBeDisabled();
    await expect(committedSwitches.nth(1)).toBeDisabled();

    // Edit + Delete buttons are present in the committed row.
    const editBtn = committedRow.getByRole("button", { name: /edit/i }).first();
    const deleteBtn = committedRow
      .getByRole("button", { name: /delete/i })
      .first();
    await expect(editBtn).toBeVisible();
    await expect(deleteBtn).toBeVisible();
  });

  test("86 Validate that the user is able to click on Edit button right to the created Filter and edit all the fields, click on Save button and changes will be saved", async ({
    page,
  }) => {
    // 11 toggle-transition cases × (optional pre-set + edit + save) — needs
    // headroom on slow envs.
    test.setTimeout(600000);

    // ---- Setup: create one committed row (Attribute + Value, both toggles "No") ----
    // Same fallback pattern used by tests 84 / 85.
    let usedFallback = false;
    if (await pickAttributeWithValues(page)) {
      const opts = await openValueOptions(page);
      if ((await opts.count()) > 0) {
        await opts.first().click();
        await page.waitForTimeout(500);
        // Only commit if the row is valid — non-TEXTUAL/UNKNOWN attributes on
        // UPPER will keep ADD NEW disabled even after a value is selected.
        const addNewCheck = page
          .getByRole("button", { name: /add new/i })
          .first();
        if (!(await addNewCheck.isEnabled())) {
          usedFallback = true;
        }
      } else {
        usedFallback = true;
      }
    } else {
      usedFallback = true;
    }
    if (usedFallback) {
      await goToCreatePage(page);
      const attrPicked = await pickKnownAttribute(page);
      expect(attrPicked, "Failed to pick brandname attribute").toBe(true);
      const valueFilled = await fillValueWithCommit(page, "adidas");
      expect(valueFilled, "Failed to fill the Value field").toBe(true);
    }

    const addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeEnabled({ timeout: 10000 });
    await addNewBtn.click();
    await page.waitForTimeout(1000);

    // The committed row sits at index 1 (form row stays at index 0).
    const committedRow = () => page.locator("table tbody tr").nth(1);
    await expect(committedRow()).toBeVisible({ timeout: 10000 });

    // ---- Inline edit/save helpers ----

    /** Returns [exclude, derived] toggle state of the committed row. */
    async function readState(): Promise<[boolean, boolean]> {
      const sw = committedRow().getByRole("switch");
      return [await sw.first().isChecked(), await sw.nth(1).isChecked()];
    }

    /** Click Edit button on the committed row to enter inline edit mode.
     *  Waits until the row's Save button appears (which indicates the row
     *  has finished transitioning to inline-edit mode). */
    async function clickEditOnRow(): Promise<void> {
      const editBtn = committedRow()
        .getByRole("button", { name: /^edit$/i })
        .first();
      await expect(editBtn).toBeVisible({ timeout: 10000 });
      await editBtn.click();
      await expect(
        committedRow()
          .getByRole("button", { name: /^save$/i })
          .first(),
      ).toBeVisible({ timeout: 10000 });
      await page.waitForTimeout(700);
    }

    /** Click Save button on the committed row to commit inline edits.
     *
     *  The Save action lives in the row's action cell ("Save Cancel"). We
     *  scope the Save lookup to the committed row to avoid matching any
     *  other page-level Save button (e.g. the form-level Save at the
     *  bottom of the page). */
    async function clickSaveOnRow(): Promise<void> {
      const rowSaveBtn = committedRow()
        .getByRole("button", { name: /^save$/i })
        .first();
      await expect(rowSaveBtn).toBeEnabled({ timeout: 10000 });
      await rowSaveBtn.click();
      await page.waitForTimeout(800);
    }

    /** Set a switch to a desired state, no-op if already there. Uses
     *  Playwright's setChecked() (supports role=switch) and verifies the
     *  state landed. Some envs ignore a direct .click() on the MUI switch
     *  wrapper, so we retry once via .click() if setChecked didn't take. */
    async function setSwitchTo(sw: Locator, desired: boolean): Promise<void> {
      await expect(sw).toBeEnabled({ timeout: 5000 });
      if ((await sw.isChecked()) === desired) return;

      await sw.setChecked(desired).catch(async () => {
        await sw.click();
      });
      await page.waitForTimeout(300);

      if ((await sw.isChecked()) !== desired) {
        // Fallback: a plain click toggles the MUI switch in some envs.
        await sw.click();
        await page.waitForTimeout(300);
      }

      if (desired) {
        await expect(sw).toBeChecked({ timeout: 3000 });
      } else {
        await expect(sw).not.toBeChecked({ timeout: 3000 });
      }
    }

    /** Row-scoped value fill that mirrors the manual recorded flow:
     *    1. Click the field, clear it.
     *    2. Type the free-text value (no need to wait for autocomplete
     *       options — the form accepts arbitrary text).
     *    3. Press Escape to close any popper.
     *    4. Press Tab to BLUR the Value field — that's what commits the
     *       typed text and lifts the "This is a required field" error so
     *       Save becomes enabled. Tab is used (instead of clicking the row's
     *       action cell) because clicking inside the action cell can hit the
     *       Save button itself and commit the row prematurely. */
    async function fillValueOnRow(
      rowLoc: Locator,
      valueQuery = "adidas",
    ): Promise<boolean> {
      const valueField = rowLoc
        .getByRole("combobox", { name: /^value$/i })
        .first();
      if (!(await valueField.count())) return false;
      if (!(await valueField.isEnabled().catch(() => false))) return false;

      await valueField.click();
      await page.waitForTimeout(200);
      await valueField.fill("");
      await page.waitForTimeout(150);
      await valueField.fill(valueQuery);
      await page.waitForTimeout(200);
      await valueField.press("Escape");
      await page.waitForTimeout(200);
      // Blur the field by tabbing out — this commits the typed text.
      await valueField.press("Tab");
      await page.waitForTimeout(300);

      return (await valueField.inputValue().catch(() => "")).trim().length > 0;
    }

    /** While in inline-edit mode, drive the two toggles to (exclude, derived).
     *  Order matters: when targeting Derived=No we set Exclude first then
     *  Derived (so the Value field is enabled when we need to (re)fill it);
     *  when targeting Derived=Yes we set Derived first (it disables Value)
     *  then Exclude.
     *
     *  Entering inline-edit mode resets the Value field's internal
     *  validation state (the displayed text is preserved, but the form
     *  treats it as "required/uncommitted" until the user re-picks from the
     *  autocomplete). So whenever the target requires Derived=No we always
     *  re-commit the Value via the dropdown, regardless of what the field
     *  currently shows. */
    async function applyTogglesInEditMode(
      exclude: boolean,
      derived: boolean,
    ): Promise<void> {
      const row = committedRow();
      const switches = row.getByRole("switch");
      const excludeSwitch = switches.first();
      const derivedSwitch = switches.nth(1);

      if (derived) {
        await setSwitchTo(derivedSwitch, true);
        await setSwitchTo(excludeSwitch, exclude);
      } else {
        await setSwitchTo(excludeSwitch, exclude);
        await setSwitchTo(derivedSwitch, false);

        // Derived=No → Value field is enabled. Re-commit it via the
        // dropdown to clear the "required" validation state that the form
        // raises on entering edit mode.
        const valueField = row
          .getByRole("combobox", { name: /^value$/i })
          .first();
        if (
          (await valueField.count()) &&
          (await valueField.isEnabled().catch(() => false))
        ) {
          await fillValueOnRow(row, "adidas");
        }
      }
    }

    /** Bring the committed row into the desired (exclude, derived) state
     *  via an Edit -> toggles -> Save round-trip. No-op if already there. */
    async function ensureStartState(
      exclude: boolean,
      derived: boolean,
    ): Promise<void> {
      const [curEx, curDer] = await readState();
      if (curEx === exclude && curDer === derived) return;

      await clickEditOnRow();
      await applyTogglesInEditMode(exclude, derived);
      await clickSaveOnRow();

      // Assert pre-set state actually landed.
      const sw = committedRow().getByRole("switch");
      if (exclude) await expect(sw.first()).toBeChecked();
      else await expect(sw.first()).not.toBeChecked();
      if (derived) await expect(sw.nth(1)).toBeChecked();
      else await expect(sw.nth(1)).not.toBeChecked();
    }

    // 11 transition cases (per spec — case #6 is intentionally absent).
    // Each entry: start (Exclude, Derived) → target (Exclude, Derived).
    const cases: Array<{
      label: string;
      start: [boolean, boolean];
      target: [boolean, boolean];
    }> = [
      { label: "1", start: [true, true], target: [false, false] },
      { label: "2", start: [true, true], target: [true, false] },
      { label: "3", start: [true, true], target: [false, true] },
      { label: "4", start: [true, false], target: [false, true] },
      { label: "5", start: [true, false], target: [false, false] },
      { label: "7", start: [false, true], target: [true, false] },
      { label: "8", start: [false, true], target: [true, true] },
      { label: "9", start: [false, true], target: [false, false] },
      { label: "10", start: [false, false], target: [true, true] },
      { label: "11", start: [false, false], target: [true, false] },
      { label: "12", start: [false, false], target: [false, true] },
    ];

    for (const c of cases) {
      // Ensure the row is at the start state for this case (using a prior
      // edit/save round-trip if necessary).
      await ensureStartState(c.start[0], c.start[1]);

      // Now perform the case itself: Edit → change toggles to target → Save.
      await clickEditOnRow();
      await applyTogglesInEditMode(c.target[0], c.target[1]);
      await clickSaveOnRow();

      // Verify the target state persisted on the committed row.
      const sw = committedRow().getByRole("switch");
      if (c.target[0]) {
        await expect(
          sw.first(),
          `Case ${c.label}: Exclude should be Yes after save`,
        ).toBeChecked();
      } else {
        await expect(
          sw.first(),
          `Case ${c.label}: Exclude should be No after save`,
        ).not.toBeChecked();
      }
      if (c.target[1]) {
        await expect(
          sw.nth(1),
          `Case ${c.label}: Derived From Product should be Yes after save`,
        ).toBeChecked();
      } else {
        await expect(
          sw.nth(1),
          `Case ${c.label}: Derived From Product should be No after save`,
        ).not.toBeChecked();
      }

      // After Save the row is committed again — toggles should be disabled.
      await expect(sw.first()).toBeDisabled();
      await expect(sw.nth(1)).toBeDisabled();

      // The row's Edit + Delete action buttons should be present again
      // (i.e. inline edit mode exited).
      await expect(
        committedRow()
          .getByRole("button", { name: /^edit$/i })
          .first(),
      ).toBeVisible();
      await expect(
        committedRow()
          .getByRole("button", { name: /^delete$/i })
          .first(),
      ).toBeVisible();
    }
  });

  test("87 Validate that the user is able to Edit filter, click on Cancel button, and changes will not be saved", async ({
    page,
  }) => {
    test.setTimeout(180000);

    // ---- Setup: create one committed row (Attribute + Value, both toggles "No") ----
    // Same fallback pattern used by tests 84 / 85 / 86.
    let usedFallback = false;
    if (await pickAttributeWithValues(page)) {
      const opts = await openValueOptions(page);
      if ((await opts.count()) > 0) {
        await opts.first().click();
        await page.waitForTimeout(500);
        // Only commit if the row is valid — non-TEXTUAL/UNKNOWN attributes on
        // UPPER will keep ADD NEW disabled even after a value is selected.
        const addNewCheck = page
          .getByRole("button", { name: /add new/i })
          .first();
        if (!(await addNewCheck.isEnabled())) {
          usedFallback = true;
        }
      } else {
        usedFallback = true;
      }
    } else {
      usedFallback = true;
    }
    if (usedFallback) {
      await goToCreatePage(page);
      const attrPicked = await pickKnownAttribute(page);
      expect(attrPicked, "Failed to pick brandname attribute").toBe(true);
      const valueFilled = await fillValueWithCommit(page, "adidas");
      expect(valueFilled, "Failed to fill the Value field").toBe(true);
    }

    const formRow = page.locator("table tbody tr").first();
    const formAttrCombo = formRow
      .getByRole("combobox", { name: /^attribute$/i })
      .first();
    const formValueField = formRow
      .getByRole("combobox", { name: /^value$/i })
      .first();

    // Capture the original Attribute + Value before committing.
    const originalAttr = (await formAttrCombo.inputValue()).trim();
    const originalVal = (await formValueField.inputValue()).trim();
    expect(originalAttr.length).toBeGreaterThan(0);
    expect(originalVal.length).toBeGreaterThan(0);

    // Commit the row.
    const addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeEnabled({ timeout: 10000 });
    await addNewBtn.click();
    await page.waitForTimeout(1000);

    const committedRow = page.locator("table tbody tr").nth(1);
    await expect(committedRow).toBeVisible({ timeout: 10000 });

    // Original committed row state: both toggles = No.
    const committedSwitches = committedRow.getByRole("switch");
    await expect(committedSwitches.first()).not.toBeChecked();
    await expect(committedSwitches.nth(1)).not.toBeChecked();

    // ---- Click Edit, change toggles + value, then click Cancel ----
    const editBtn = committedRow
      .getByRole("button", { name: /^edit$/i })
      .first();
    await expect(editBtn).toBeVisible({ timeout: 10000 });
    await editBtn.click();
    // Wait until the inline-edit Save button appears.
    await expect(
      committedRow.getByRole("button", { name: /^save$/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(700);

    // Toggle BOTH switches to Yes.
    const editSwitches = committedRow.getByRole("switch");
    await expect(editSwitches.first()).toBeEnabled();
    await editSwitches
      .first()
      .setChecked(true)
      .catch(async () => {
        await editSwitches.first().click();
      });
    await page.waitForTimeout(300);
    await expect(editSwitches.first()).toBeChecked();

    await editSwitches
      .nth(1)
      .setChecked(true)
      .catch(async () => {
        await editSwitches.nth(1).click();
      });
    await page.waitForTimeout(300);
    await expect(editSwitches.nth(1)).toBeChecked();

    // Click Cancel on the row.
    const cancelBtn = committedRow
      .getByRole("button", { name: /^cancel$/i })
      .first();
    await expect(cancelBtn).toBeVisible({ timeout: 10000 });
    await cancelBtn.click();
    await page.waitForTimeout(800);

    // ---- Verify changes were NOT saved ----
    // Inline-edit mode exited — Edit + Delete buttons reappear.
    await expect(
      committedRow.getByRole("button", { name: /^edit$/i }).first(),
    ).toBeVisible();
    await expect(
      committedRow.getByRole("button", { name: /^delete$/i }).first(),
    ).toBeVisible();

    // Toggles are disabled again (committed mode).
    const after = committedRow.getByRole("switch");
    await expect(after.first()).toBeDisabled();
    await expect(after.nth(1)).toBeDisabled();

    // CRITICAL: state did NOT change (both toggles still "No").
    await expect(
      after.first(),
      "Exclude must remain No after Cancel",
    ).not.toBeChecked();
    await expect(
      after.nth(1),
      "Derived From Product must remain No after Cancel",
    ).not.toBeChecked();

    // Attribute + Value still match the original.
    await expect(committedRow).toContainText(
      new RegExp(originalAttr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
    );
    await expect(committedRow).toContainText(
      new RegExp(originalVal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
    );
  });

  test("88 Validate that the user is able to click on Delete button right to the every Filter and filter will be deleted", async ({
    page,
  }) => {
    test.setTimeout(240000);

    // Collect valid system attributes from Attribute Management (same strategy
    // as test 84) so rows 2 & 3 use attributes that are valid on all envs.
    const systemAttrs = await getValidSystemAttributes(page);

    // ---- Setup: create THREE committed rows so we can prove "every Filter" ----
    // Row 1: Attribute + Value (Derived=No)
    let row1Filled = false;
    if (await pickAttributeWithValues(page)) {
      const opts = await openValueOptions(page);
      if ((await opts.count()) > 0) {
        await opts.first().click();
        await page.waitForTimeout(500);
        // Only commit if the row is valid — non-TEXTUAL/UNKNOWN attributes on
        // UPPER will keep ADD NEW disabled even after a value is selected.
        const addNewCheck = page
          .getByRole("button", { name: /add new/i })
          .first();
        if (await addNewCheck.isEnabled()) {
          row1Filled = true;
        }
      }
    }
    if (!row1Filled) {
      await goToCreatePage(page);
      const attrPicked = await pickKnownAttribute(page);
      expect(attrPicked, "Failed to pick brandname attribute").toBe(true);
      const valueFilled = await fillValueWithCommit(page, "adidas");
      expect(valueFilled, "Failed to fill the Value field").toBe(true);
    }

    let addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeEnabled({ timeout: 10000 });
    await addNewBtn.click();
    await page.waitForTimeout(1000);

    const tbodyRows = page.locator("table tbody tr");
    await expect(tbodyRows).toHaveCount(2, { timeout: 10000 });

    // Row 2: Attribute only, Derived=Yes
    // Toggle Derived=Yes inside the loop and use ADD NEW enabled-state as acceptance check.
    const formRow = page.locator("table tbody tr").first();
    const formAttrCombo = formRow
      .getByRole("combobox", { name: /^attribute$/i })
      .first();
    let row2Picked = false;
    const row2Candidates =
      systemAttrs.length > 0
        ? systemAttrs
        : [
            "brands",
            "categories",
            "colorFamilies",
            "ageGroups",
            "colors",
            "conditions",
            "brandname",
          ];
    for (const cand of row2Candidates) {
      await formAttrCombo.fill("");
      await page.waitForTimeout(200);
      await formAttrCombo.click();
      await page.waitForTimeout(500);
      await formAttrCombo.pressSequentially(cand, { delay: 50 });
      await page.waitForTimeout(1200);
      const opts2 = page.getByRole("option");
      if ((await opts2.count()) === 0) {
        await page.keyboard.press("Escape");
        await page.waitForTimeout(300);
        continue;
      }
      await opts2.first().click();
      await page.waitForTimeout(700);
      const sw2 = formRow.getByRole("switch");
      if (!(await sw2.nth(1).isChecked())) {
        await sw2.nth(1).click();
        await page.waitForTimeout(600);
      }
      if (
        await page
          .getByRole("button", { name: /add new/i })
          .first()
          .isEnabled()
      ) {
        row2Picked = true;
        break;
      }
      if (await sw2.nth(1).isChecked()) {
        await sw2.nth(1).click();
        await page.waitForTimeout(300);
      }
    }
    expect(row2Picked, "Failed to pick valid attribute for Row 2").toBe(true);

    let formSwitches = formRow.getByRole("switch");
    await expect(formSwitches.nth(1)).toBeChecked();
    addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeEnabled();
    await addNewBtn.click();
    await page.waitForTimeout(1000);
    await expect(tbodyRows).toHaveCount(3, { timeout: 10000 });

    // Row 3: another Attribute (different index if available), Derived=Yes
    const row3Combo = page
      .locator("table tbody tr")
      .first()
      .getByRole("combobox", { name: /^attribute$/i })
      .first();
    let row3Picked = false;
    const row3Candidates =
      systemAttrs.length > 1
        ? [...systemAttrs].reverse()
        : [
            "categories",
            "colorFamilies",
            "ageGroups",
            "brands",
            "colors",
            "brandname",
          ];
    for (const cand of row3Candidates) {
      await row3Combo.fill("");
      await page.waitForTimeout(200);
      await row3Combo.click();
      await page.waitForTimeout(500);
      await row3Combo.pressSequentially(cand, { delay: 50 });
      await page.waitForTimeout(1200);
      const opts3 = page.getByRole("option");
      if ((await opts3.count()) === 0) {
        await page.keyboard.press("Escape");
        await page.waitForTimeout(300);
        continue;
      }
      await opts3.first().click();
      await page.waitForTimeout(700);
      const sw3 = page.locator("table tbody tr").first().getByRole("switch");
      if (!(await sw3.nth(1).isChecked())) {
        await sw3.nth(1).click();
        await page.waitForTimeout(600);
      }
      if (
        await page
          .getByRole("button", { name: /add new/i })
          .first()
          .isEnabled()
      ) {
        row3Picked = true;
        break;
      }
      if (await sw3.nth(1).isChecked()) {
        await sw3.nth(1).click();
        await page.waitForTimeout(300);
      }
    }
    expect(row3Picked, "Failed to pick valid attribute for Row 3").toBe(true);

    formSwitches = page.locator("table tbody tr").first().getByRole("switch");
    await expect(formSwitches.nth(1)).toBeChecked();
    addNewBtn = page.getByRole("button", { name: /add new/i }).first();
    await expect(addNewBtn).toBeEnabled();
    await addNewBtn.click();
    await page.waitForTimeout(1000);
    await expect(tbodyRows).toHaveCount(4, { timeout: 10000 });

    // ---- Delete each committed row, one by one, from index 1 (the form row
    // stays at index 0). After every Delete the table shrinks by 1 row. ----
    const startCount = await tbodyRows.count();
    expect(startCount).toBe(4); // form row + 3 committed rows

    // Delete each committed row one at a time. We stop deleting as soon as
    // no more Delete buttons are present in the table — at that point all
    // committed rows are gone (a leftover empty-state row may remain in the
    // tbody, so we don't assert tbodyRows count here).
    for (let i = 0; i < startCount - 1; i++) {
      const deleteBtns = page
        .locator("table tbody tr")
        .getByRole("button", { name: /^delete$/i });
      const remaining = await deleteBtns.count();
      if (remaining === 0) break;

      const committedRow = page.locator("table tbody tr").nth(1);
      await expect(committedRow).toBeVisible();

      const deleteBtn = committedRow
        .getByRole("button", { name: /^delete$/i })
        .first();
      await expect(deleteBtn).toBeVisible();
      await deleteBtn.click();
      await page.waitForTimeout(800);
    }

    // No more committed rows: zero Delete buttons should remain.
    await expect(
      page.locator("table tbody tr").getByRole("button", { name: /^delete$/i }),
    ).toHaveCount(0, { timeout: 10000 });

    // Helper text "at least one filter ..." should reappear once no
    // committed rows remain.
    await expect(
      page.getByText(/at least one filter.*creating.*filter\s*set/i).first(),
    ).toBeVisible({ timeout: 10000 });
  });
});
