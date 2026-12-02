import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

async function goToFilterSets(page: Page) {
  const { collection } = getTestTarget();
  await page.goto(`/merchandising/filterSets/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Escapes a string for safe use inside a RegExp (names may contain "()"). */
function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Random lowercase-alpha string. The Filter Set Name field rejects digits. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

/** Data rows of the Filter Sets MUI DataGrid. */
function gridRows(page: Page): Locator {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

/** Display Name (3rd cell, index 2) of the given row. */
async function rowName(row: Locator): Promise<string> {
  return ((await row.getByRole("gridcell").nth(2).innerText()) ?? "").trim();
}

/** Status cell (2nd cell, index 1) — e.g. "In Use" / "Not In Use". */
async function rowStatus(row: Locator): Promise<string> {
  return ((await row.getByRole("gridcell").nth(1).innerText()) ?? "").trim();
}

/** Creates a raw-filter Filter Set owned by the current user (marcin1). A brand
 *  new raw filter set is not assigned anywhere, so it shows as "Not In Use".
 *  Returns the name. */
async function createSeedFilterSet(page: Page, name: string) {
  await goToFilterSets(page);
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);

  await page.getByText(/create raw filter/i).click();
  await page.waitForTimeout(600);
  await page.locator('input[name="rawFilter"]').fill('colors: ANY("red")');
  await page.locator('input[name="name"]').fill(name);
  await page.waitForTimeout(300);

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

/** PRs created by the current test; deleted in afterEach (lower has a 100-PR quota). */
const createdPRs: string[] = [];

/** Makes `fsName` "In Use" by duplicating an existing Product Recommendation
 *  (all PRs on lower already have a filter set, and creating from scratch is
 *  unreliable) and assigning `fsName` to the copy. Returns the new PR's name. */
async function createPRWithFilterSet(
  page: Page,
  fsName: string,
): Promise<string> {
  const { collection } = getTestTarget();
  const prName = `ccfsdelpr${randAlpha(8)}`;
  await page.goto(`/merchandising/productRecommendations/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);

  const source = page
    .getByRole("row")
    .filter({ has: page.getByRole("gridcell") })
    .first();
  await expect(source).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(1000);
  const sourceEventType = (
    await source.getByRole("gridcell").nth(4).innerText()
  ).trim();
  await source.hover();
  await page.waitForTimeout(300);
  await source.getByRole("button").last().click({ force: true });
  await page.getByRole("menuitem", { name: /^duplicate$/i }).click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);

  await page.getByRole("textbox").first().fill(prName);
  await page.waitForTimeout(300);

  const filterSetCombo = page.getByRole("combobox", { name: /filter set/i });
  await filterSetCombo.click();
  await page.waitForTimeout(400);
  await filterSetCombo.fill(fsName);
  await page.waitForTimeout(1500);
  await page.getByRole("option", { name: fsName, exact: true }).first().click();
  await page.waitForTimeout(400);

  // App bug: Duplicate appends "_COPY" to eventType too, which the API rejects — re-pick the real one.
  await page.getByRole("combobox", { name: /event type/i }).click();
  await page
    .getByRole("option", { name: sourceEventType, exact: true })
    .click();
  await page.waitForTimeout(400);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL((u) => !/_create/.test(u.toString()), {
    timeout: 20000,
  });
  createdPRs.push(prName);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
  return prName;
}

