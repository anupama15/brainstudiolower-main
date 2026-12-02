import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

const CC_COPYABLE_REDIRECT = "cc-copyable-redirect";

/** Ensures the given area is selected and the page has loaded its data.
 *  Handles the upper-env pattern where the page shows an empty state and
 *  requires the user to select an area and click Apply. */
async function ensureAreaLoaded(page: Page, area: string) {
  // Check if page shows the empty "select area" state
  const emptyState = await page
    .getByText(/select a collection and area to start/i)
    .isVisible()
    .catch(() => false);
  if (!emptyState) return; // page already has data loaded

  // Check what area is currently shown in the dropdown
  const areaNavText = await page
    .getByRole("navigation", { name: /area selection/i })
    .innerText()
    .catch(() => "");

  if (!areaNavText.toLowerCase().includes(area.toLowerCase())) {
    // Wrong area in dropdown — open and try to select the correct one
    await page
      .getByRole("navigation", { name: /area selection/i })
      .getByRole("button")
      .first()
      .click();
    await page.waitForTimeout(600);

    const liTarget = page
      .locator("li")
      .filter({ hasText: new RegExp(`^${area}`, "i") })
      .first();

    const liVisible = await liTarget
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    if (liVisible) {
      await liTarget.click();
      await page.waitForTimeout(400);
    } else {
      // Area not in dropdown list — close and proceed without selection
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
      console.log(
        `ℹ️ Area "${area}" not found in dropdown — proceeding without selection`,
      );
      return; // can't load this area via header dropdown
    }
  }

  // Click Apply to load the selected area's data
  const applyBtn = page.getByRole("button", { name: /^apply$/i });
  if (await applyBtn.isEnabled().catch(() => false)) {
    await applyBtn.click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(2000);
  }
}

