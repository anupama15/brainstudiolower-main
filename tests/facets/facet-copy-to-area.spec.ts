import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Opens the Facets list page for the active env's collection/area.
 *  The Facets page lives under /merchandising/navigations/{collection}/{area}. */
async function goToFacets(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/navigations/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});

  // Check if the correct area is already selected; if not, select it
  const pageContent = await page.content();
  if (!pageContent.includes(area)) {
    const areaDropdown = page
      .locator(
        '[data-testid="area-select"], [aria-label*="area" i], [aria-label*="Area" i]',
      )
      .first();
    await areaDropdown.click();
    await page.waitForTimeout(500);

    const searchInput = page.locator('input[placeholder="Search"]').last();
    await searchInput.fill(area);
    await page.waitForTimeout(500);

    await page.getByRole("option", { name: new RegExp(area, "i") }).click();
    await page.waitForLoadState("networkidle").catch(() => {});

    await page
      .locator('button:has-text("APPLY"):not([disabled])')
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
  }
  await page.waitForTimeout(1500);
}

/** Returns the property names already used by existing facets (text before " ("). */
async function getUsedPropertyNames(page: Page): Promise<string[]> {
  const rows = page.locator('[role="grid"] [role="rowgroup"] [role="row"]');
  const count = await rows.count();
  const used: string[] = [];
  for (let i = 0; i < count; i++) {
    const cells = rows.nth(i).locator('[role="gridcell"]');
    if ((await cells.count()) < 3) continue;
    const cell = (await cells.nth(3).innerText()).trim();
    const prop = cell.split(" (")[0].trim();
    if (prop) used.push(prop);
  }
  return used;
}