/** Best-effort removal of a Product Recommendation by name. */
async function deletePR(page: Page, prName: string) {
  try {
    const { collection } = getTestTarget();
    await page.goto(`/merchandising/productRecommendations/${collection}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(2000);
    const row = page
      .getByRole("row")
      .filter({ has: page.getByRole("gridcell") })
      .filter({ hasText: prName })
      .first();
    if ((await row.count()) === 0) return;
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button").last().click({ force: true });
    await page.getByRole("menuitem", { name: /delete/i }).click();
    const dialog = page.getByRole("dialog");
    if (await dialog.isVisible({ timeout: 3000 }).catch(() => false)) {
      await dialog
        .getByRole("button", { name: /^delete$/i })
        .first()
        .click();
    }
    await page.waitForTimeout(1500);
  } catch {
    // cleanup is best-effort
  }
}

/** Opens the Product Recommendation with the given display name on its Edit
 *  page (via the "..." -> Edit menu). */
async function openPRForEdit(page: Page, prName: string) {
  const { collection } = getTestTarget();
  await page.goto(`/merchandising/productRecommendations/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2000);
  const row = page
    .getByRole("row")
    .filter({ has: page.getByRole("gridcell") })
    .filter({ hasText: prName })
    .first();
  await expect(row).toBeVisible({ timeout: 10000 });
  await row.hover();
  await page.waitForTimeout(300);
  await row.getByRole("button").last().click({ force: true });
  await page.getByRole("menuitem", { name: /edit/i }).click();
  await page.waitForURL(/[?&]id=\d+/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2500);
}

/** Best-effort cleanup: removes the seeded filter set if it still exists (e.g.
 *  the test failed before deleting it). Handles both the In-Use confirmation
 *  (DELETE ANYWAY, which also detaches it from the PR) and the Not-In-Use case
 *  (direct delete, no dialog). Swallows any error. */
async function cleanupFilterSet(page: Page, fsName: string) {
  try {
    await goToFilterSets(page);
    const search = page.getByRole("textbox", { name: /search/i }).first();
    await search.fill(fsName);
    await page.waitForTimeout(1500);
    const row = gridRows(page).filter({ hasText: fsName }).first();
    if ((await row.count()) === 0) return;
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button").last().click({ force: true });
    await page.getByRole("menuitem", { name: /delete/i }).click();
    const dialog = page.getByRole("dialog");
    if (await dialog.isVisible({ timeout: 3000 }).catch(() => false)) {
      const anyway = dialog.getByRole("button", { name: /^delete anyway$/i });
      if ((await anyway.count()) > 0) {
        await anyway.click();
      } else {
        await dialog.getByRole("button", { name: /^delete$/i }).click();
      }
    }
    await page.waitForTimeout(1500);
  } catch {
    // cleanup is best-effort
  }
}

/** Searches the list for `name` and returns the first matching row. */
async function findRowByName(page: Page, name: string): Promise<Locator> {
  await goToFilterSets(page);
  const search = page.getByRole("textbox", { name: /search/i }).first();
  await search.fill(name);
  await page.waitForTimeout(1500);
  const row = gridRows(page).first();
  await expect(row).toBeVisible({ timeout: 10000 });
  expect(await rowName(row)).toBe(name);
  return row;
}

test.describe("Filter Sets Delete", () => {
  test.setTimeout(150000);

  test.afterEach(async ({ page }) => {
    while (createdPRs.length) await deletePR(page, createdPRs.pop()!);
  });

  test('43.Validate that the user is able to see Delete btn after clicking on "..."', async ({
    page,
  }) => {
    await goToFilterSets(page);

    const row = gridRows(page).first();
    await expect(row).toBeVisible({ timeout: 10000 });

    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button").last().click({ force: true });

    await expect(page.getByRole("menuitem", { name: /delete/i })).toBeVisible({
      timeout: 5000,
    });
    await page.keyboard.press("Escape");
  });

  test('44.Validate that the user can click on Delete btn for Filter Set Not In Use after clicking on "..." and delete it without any confirmation window and see Task "Remove Filter Set" completed! text after successful deletion', async ({
    page,
  }) => {
    test.setTimeout(180000);

    // Seed a fresh raw Filter Set. It is created by the current user (marcin1)
    // — the only filter sets that may be deleted — and, being unassigned, shows
    // as "Not In Use".
    const name = `ccfsdel${randAlpha(8)}`;
    await createSeedFilterSet(page, name);

    const row = await findRowByName(page, name);
    expect((await rowStatus(row)).toLowerCase()).toContain("not in use");

    // Open the "..." menu and click Delete
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button").last().click({ force: true });
    await page.getByRole("menuitem", { name: /delete/i }).click();

    // No confirmation dialog should appear for a Not-In-Use filter set
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 3000 });

    // Success toast confirming the removal
    await expect(
      page.getByText(/remove filter set.*completed/i).first(),
    ).toBeVisible({ timeout: 15000 });

    // The deleted filter set no longer appears in the list
    await goToFilterSets(page);
    const search = page.getByRole("textbox", { name: /search/i }).first();
    await search.fill(name);
    await page.waitForTimeout(1500);
    await expect(gridRows(page).filter({ hasText: name })).toHaveCount(0, {
      timeout: 10000,
    });
  });

  test("45.Validate that the user is NOT able to see Deleted Not In Use Filter Set in the table", async ({
    page,
  }) => {
    test.setTimeout(180000);

    // Seed a fresh "Not In Use" Filter Set owned by the current user (marcin1).
    const name = `ccfsdel${randAlpha(8)}`;
    await createSeedFilterSet(page, name);

    const row = await findRowByName(page, name);
    expect((await rowStatus(row)).toLowerCase()).toContain("not in use");

    // Delete it via "..." -> Delete
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button").last().click({ force: true });
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await expect(
      page.getByText(/remove filter set.*completed/i).first(),
    ).toBeVisible({ timeout: 15000 });

    // Reload the page from scratch and search for it — it must be gone from the
    // table entirely (no matching row, "No data available" / 0 results).
    await goToFilterSets(page);
    const search = page.getByRole("textbox", { name: /search/i }).first();
    await search.fill(name);
    await page.waitForTimeout(1500);
    await expect(gridRows(page).filter({ hasText: name })).toHaveCount(0, {
      timeout: 10000,
    });
  });

  test('46.Validate that the user can click on Delete btn for In Use Filter Set after clicking on "..." and pop-up window with all fields appears', async ({
    page,
  }) => {
    await goToFilterSets(page);

    // Find an "In Use" filter set in the table. Skip if none exist on this env.
    const rows = gridRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const total = await rows.count();
    let target = -1;
    for (let i = 0; i < total; i++) {
      const status = (await rowStatus(rows.nth(i))).toLowerCase();
      if (status.includes("in use") && !status.includes("not in use")) {
        target = i;
        break;
      }
    }
    if (target < 0) {
      test.skip(true, "No In Use filter sets exist on the active collection");
    }

    const row = rows.nth(target);
    const name = await rowName(row);

    // Open the "..." menu and click Delete
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button").last().click({ force: true });
    await page.getByRole("menuitem", { name: /delete/i }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // 1. "Are you sure you want to delete the filter set?" header
    await expect(
      dialog.getByRole("heading", {
        name: /are you sure you want to delete the filter set\?/i,
      }),
    ).toBeVisible();

    // 2. "[FilterSetName] is currently in use in [n] Placement(s)" text
    await expect(
      dialog.getByText(
        new RegExp(
          `${escapeRegExp(name)}\\s+is currently in use in\\s+\\d+\\s+Placement\\(s\\)`,
          "i",
        ),
      ),
    ).toBeVisible();

    // 3. Warnings header
    await expect(dialog.getByText(/^Warnings$/i).first()).toBeVisible();

    // 4. "[FilterSetName] will be removed from the following [n] Placement(s):" text
    await expect(
      dialog.getByText(
        new RegExp(
          `${escapeRegExp(name)}\\s+will be removed from the following\\s+\\d+\\s+Placement\\(s\\):`,
          "i",
        ),
      ),
    ).toBeVisible();

    // 5. List of Placement(s) — at least one entry
    await expect(dialog.locator("ul.list li").first()).toBeVisible();
    expect(await dialog.locator("ul.list li").count()).toBeGreaterThanOrEqual(
      1,
    );

    // 6. CANCEL button
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }),
    ).toBeVisible();

    // 7. DELETE ANYWAY button
    await expect(
      dialog.getByRole("button", { name: /^delete anyway$/i }),
    ).toBeVisible();

    // Close without deleting (avoid removing a filter set in use)
    await dialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(dialog).toBeHidden({ timeout: 5000 });
  });

  test("47.Validate that the user is able to click on CANCEL btn and this Delete pop-up window will be closed (In Use filter set)", async ({
    page,
  }) => {
    await goToFilterSets(page);

    // Find an "In Use" filter set in the table. Skip if none exist on this env.
    const rows = gridRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const total = await rows.count();
    let target = -1;
    for (let i = 0; i < total; i++) {
      const status = (await rowStatus(rows.nth(i))).toLowerCase();
      if (status.includes("in use") && !status.includes("not in use")) {
        target = i;
        break;
      }
    }
    if (target < 0) {
      test.skip(true, "No In Use filter sets exist on the active collection");
    }

    const row = rows.nth(target);
    const name = await rowName(row);

    // Open the "..." menu -> Delete to bring up the confirmation pop-up
    await row.hover();
    await page.waitForTimeout(300);
    await row.getByRole("button").last().click({ force: true });
    await page.getByRole("menuitem", { name: /delete/i }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Click CANCEL -> the pop-up closes
    await dialog.getByRole("button", { name: /^cancel$/i }).click();
    await expect(dialog).toBeHidden({ timeout: 5000 });

    // The In Use filter set was NOT deleted — its row is still present
    await expect(gridRows(page).filter({ hasText: name })).toHaveCount(1, {
      timeout: 5000,
    });
  });

  test('48.Validate that the user is able to click on DELETE ANYWAY btn and this In Use Filter Set will be deleted and see Task "Remove Filter Set" completed! text', async ({
    page,
  }) => {
    test.setTimeout(240000);

    // Only filter sets owned by the active user (marcin1) may be deleted, so we
    // seed our own. A fresh filter set is "Not In Use" — we then assign it to a
    // new Product Recommendation to flip it to "In Use".
    const fsName = `ccfsdel${randAlpha(8)}`;
    await createSeedFilterSet(page, fsName);
    await createPRWithFilterSet(page, fsName);

    try {
      // The filter set is now In Use
      const row = await findRowByName(page, fsName);
      expect((await rowStatus(row)).toLowerCase()).toContain("in use");
      expect((await rowStatus(row)).toLowerCase()).not.toContain("not in use");

      // Open "..." -> Delete; the In Use confirmation pop-up appears
      await row.hover();
      await page.waitForTimeout(300);
      await row.getByRole("button").last().click({ force: true });
      await page.getByRole("menuitem", { name: /delete/i }).click();

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible({ timeout: 5000 });

      // Click DELETE ANYWAY -> the filter set is deleted
      await dialog.getByRole("button", { name: /^delete anyway$/i }).click();

      // Success toast: Task "Remove filter set [name]" completed!
      await expect(
        page.getByText(/remove filter set.*completed/i).first(),
      ).toBeVisible({ timeout: 15000 });

      // The filter set no longer appears in the list
      await goToFilterSets(page);
      const search = page.getByRole("textbox", { name: /search/i }).first();
      await search.fill(fsName);
      await page.waitForTimeout(1500);
      await expect(gridRows(page).filter({ hasText: fsName })).toHaveCount(0, {
        timeout: 10000,
      });
    } finally {
      // If the test failed before deleting it, remove the seeded filter set
      // (DELETE ANYWAY also detaches it from the PR).
      await cleanupFilterSet(page, fsName);
    }
  });

  test("49.Validate that the user is NOT able to see Deleted In Use Filter Set in the table", async ({
    page,
  }) => {
    test.setTimeout(240000);

    // Seed a marcin1-owned filter set and make it "In Use" by assigning it to a
    // new Product Recommendation.
    const fsName = `ccfsdel${randAlpha(8)}`;
    await createSeedFilterSet(page, fsName);
    await createPRWithFilterSet(page, fsName);

    try {
      const row = await findRowByName(page, fsName);
      expect((await rowStatus(row)).toLowerCase()).toContain("in use");
      expect((await rowStatus(row)).toLowerCase()).not.toContain("not in use");

      // Delete it via "..." -> Delete -> DELETE ANYWAY
      await row.hover();
      await page.waitForTimeout(300);
      await row.getByRole("button").last().click({ force: true });
      await page.getByRole("menuitem", { name: /delete/i }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible({ timeout: 5000 });
      await dialog.getByRole("button", { name: /^delete anyway$/i }).click();
      await expect(
        page.getByText(/remove filter set.*completed/i).first(),
      ).toBeVisible({ timeout: 15000 });

      // Reload the page from scratch and search for it — it must be gone from
      // the table entirely.
      await goToFilterSets(page);
      const search = page.getByRole("textbox", { name: /search/i }).first();
      await search.fill(fsName);
      await page.waitForTimeout(1500);
      await expect(gridRows(page).filter({ hasText: fsName })).toHaveCount(0, {
        timeout: 10000,
      });
    } finally {
      await cleanupFilterSet(page, fsName);
    }
  });

  test("50.Validate that after deleting an In Use Filter Set, it is removed from the FILTER SET section of the Product Recommendation that used it", async ({
    page,
  }) => {
    test.setTimeout(240000);

    // Seed a marcin1-owned filter set and make it "In Use" by attaching it to an
    // existing Product Recommendation. Remember which PR it was attached to.
    const fsName = `ccfsdel${randAlpha(8)}`;
    await createSeedFilterSet(page, fsName);
    const prName = await createPRWithFilterSet(page, fsName);

    try {
      // Sanity: the PR now shows our filter set on its Edit page.
      await openPRForEdit(page, prName);
      await expect(page.getByText(fsName).first()).toBeVisible({
        timeout: 10000,
      });

      // Delete the In Use filter set via "..." -> Delete -> DELETE ANYWAY.
      const row = await findRowByName(page, fsName);
      expect((await rowStatus(row)).toLowerCase()).toContain("in use");
      await row.hover();
      await page.waitForTimeout(300);
      await row.getByRole("button").last().click({ force: true });
      await page.getByRole("menuitem", { name: /delete/i }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible({ timeout: 5000 });
      await dialog.getByRole("button", { name: /^delete anyway$/i }).click();
      await expect(
        page.getByText(/remove filter set.*completed/i).first(),
      ).toBeVisible({ timeout: 15000 });

      // Open the same Product Recommendation: the FILTER SET section no longer
      // references the deleted filter set ("No filter set selected yet").
      await openPRForEdit(page, prName);
      await expect(
        page.getByText(/no filter set selected yet/i).first(),
      ).toBeVisible({ timeout: 10000 });
      await expect(page.getByText(fsName)).toHaveCount(0);
    } finally {
      await cleanupFilterSet(page, fsName);
    }
  });

  test("51.Validate that the user is able to see disabled Delete btn after selecting the checkbox of an In Use Filter Set", async ({
    page,
  }) => {
    test.setTimeout(240000);

    const fsName = `ccfsdel${randAlpha(8)}`;
    await createSeedFilterSet(page, fsName);
    await createPRWithFilterSet(page, fsName);

    try {
      const row = await findRowByName(page, fsName);
      expect((await rowStatus(row)).toLowerCase()).not.toContain("not in use");
      expect((await rowStatus(row)).toLowerCase()).toContain("in use");

      await row.locator('input[type="checkbox"]').click();
      await page.waitForTimeout(800);

      // In Use filter sets cannot be bulk-deleted.
      const deleteBtn = page
        .locator("button:visible")
        .filter({ hasText: /^delete$/i })
        .first();
      await expect(deleteBtn).toBeVisible({ timeout: 5000 });
      await expect(deleteBtn).toBeDisabled({ timeout: 5000 });
    } finally {
      await cleanupFilterSet(page, fsName);
    }
  });

  test('52.Validate that the user is able to see the "Bulk deletion is not allowed for filter set with In Use status" tooltip when hovering over the disabled Delete btn for an In Use Filter Set', async ({
    page,
  }) => {
    test.setTimeout(240000);

    const fsName = `ccfsdel${randAlpha(8)}`;
    await createSeedFilterSet(page, fsName);
    await createPRWithFilterSet(page, fsName);

    try {
      const row = await findRowByName(page, fsName);
      expect((await rowStatus(row)).toLowerCase()).not.toContain("not in use");
      expect((await rowStatus(row)).toLowerCase()).toContain("in use");

      await row.locator('input[type="checkbox"]').click();
      await page.waitForTimeout(800);

      const deleteBtn = page
        .locator("button:visible")
        .filter({ hasText: /^delete$/i })
        .first();
      await expect(deleteBtn).toBeVisible({ timeout: 5000 });

      await deleteBtn.hover({ force: true });
      await expect(
        page.getByText(
          'Bulk deletion is not allowed for filter set with "In Use" status',
        ),
      ).toBeVisible({ timeout: 5000 });
    } finally {
      await cleanupFilterSet(page, fsName);
    }
  });

  test("53.Validate that the user is able to see enabled Delete btn after selecting the checkbox of a Not In Use Filter Set", async ({
    page,
  }) => {
    test.setTimeout(180000);

    // Seed a marcin1-owned Not In Use filter set so we control the selection.
    const fsName = `ccfsdel${randAlpha(8)}`;
    await createSeedFilterSet(page, fsName);

    try {
      const row = await findRowByName(page, fsName);
      expect((await rowStatus(row)).toLowerCase()).toContain("not in use");

      await row.locator('input[type="checkbox"]').click();
      await page.waitForTimeout(800);

      // The toolbar DELETE button appears and is enabled for a Not In Use set.
      const deleteBtn = page
        .locator("button:visible")
        .filter({ hasText: /^delete$/i })
        .first();
      await expect(deleteBtn).toBeVisible({ timeout: 5000 });
      await expect(deleteBtn).toBeEnabled({ timeout: 5000 });
    } finally {
      await cleanupFilterSet(page, fsName);
    }
  });

  test('54.Validate that the user can click on Delete btn for a Not In Use Filter Set after selecting its checkbox, delete it without any confirmation window, and see Task "Remove Filter Set" completed! text', async ({
    page,
  }) => {
    test.setTimeout(180000);

    // Only filter sets owned by the active user (marcin1) may be deleted.
    const fsName = `ccfsdel${randAlpha(8)}`;
    await createSeedFilterSet(page, fsName);

    try {
      const row = await findRowByName(page, fsName);
      expect((await rowStatus(row)).toLowerCase()).toContain("not in use");

      await row.locator('input[type="checkbox"]').click();
      await page.waitForTimeout(800);

      const deleteBtn = page
        .locator("button:visible")
        .filter({ hasText: /^delete$/i })
        .first();
      await expect(deleteBtn).toBeEnabled({ timeout: 5000 });
      await deleteBtn.click();

      // No confirmation dialog for a Not In Use filter set
      await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 3000 });

      // Success toast: Task "Remove filter set [name]" completed!
      await expect(
        page.getByText(/remove filter set.*completed/i).first(),
      ).toBeVisible({ timeout: 15000 });
    } finally {
      await cleanupFilterSet(page, fsName);
    }
  });

  test("55.Validate that the user is NOT able to see a Not In Use Filter Set in the table after deleting it via checkbox selection", async ({
    page,
  }) => {
    test.setTimeout(180000);

    const fsName = `ccfsdel${randAlpha(8)}`;
    await createSeedFilterSet(page, fsName);

    try {
      const row = await findRowByName(page, fsName);
      expect((await rowStatus(row)).toLowerCase()).toContain("not in use");

      await row.locator('input[type="checkbox"]').click();
      await page.waitForTimeout(800);

      const deleteBtn = page
        .locator("button:visible")
        .filter({ hasText: /^delete$/i })
        .first();
      await expect(deleteBtn).toBeEnabled({ timeout: 5000 });
      await deleteBtn.click();
      await expect(
        page.getByText(/remove filter set.*completed/i).first(),
      ).toBeVisible({ timeout: 15000 });

      // Reload from scratch and search — the filter set is gone from the table.
      await goToFilterSets(page);
      const search = page.getByRole("textbox", { name: /search/i }).first();
      await search.fill(fsName);
      await page.waitForTimeout(1500);
      await expect(gridRows(page).filter({ hasText: fsName })).toHaveCount(0, {
        timeout: 10000,
      });
    } finally {
      await cleanupFilterSet(page, fsName);
    }
  });

  test("56.Validate that the user is able to see disabled Delete btn after selecting several (>1) checkboxes when at least 1 Filter Set is In Use", async ({
    page,
  }) => {
    test.setTimeout(300000);

    // Shared prefix lets one search show both seeded rows.
    const prefix = `ccfsmulti${randAlpha(6)}`;
    const inUseName = `${prefix}a`;
    const notInUseName = `${prefix}b`;
    await createSeedFilterSet(page, inUseName);
    await createSeedFilterSet(page, notInUseName);
    await createPRWithFilterSet(page, inUseName);

    try {
      await goToFilterSets(page);
      await page
        .getByRole("textbox", { name: /search/i })
        .first()
        .fill(prefix);
      await page.waitForTimeout(1500);

      const rows = gridRows(page);
      const inUseRow = rows.filter({ hasText: inUseName });
      const notInUseRow = rows.filter({ hasText: notInUseName });
      await expect(inUseRow).toHaveCount(1, { timeout: 10000 });
      await expect(notInUseRow).toHaveCount(1);
      expect((await rowStatus(inUseRow)).toLowerCase()).not.toContain(
        "not in use",
      );

      await inUseRow.locator('input[type="checkbox"]').click();
      await notInUseRow.locator('input[type="checkbox"]').click();
      await page.waitForTimeout(800);

      const deleteBtn = page
        .locator("button:visible")
        .filter({ hasText: /^delete$/i })
        .first();
      await expect(deleteBtn).toBeVisible({ timeout: 5000 });
      await expect(deleteBtn).toBeDisabled({ timeout: 5000 });
    } finally {
      await cleanupFilterSet(page, inUseName);
      await cleanupFilterSet(page, notInUseName);
    }
  });

  test('57.Validate that the user is able to see the "Bulk deletion is not allowed for filter set with In Use status" tooltip when hovering over the Delete btn after selecting several (>1) checkboxes when at least 1 Filter Set is In Use', async ({
    page,
  }) => {
    test.setTimeout(300000);

    // Shared prefix lets one search show both seeded rows.
    const prefix = `ccfsmulti${randAlpha(6)}`;
    const inUseName = `${prefix}a`;
    const notInUseName = `${prefix}b`;
    await createSeedFilterSet(page, inUseName);
    await createSeedFilterSet(page, notInUseName);
    await createPRWithFilterSet(page, inUseName);

    try {
      await goToFilterSets(page);
      await page
        .getByRole("textbox", { name: /search/i })
        .first()
        .fill(prefix);
      await page.waitForTimeout(1500);

      const rows = gridRows(page);
      const inUseRow = rows.filter({ hasText: inUseName });
      const notInUseRow = rows.filter({ hasText: notInUseName });
      await expect(inUseRow).toHaveCount(1, { timeout: 10000 });
      await expect(notInUseRow).toHaveCount(1);
      expect((await rowStatus(inUseRow)).toLowerCase()).not.toContain(
        "not in use",
      );

      await inUseRow.locator('input[type="checkbox"]').click();
      await notInUseRow.locator('input[type="checkbox"]').click();
      await page.waitForTimeout(800);

      const deleteBtn = page
        .locator("button:visible")
        .filter({ hasText: /^delete$/i })
        .first();
      await expect(deleteBtn).toBeVisible({ timeout: 5000 });

      await deleteBtn.hover({ force: true });
      await expect(
        page.getByText(
          'Bulk deletion is not allowed for filter set with "In Use" status',
        ),
      ).toBeVisible({ timeout: 5000 });
    } finally {
      await cleanupFilterSet(page, inUseName);
      await cleanupFilterSet(page, notInUseName);
    }
  });

  test("58.Validate that the user is able to see enabled Delete btn after selecting several (>1) checkboxes when all selected Filter Sets are Not In Use", async ({
    page,
  }) => {
    test.setTimeout(180000);

    // Seed two marcin1-owned Not In Use filter sets sharing a unique prefix.
    const prefix = `ccfsbulk${randAlpha(8)}`;
    const names = [`${prefix}a`, `${prefix}b`];
    for (const n of names) await createSeedFilterSet(page, n);

    try {
      // Search by the shared prefix so only our two seeded sets are shown.
      await goToFilterSets(page);
      const search = page.getByRole("textbox", { name: /search/i }).first();
      await search.fill(prefix);
      await page.waitForTimeout(1500);

      const rows = gridRows(page);
      const count = await rows.count();
      expect(count).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < count; i++) {
        expect((await rowStatus(rows.nth(i))).toLowerCase()).toContain(
          "not in use",
        );
        await rows.nth(i).locator('input[type="checkbox"]').click();
      }
      await page.waitForTimeout(800);

      const deleteBtn = page
        .locator("button:visible")
        .filter({ hasText: /^delete$/i })
        .first();
      await expect(deleteBtn).toBeVisible({ timeout: 5000 });
      await expect(deleteBtn).toBeEnabled({ timeout: 5000 });
    } finally {
      for (const n of names) await cleanupFilterSet(page, n);
    }
  });

  test('59.Validate that the user can click on Delete btn for Not In Use Filter Sets after selecting several (>1) checkboxes, delete them without any confirmation window, and see Task "Remove Filter Set" completed! text', async ({
    page,
  }) => {
    test.setTimeout(180000);

    const prefix = `ccfsbulk${randAlpha(8)}`;
    const names = [`${prefix}a`, `${prefix}b`];
    for (const n of names) await createSeedFilterSet(page, n);

    try {
      await goToFilterSets(page);
      const search = page.getByRole("textbox", { name: /search/i }).first();
      await search.fill(prefix);
      await page.waitForTimeout(1500);

      const rows = gridRows(page);
      const count = await rows.count();
      expect(count).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < count; i++) {
        await rows.nth(i).locator('input[type="checkbox"]').click();
      }
      await page.waitForTimeout(800);

      const deleteBtn = page
        .locator("button:visible")
        .filter({ hasText: /^delete$/i })
        .first();
      await expect(deleteBtn).toBeEnabled({ timeout: 5000 });
      await deleteBtn.click();

      // No confirmation dialog for Not In Use filter sets
      await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 3000 });

      // Success toast confirming the removal
      await expect(
        page.getByText(/remove filter set.*completed/i).first(),
      ).toBeVisible({ timeout: 15000 });
    } finally {
      for (const n of names) await cleanupFilterSet(page, n);
    }
  });

  test("60.Validate that the user is NOT able to see Deleted Not In Use Filter Sets in the table after deleting them via several (>1) checkbox selection", async ({
    page,
  }) => {
    test.setTimeout(180000);

    const prefix = `ccfsbulk${randAlpha(8)}`;
    const names = [`${prefix}a`, `${prefix}b`];
    for (const n of names) await createSeedFilterSet(page, n);

    try {
      await goToFilterSets(page);
      const search = page.getByRole("textbox", { name: /search/i }).first();
      await search.fill(prefix);
      await page.waitForTimeout(1500);

      const rows = gridRows(page);
      const count = await rows.count();
      expect(count).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < count; i++) {
        await rows.nth(i).locator('input[type="checkbox"]').click();
      }
      await page.waitForTimeout(800);

      const deleteBtn = page
        .locator("button:visible")
        .filter({ hasText: /^delete$/i })
        .first();
      await expect(deleteBtn).toBeEnabled({ timeout: 5000 });
      await deleteBtn.click();
      await expect(
        page.getByText(/remove filter set.*completed/i).first(),
      ).toBeVisible({ timeout: 15000 });

      // Reload from scratch and search by the prefix — both sets are gone.
      await goToFilterSets(page);
      const search2 = page.getByRole("textbox", { name: /search/i }).first();
      await search2.fill(prefix);
      await page.waitForTimeout(1500);
      await expect(gridRows(page).filter({ hasText: prefix })).toHaveCount(0, {
        timeout: 10000,
      });
    } finally {
      for (const n of names) await cleanupFilterSet(page, n);
    }
  });
});