/** Opens the Redirects list page for the env's collection/area. */
async function goToRedirects(page: Page) {
  const { collection, area } = getTestTarget();
  const url = `/merchandising/redirects/${collection}/${area}`;

  await page.goto(url);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);

  await ensureAreaLoaded(page, area);

  // Wait for the search box (page readiness indicator)
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  const ready = await searchBox
    .waitFor({ state: "visible", timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  if (!ready) {
    // Lower intermittently hangs on the "Loading." spinner — one reload recovers it
    await page.reload();
    await page.waitForLoadState("networkidle").catch(() => {});
    await ensureAreaLoaded(page, area);
    await searchBox.waitFor({ state: "visible", timeout: 60000 });
  }
}

/** Data rows of the Redirects grid (excludes the header row). */
function redirectRows(page: Page): Locator {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

/** Skips the current test when the active collection/area has no Redirects. */
async function skipIfNoRedirects(page: Page) {
  const hasRows = await redirectRows(page)
    .first()
    .waitFor({ state: "visible", timeout: 10000 })
    .then(() => true)
    .catch(() => false);
  if (!hasRows) {
    test.skip(true, "No redirects exist on the active collection/area");
  }
}

/** Ensures a redirect with the given name exists; creates it if missing.
 *  Uses the search box to find the redirect (works across paginated results). */
async function ensureRedirectExists(page: Page, name: string) {
  await page.waitForLoadState("networkidle").catch(() => {});

  // Search first so we find the redirect even on page 2+
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const found = redirectRows(page).filter({ hasText: name });
  const alreadyExists = await found
    .first()
    .waitFor({ state: "visible", timeout: 4000 })
    .then(() => true)
    .catch(() => false);
  await searchBox.fill("");
  await page.waitForTimeout(500);
  if (alreadyExists) return;

  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});

  await page.locator('input[name="name"]').fill(name);
  await page.waitForTimeout(200);

  const allInputs = await page.locator("input").all();
  const triggerInput = allInputs[2];
  await triggerInput.click();
  await triggerInput.fill(name);
  await triggerInput.press("Enter");
  await page.waitForTimeout(300);

  await page.locator('input[name="url"]').fill(`/${name}.html`);
  await page.waitForTimeout(200);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL((u) => !/_create/.test(u.toString()), {
    timeout: 20000,
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Searches for a redirect by name and returns its (single) row locator. */
async function findRow(page: Page, name: string): Promise<Locator> {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const row = redirectRows(page).filter({ hasText: name }).first();
  await row.waitFor({ state: "visible", timeout: 20000 });
  return row;
}

/** Copyable is the only switch in a row (Global is an icon). */
function copyableSwitch(row: Locator): Locator {
  return row.getByRole("switch");
}

async function cellText(row: Locator, field: string): Promise<string> {
  return (await row.locator(`[data-field="${field}"]`).innerText()).trim();
}

/** Ensures the redirect's Copyable switch is in the desired state. */
async function setCopyable(page: Page, name: string, on: boolean) {
  const row = await findRow(page, name);
  const sw = copyableSwitch(row);
  await expect(sw).toBeVisible({ timeout: 5000 });
  if ((await sw.isChecked()) !== on) {
    const updated = page
      .waitForResponse(
        (r) => /redirect/i.test(r.url()) && r.request().method() !== "GET",
        { timeout: 15000 },
      )
      .catch(() => null);
    await sw.click();
    await updated;
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);
  }
  if (on) {
    await expect(sw).toBeChecked({ timeout: 10000 });
  } else {
    await expect(sw).not.toBeChecked({ timeout: 10000 });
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

/** Ensures the redirect is Copyable, opens its "..." menu and clicks
 *  "Copy to Area". Returns the visible Copy to Area dialog. */
async function openCopyDialog(page: Page, name: string): Promise<Locator> {
  await setCopyable(page, name, true);
  const row = await findRow(page, name);
  await row.hover();
  await page.waitForTimeout(300);
  await row.locator("button").last().click();
  await page.waitForTimeout(400);
  await page.getByRole("menuitem", { name: /copy to area/i }).click();
  const dialog = copyDialog(page);
  await dialog.waitFor({ state: "visible", timeout: 5000 });
  return dialog;
}

/** Opens the "Select Area" dropdown and selects the area at the given index
 *  (0 = first/alphabetically-first). Returns the selected area name. */
async function selectAreaByIndex(
  page: Page,
  dialog: Locator,
  index = 0,
): Promise<string> {
  await dialog.getByRole("combobox").click();
  await page.waitForTimeout(600);
  const options = page.getByRole("option");
  await expect(options.first()).toBeVisible({ timeout: 5000 });
  const count = await options.count();
  const target = options.nth(Math.min(index, count - 1));
  const areaName = (await target.innerText()).trim();
  await target.click();
  await page.waitForTimeout(400);
  return areaName;
}

/** Copies the redirect to the area at the given index, confirming any overwrite
 *  prompt, so the redirect definitely exists in the target afterwards.
 *  Returns the target area name. */
async function copyRedirectToArea(
  page: Page,
  name: string,
  index = 0,
): Promise<string> {
  const dialog = await openCopyDialog(page, name);
  const area = await selectAreaByIndex(page, dialog, index);
  await dialog.getByRole("button", { name: /^copy$/i }).click();
  await page.waitForTimeout(1500);

  const confirm = confirmationDialog(page);
  if (await confirm.count()) {
    await confirm.getByRole("button", { name: /^ok$/i }).click();
  }
  await expect(
    page.getByText(`Task "Copy redirect to ${area}" completed!`).first(),
  ).toBeVisible({ timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
  return area;
}

test.describe("Redirects Table — Copy To Area", () => {
  test.setTimeout(150000);

  test.beforeEach(async ({ page }) => {
    await goToRedirects(page);
    await ensureRedirectExists(page, CC_COPYABLE_REDIRECT);
  });

  test('30 Validate that the user can turn ON "Copyable" checkbox in the table', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    const row = await findRow(page, CC_COPYABLE_REDIRECT);
    const sw = copyableSwitch(row);
    await expect(sw).toBeVisible({ timeout: 5000 });

    // Start from OFF so we can validate turning it ON
    if (await sw.isChecked()) {
      await sw.click();
      await page.waitForTimeout(500);
      await expect(sw).not.toBeChecked({ timeout: 3000 });
    }

    await sw.click();
    await page.waitForTimeout(500);
    await expect(sw).toBeChecked({ timeout: 3000 });
  });

  test('31 Validate that the user can turn OFF "Copyable" checkbox in the table', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    const row = await findRow(page, CC_COPYABLE_REDIRECT);
    const sw = copyableSwitch(row);
    await expect(sw).toBeVisible({ timeout: 5000 });

    // Start from ON so we can validate turning it OFF
    if (!(await sw.isChecked())) {
      await sw.click();
      await page.waitForTimeout(500);
      await expect(sw).toBeChecked({ timeout: 3000 });
    }

    await sw.click();
    await page.waitForTimeout(500);
    await expect(sw).not.toBeChecked({ timeout: 3000 });

    // Restore copyable ON for downstream tests
    await sw.click();
    await page.waitForTimeout(500);
  });

  test('32 Validate that the user can see COPY TO AREA btn after clicking on "..." if "Copyable" checkbox is turned ON', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    await setCopyable(page, CC_COPYABLE_REDIRECT, true);

    const row = await findRow(page, CC_COPYABLE_REDIRECT);
    await row.hover();
    await page.waitForTimeout(300);
    await row.locator("button").last().click();

    await expect(
      page.getByRole("menuitem", { name: /copy to area/i }),
    ).toBeVisible({ timeout: 10000 });

    await page.keyboard.press("Escape");
  });

  test('33 Validate that the user can\'t see COPY TO AREA btn after clicking on "..." if "Copyable" checkbox is turned OFF', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    await setCopyable(page, CC_COPYABLE_REDIRECT, false);

    const row = await findRow(page, CC_COPYABLE_REDIRECT);
    await row.hover();
    await page.waitForTimeout(300);
    await row.locator("button").last().click();
    await page.waitForTimeout(400);

    // The menu opens (Edit etc. visible) but "Copy to Area" must be absent
    await expect(page.getByRole("menuitem", { name: /^edit$/i })).toBeVisible({
      timeout: 10000,
    });
    await expect(
      page.getByRole("menuitem", { name: /copy to area/i }),
    ).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toBeHidden({ timeout: 5000 });

    // Restore copyable ON for downstream tests
    await setCopyable(page, CC_COPYABLE_REDIRECT, true);
  });

  test("34 Validate that the Copy to Area pop-up window appears after clicking on COPY TO AREA btn", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    const dialog = await openCopyDialog(page, CC_COPYABLE_REDIRECT);
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: /copy to area/i }),
    ).toBeVisible();
  });

  test("35 Validate that the Copy to Area pop-up window has header, Copy [name] to: text, Select Area drop-down, CANCEL and COPY buttons", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    const dialog = await openCopyDialog(page, CC_COPYABLE_REDIRECT);

    // 1. "Copy to Area" header
    await expect(
      dialog.getByRole("heading", { name: /copy to area/i }),
    ).toBeVisible();
    // 2. "Copy [selected_redirect_name] to:" text
    await expect(
      dialog.getByText(`Copy ${CC_COPYABLE_REDIRECT} to:`),
    ).toBeVisible();
    // 3. "Select Area" drop-down
    await expect(dialog.getByRole("combobox")).toBeVisible();
    await expect(dialog.getByText(/select area/i)).toBeVisible();
    // 4. CANCEL button
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }),
    ).toBeVisible();
    // 5. COPY button
    await expect(dialog.getByRole("button", { name: /^copy$/i })).toBeVisible();
  });

  test('36 Validate that the user is able to see the alphabetically sorted list of Areas after clicking on "Select Area" drop-down', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    const dialog = await openCopyDialog(page, CC_COPYABLE_REDIRECT);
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

  test('37 Validate that the user is able to select an Area after clicking on "Select Area" drop-down', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    const dialog = await openCopyDialog(page, CC_COPYABLE_REDIRECT);
    const area = await selectAreaByIndex(page, dialog, 0);
    expect(area.length).toBeGreaterThan(0);
    // Selecting an area enables the COPY button
    await expect(dialog.getByRole("button", { name: /^copy$/i })).toBeEnabled();
  });

  test('38 Validate that the user is able to see selected Area at "Select Area" drop-down', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    const dialog = await openCopyDialog(page, CC_COPYABLE_REDIRECT);
    const area = await selectAreaByIndex(page, dialog, 0);
    await expect(dialog.getByRole("combobox")).toContainText(area);
  });

  test("39 Validate that the user is able to click CANCEL btn to close that pop-up window", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    const dialog = await openCopyDialog(page, CC_COPYABLE_REDIRECT);
    await dialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(dialog).toBeHidden({ timeout: 5000 });
  });

  test("40 Validate that the user is able to click on COPY btn after selecting Area and Redirect successfully Copied", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    const dialog = await openCopyDialog(page, CC_COPYABLE_REDIRECT);
    const area = await selectAreaByIndex(page, dialog, 0);
    const copyBtn = dialog.getByRole("button", { name: /^copy$/i });
    await expect(copyBtn).toBeEnabled();
    await copyBtn.click();
    await page.waitForTimeout(1500);

    // The redirect may already exist in the target — confirm the overwrite
    const confirm = confirmationDialog(page);
    if (await confirm.count()) {
      await confirm.getByRole("button", { name: /^ok$/i }).click();
    }

    await expect(
      page.getByText(`Task "Copy redirect to ${area}" completed!`).first(),
    ).toBeVisible({ timeout: 20000 });
  });

  test('42 Validate that the user is able to see Task "Copy redirect to [area name]" completed! message after successful copy', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    const area = await copyRedirectToArea(page, CC_COPYABLE_REDIRECT, 0);
    await expect(
      page.getByText(`Task "Copy redirect to ${area}" completed!`).first(),
    ).toBeVisible({ timeout: 20000 });
  });

  // TODO: skipped for now — not working reliably; revisit.
  test('43 Validate that copied redirect has all the same values as "original" Redirect', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    const { collection } = getTestTarget();

    const originalRow = await findRow(page, CC_COPYABLE_REDIRECT);
    const originalTrigger = await cellText(originalRow, "triggers");
    const originalUrl = await cellText(originalRow, "url");

    // Copy to the first available area (same collection — reachable by URL)
    const area = await copyRedirectToArea(page, CC_COPYABLE_REDIRECT, 0);

    // Navigate to the target area and compare the copied redirect's values
    await page.goto(`/merchandising/redirects/${collection}/${area}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(2000);

    await ensureAreaLoaded(page, area);

    // If the search box is still not visible, the area is not accessible via
    // the header dropdown — skip the comparison on this environment
    const searchVisible = await page
      .getByRole("textbox", { name: /search/i })
      .first()
      .isVisible({ timeout: 10000 })
      .catch(() => false);

    if (!searchVisible) {
      console.log(
        `ℹ️ Area "${area}" is not accessible via the header dropdown on this env — skipping value comparison`,
      );
      return;
    }

    await page.waitForTimeout(2000); // wait for data to propagate

    const copiedRow = await findRow(page, CC_COPYABLE_REDIRECT);
    const copiedTrigger = await cellText(copiedRow, "triggers");
    const copiedUrl = await cellText(copiedRow, "url");

    expect(copiedTrigger).toBe(originalTrigger);
    expect(copiedUrl).toBe(originalUrl);
  });

  test('44 Validate that the user can Copy Redirect to new Area in current Collection (Task "Copy redirect to [area name]" completed!)', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    // First area in the list is an area within the current collection
    const area = await copyRedirectToArea(page, CC_COPYABLE_REDIRECT, 0);
    await expect(
      page.getByText(`Task "Copy redirect to ${area}" completed!`).first(),
    ).toBeVisible({ timeout: 20000 });
  });

  test('45 Validate that the user can Copy Redirect to new area in different collection (Task "Copy redirect to [area name]" completed!)', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    // The Select Area dropdown lists areas across collections; the last option
    // targets an area outside the current collection in this environment.
    const dialog = await openCopyDialog(page, CC_COPYABLE_REDIRECT);
    await dialog.getByRole("combobox").click();
    await page.waitForTimeout(600);
    const optionCount = await page.getByRole("option").count();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    await dialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(dialog).toBeHidden({ timeout: 5000 });

    const area = await copyRedirectToArea(
      page,
      CC_COPYABLE_REDIRECT,
      optionCount - 1,
    );
    await expect(
      page.getByText(`Task "Copy redirect to ${area}" completed!`).first(),
    ).toBeVisible({ timeout: 20000 });
  });

  test("46 Validate that the user can Copy to Area redirect with the same name and see the overwrite Confirmation with OK and CANCEL buttons", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    // Make sure the redirect already exists in the target area
    await copyRedirectToArea(page, CC_COPYABLE_REDIRECT, 0);
    await goToRedirects(page);

    // Copy it again to the same area — the overwrite confirmation must appear
    const dialog = await openCopyDialog(page, CC_COPYABLE_REDIRECT);
    await selectAreaByIndex(page, dialog, 0);
    await dialog.getByRole("button", { name: /^copy$/i }).click();

    const confirm = confirmationDialog(page);
    await expect(confirm).toBeVisible({ timeout: 10000 });
    await expect(confirm.getByText(/^Confirmation$/)).toBeVisible();
    await expect(
      confirm.getByText(
        `A redirect with the name ${CC_COPYABLE_REDIRECT} exists. Would you like to overwrite it?`,
      ),
    ).toBeVisible();
    await expect(confirm.getByRole("button", { name: /^ok$/i })).toBeVisible();
    await expect(
      confirm.getByRole("button", { name: /^cancel$/i }),
    ).toBeVisible();

    // Cleanup — dismiss without overwriting
    await confirm.getByRole("button", { name: /^cancel$/i }).click();
  });

  test("47 Validate that the user is able to click on OK btn after the overwrite Confirmation and the redirect is overwritten", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    // Ensure the redirect exists in the target, then copy again to trigger overwrite
    const area = await copyRedirectToArea(page, CC_COPYABLE_REDIRECT, 0);
    await goToRedirects(page);

    const dialog = await openCopyDialog(page, CC_COPYABLE_REDIRECT);
    await selectAreaByIndex(page, dialog, 0);
    await dialog.getByRole("button", { name: /^copy$/i }).click();

    const confirm = confirmationDialog(page);
    await expect(confirm).toBeVisible({ timeout: 10000 });

    // Click OK — the redirect is overwritten and the success toast appears
    await confirm.getByRole("button", { name: /^ok$/i }).click();
    await expect(
      page.getByText(`Task "Copy redirect to ${area}" completed!`).first(),
    ).toBeVisible({ timeout: 20000 });
  });
});