/** Creates one facet with a distinct (unused) property name. */
async function createFacet(page: Page) {
  const usedProps = await getUsedPropertyNames(page);

  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);

  const propInput = page.locator('input[type="text"]').first();
  await propInput.click();
  await page.waitForTimeout(1000);

  const options = page.getByRole("option");
  await expect(options.first()).toBeVisible({ timeout: 10000 });
  const optionCount = await options.count();
  let chosenProp = "";
  for (let i = 0; i < optionCount; i++) {
    const prop = (await options.nth(i).innerText()).split(" (")[0].trim();
    if (prop && !usedProps.includes(prop)) {
      await options.nth(i).click();
      chosenProp = prop;
      break;
    }
  }
  expect(chosenProp, "an unused property name should be available").not.toBe(
    "",
  );

  await page.locator('input[name="name"]').fill(`cc-facet-${Date.now()}`);
  await page.getByRole("button", { name: "CREATE" }).click();
  await expect(page).not.toHaveURL(/_create/, { timeout: 30000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Guarantees at least one facet exists, creating one if the list is empty. */
async function ensureFacetExists(page: Page) {
  const isEmpty = await page
    .getByText("No data available")
    .first()
    .isVisible()
    .catch(() => false);
  if (isEmpty) {
    await createFacet(page);
    await goToFacets(page);
  }
}

/** First facet row. */
function firstRow(page: Page): Locator {
  return page.locator('[role="grid"] [role="rowgroup"] [role="row"]').first();
}

/** Display Name (text inside parentheses) of the first facet. */
async function firstFacetDisplayName(page: Page): Promise<string> {
  const cell = (
    await firstRow(page).locator('[role="gridcell"]').nth(3).innerText()
  ).trim();
  return cell.match(/\(([^)]+)\)/)?.[1] ?? cell;
}

/** Ensures the first facet's "Copyable to other areas" checkbox (col 6) is ON. */
async function ensureFirstFacetCopyable(page: Page) {
  const cb = firstRow(page)
    .locator('[role="gridcell"]')
    .nth(7)
    .getByRole("switch");
  if (!(await cb.isChecked())) {
    await cb.click();
    await expect(
      page.getByText('Task "Update facet" completed!').first(),
    ).toBeVisible({ timeout: 20000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);
  }
}

/** The "Copy to Area" dialog. */
function copyDialog(page: Page): Locator {
  return page
    .getByRole("dialog")
    .filter({ has: page.getByRole("heading", { name: /copy to area/i }) });
}

/** The overwrite "Confirmation" dialog. */
function confirmationDialog(page: Page): Locator {
  return page
    .getByRole("dialog")
    .filter({ hasText: /would you like to overwrite it/i });
}

/** Opens the first facet's "..." menu and clicks "Copy to Area". Returns the dialog. */
async function openCopyDialog(page: Page): Promise<Locator> {
  await ensureFirstFacetCopyable(page);
  const row = firstRow(page);
  await row.hover();
  await page.waitForTimeout(300);
  await row.getByRole("button").last().click();
  await page.waitForTimeout(400);
  await page.getByRole("menuitem", { name: /copy to area/i }).click();
  const dialog = copyDialog(page);
  await dialog.waitFor({ state: "visible", timeout: 5000 });
  return dialog;
}

/** Opens the Select Area dropdown and selects the first (alphabetically first)
 *  area. Returns the selected area name. */
async function selectFirstArea(page: Page, dialog: Locator): Promise<string> {
  await dialog.getByRole("combobox").click();
  await page.waitForTimeout(600);
  const firstOption = page.getByRole("option").first();
  await expect(firstOption).toBeVisible({ timeout: 5000 });
  const areaName = (await firstOption.innerText()).trim();
  await firstOption.click();
  await page.waitForTimeout(400);
  return areaName;
}

/** Copies the first facet to the given target area, completing any overwrite
 *  confirmation, so that the facet definitely exists in the target afterwards. */
async function copyFacetToFirstArea(page: Page): Promise<string> {
  const dialog = await openCopyDialog(page);
  const area = await selectFirstArea(page, dialog);
  await dialog.getByRole("button", { name: /^copy$/i }).click();
  await page.waitForTimeout(1500);

  const confirm = confirmationDialog(page);
  if (await confirm.count()) {
    await confirm.getByRole("button", { name: /^ok$/i }).click();
  }
  await expect(
    page.getByText(`Task "Copy facet to ${area}" completed!`).first(),
  ).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
  return area;
}

test.describe("Facet Copy to Area", () => {
  test.setTimeout(150000);

  test.beforeEach(async ({ page }) => {
    await goToFacets(page);
    await ensureFacetExists(page);
  });

  test('23[CC] Validate that the user is able to see Copy to Area btn after clicking on "..." if Copyable to other areas checkbox is turned ON', async ({
    page,
  }) => {
    await ensureFirstFacetCopyable(page);
    const row = firstRow(page);
    await row.hover();
    await row.getByRole("button").last().click();
    await expect(
      page.getByRole("menuitem", { name: /copy to area/i }),
    ).toBeVisible({ timeout: 10000 });
    await page.keyboard.press("Escape");
  });

  test("24[CC] Validate that the Copy to Area pop-up window appears after clicking on Copy to Area btn", async ({
    page,
  }) => {
    const dialog = await openCopyDialog(page);
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: /copy to area/i }),
    ).toBeVisible();
  });

  test("25[CC] Validate that the Copy to Area pop-up window has all components", async ({
    page,
  }) => {
    const dialog = await openCopyDialog(page);
    const displayName = await firstFacetDisplayName(page);

    // 1. "Copy to Area" text (heading)
    await expect(
      dialog.getByRole("heading", { name: /copy to area/i }),
    ).toBeVisible();
    // 2. "Copy [facet name] to:" text
    await expect(dialog.getByText(`Copy ${displayName} to:`)).toBeVisible();
    // 3. Drop-down with "Select Area" mask
    await expect(dialog.getByRole("combobox")).toBeVisible();
    await expect(dialog.getByText(/select area/i)).toBeVisible();
    // 4. COPY button
    await expect(dialog.getByRole("button", { name: /^copy$/i })).toBeVisible();
    // 5. CANCEL button
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }),
    ).toBeVisible();
  });

  test('26[CC] Validate that the user is able to see the alphabetically sorted list of Areas after clicking on "Select Area" drop-down', async ({
    page,
  }) => {
    const dialog = await openCopyDialog(page);
    await dialog.getByRole("combobox").click();
    await page.waitForTimeout(600);

    const optionTexts = (await page.getByRole("option").allInnerTexts()).map(
      (t) => t.trim(),
    );
    expect(optionTexts.length).toBeGreaterThan(0);

    const sorted = [...optionTexts].sort((a, b) =>
      a.toLowerCase().localeCompare(b.toLowerCase()),
    );
    expect(optionTexts).toEqual(sorted);
  });

  test('27[CC] Validate that the user is able to select an Area after clicking on "Select Area" drop-down', async ({
    page,
  }) => {
    const dialog = await openCopyDialog(page);
    const area = await selectFirstArea(page, dialog);
    expect(area.length).toBeGreaterThan(0);
    // Once an area is selected the COPY button becomes enabled
    await expect(dialog.getByRole("button", { name: /^copy$/i })).toBeEnabled();
  });

  test('28[CC] Validate that the user is able to see selected Area at "Select Area" drop-down', async ({
    page,
  }) => {
    const dialog = await openCopyDialog(page);
    const area = await selectFirstArea(page, dialog);
    // The chosen area is now displayed in the dropdown
    await expect(dialog.getByRole("combobox")).toContainText(area);
  });

  test("29[CC] Validate that the user is able to click CANCEL btn to close that pop-up window", async ({
    page,
  }) => {
    const dialog = await openCopyDialog(page);
    await dialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(dialog).toBeHidden({ timeout: 5000 });
  });

  test("30[CC] Validate that the user is able to click on COPY btn after selecting Area", async ({
    page,
  }) => {
    const dialog = await openCopyDialog(page);
    await selectFirstArea(page, dialog);
    const copyBtn = dialog.getByRole("button", { name: /^copy$/i });
    await expect(copyBtn).toBeEnabled();
    await copyBtn.click();

    // The copy proceeds: either a success toast or the overwrite confirmation appears
    await expect
      .poll(
        async () =>
          (await confirmationDialog(page).count()) > 0 ||
          (await page.getByText(/Task "Copy facet to .+" completed!/).count()) >
            0,
        { timeout: 20000 },
      )
      .toBe(true);

    // Dismiss the confirmation if it appeared (don't overwrite here)
    const confirm = confirmationDialog(page);
    if (await confirm.count()) {
      await confirm.getByRole("button", { name: /^cancel$/i }).click();
    }
  });

  test("31[CC] Validate that the user is able to see disabled COPY btn if Area is not selected", async ({
    page,
  }) => {
    const dialog = await openCopyDialog(page);
    // No area selected yet — COPY must be disabled
    await expect(
      dialog.getByRole("button", { name: /^copy$/i }),
    ).toBeDisabled();
  });

  test('32[CC] Validate that the user is able to see Task "Copy facet to [area name]" completed! message after successful copy', async ({
    page,
  }) => {
    const dialog = await openCopyDialog(page);
    const area = await selectFirstArea(page, dialog);
    await dialog.getByRole("button", { name: /^copy$/i }).click();
    await page.waitForTimeout(1200);

    // If the facet already exists in the target area, confirm the overwrite
    const confirm = confirmationDialog(page);
    if (await confirm.count()) {
      await confirm.getByRole("button", { name: /^ok$/i }).click();
    }

    await expect(
      page.getByText(`Task "Copy facet to ${area}" completed!`).first(),
    ).toBeVisible({ timeout: 20000 });
  });

  test("33[CC] Validate that the user can see the overwrite Confirmation pop-up with OK and CANCEL buttons", async ({
    page,
  }) => {
    const displayName = await firstFacetDisplayName(page);

    // Make sure the facet already exists in the target area
    await copyFacetToFirstArea(page);

    // Copy it again to the same area — the overwrite confirmation must appear
    const dialog = await openCopyDialog(page);
    await selectFirstArea(page, dialog);
    await dialog.getByRole("button", { name: /^copy$/i }).click();

    const confirm = confirmationDialog(page);
    await expect(confirm).toBeVisible({ timeout: 10000 });
    await expect(confirm.getByText(/^Confirmation$/)).toBeVisible();
    await expect(
      confirm.getByText(
        `A facet with the name ${displayName} exists. Would you like to overwrite it?`,
      ),
    ).toBeVisible();
    await expect(confirm.getByRole("button", { name: /^ok$/i })).toBeVisible();
    await expect(
      confirm.getByRole("button", { name: /^cancel$/i }),
    ).toBeVisible();

    // Cleanup — dismiss
    await confirm.getByRole("button", { name: /^cancel$/i }).click();
  });

  test("34[CC] Validate that the user is able to click OK to overwrite the facet", async ({
    page,
  }) => {
    // Ensure the facet exists in target, then copy again to trigger overwrite
    const area = await copyFacetToFirstArea(page);

    const dialog = await openCopyDialog(page);
    await selectFirstArea(page, dialog);
    await dialog.getByRole("button", { name: /^copy$/i }).click();

    const confirm = confirmationDialog(page);
    await expect(confirm).toBeVisible({ timeout: 10000 });

    // Click OK — the facet is overwritten and the success toast appears
    await confirm.getByRole("button", { name: /^ok$/i }).click();
    await expect(
      page.getByText(`Task "Copy facet to ${area}" completed!`).first(),
    ).toBeVisible({ timeout: 20000 });
  });

  test("35[CC] Validate that the user is able to click CANCEL on the Confirmation so the facet is NOT overwritten", async ({
    page,
  }) => {
    // Ensure the facet exists in target, then copy again to trigger overwrite
    await copyFacetToFirstArea(page);

    const dialog = await openCopyDialog(page);
    await selectFirstArea(page, dialog);
    await dialog.getByRole("button", { name: /^copy$/i }).click();

    const confirm = confirmationDialog(page);
    await expect(confirm).toBeVisible({ timeout: 10000 });

    // Click CANCEL — the copy is aborted (no success toast, confirmation closes)
    await confirm.getByRole("button", { name: /^cancel$/i }).click();
    await expect(confirm).toBeHidden({ timeout: 5000 });
    await expect(
      page.getByText(/Task "Copy facet to .+" completed!/),
    ).toHaveCount(0, { timeout: 3000 });
  });
});
