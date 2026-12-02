import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Toast that appears after saving an edit. */
const TASK_COMPLETED_REGEX = /update filter set.*completed/i;

/** Random lowercase-alpha string. The Filter Set Name field rejects digits. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

async function goToFilterSets(page: Page) {
  const { collection } = getTestTarget();
  await page.goto(`/merchandising/filterSets/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  // Lower env sometimes serves 503 for an app chunk, leaving it stuck on "Loading...".
  await expect(
    page.getByRole("textbox", { name: /search/i }).first(),
    "Filter Sets page did not finish loading (app stuck on 'Loading...')",
  ).toBeVisible({ timeout: 30000 });
  await page.waitForTimeout(1500);
}

/** Filters the table to rows last-modified by marcin1. */
async function searchForMine(page: Page) {
  const search = page.getByRole("textbox", { name: /search/i }).first();
  await search.fill("marcin1");
  await page.waitForTimeout(1500);
}

/** Data rows of the Filter Sets MUI DataGrid. */
function gridRows(page: Page): Locator {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

/** Display name (3rd cell, index 2). */
async function rowName(row: Locator): Promise<string> {
  return ((await row.getByRole("gridcell").nth(2).innerText()) ?? "").trim();
}

/** Creates a raw-filter Filter Set with a known name. */
async function createSeedFilterSet(
  page: Page,
  name: string,
  rawFilter: string,
) {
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
  await page.locator('input[name="rawFilter"]').fill(rawFilter);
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

/** Opens the Edit page by clicking the Filter Set Name cell. */
async function openEditByName(page: Page, name: string) {
  await goToFilterSets(page);
  const search = page.getByRole("textbox", { name: /search/i }).first();
  await search.fill(name);
  await page.waitForTimeout(1500);
  const row = gridRows(page).first();
  await expect(row).toBeVisible({ timeout: 10000 });
  expect(await rowName(row)).toBe(name);
  await row.getByRole("gridcell").nth(2).click();
  await page.waitForURL(/[?&]id=\d+/, { timeout: 20000 });
  await expect(page.locator('input[name="name"]')).toBeVisible({
    timeout: 10000,
  });
  await page.waitForTimeout(800);
}

/** Changes the Filter Set Name, clicks SAVE, waits for toast and the list page. */
async function editAndSaveName(page: Page, newName: string) {
  const nameInput = page.locator('input[name="name"]');
  await nameInput.fill(newName);
  await nameInput.press("Tab");
  await page.waitForTimeout(300);
  const saveBtn = page.getByRole("button", { name: /^save$/i }).first();
  await expect(saveBtn).toBeEnabled({ timeout: 10000 });
  await saveBtn.click();
  await expect(page.getByText(TASK_COMPLETED_REGEX).first()).toBeVisible({
    timeout: 15000,
  });
  await page.waitForURL((u) => !/[?&]id=\d+/.test(u.toString()), {
    timeout: 15000,
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

/** Opens the View Audit Log popup for a row identified by display name. */
async function openAuditLogByName(
  page: Page,
  name: string,
): Promise<{ row: Locator; displayName: string }> {
  await goToFilterSets(page);
  const search = page.getByRole("textbox", { name: /search/i }).first();
  await search.fill(name);
  await page.waitForTimeout(1500);
  const row = gridRows(page).first();
  await expect(row).toBeVisible({ timeout: 10000 });
  const displayName = await rowName(row);
  expect(displayName).toBe(name);

  await row.hover();
  await page.waitForTimeout(300);
  await row.locator("button").last().click({ force: true });
  await page.waitForTimeout(500);
  await page
    .getByRole("menuitem", { name: /view audit log/i })
    .first()
    .click();
  await page.waitForTimeout(2500);

  return { row, displayName };
}

/** Best-effort: deletes the named filter set if it still exists. */
async function deleteFilterSetByName(page: Page, name: string) {
  try {
    await goToFilterSets(page);
    await page
      .getByRole("textbox", { name: /search/i })
      .first()
      .fill(name);
    await page.waitForTimeout(1500);
    const row = gridRows(page).filter({ hasText: name }).first();
    if ((await row.count()) === 0) return;
    await row.hover();
    await page.waitForTimeout(300);
    await row.locator("button").last().click({ force: true });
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

/** The audit-log popup container. Anchored as the outermost div that holds
 *  both the VIEW MORE LOGS button and the Timestamp column header (popup is
 *  unique on the page once it's open). The `name` parameter is unused for the
 *  locator itself; callers may use it for in-popup assertions. */
function auditPopup(page: Page, _name?: string): Locator {
  return page
    .locator("div")
    .filter({ has: page.getByRole("button", { name: /view more logs/i }) })
    .filter({ has: page.getByRole("columnheader", { name: /^timestamp$/i }) })
    .first();
}

test.describe("Filter Sets View Audit Log", () => {
  test.setTimeout(180000);

  test("37.Validate that the user is able to see View Audit Log pop-up window with all components", async ({
    page,
  }) => {
    await goToFilterSets(page);
    await searchForMine(page);

    const cnt = await gridRows(page).count();
    if (cnt === 0) {
      test.skip(true, "No filter sets last-modified by marcin1");
    }

    const firstRowName = await rowName(gridRows(page).first());
    const { displayName } = await openAuditLogByName(page, firstRowName);

    const popup = auditPopup(page, displayName);
    await expect(popup).toBeVisible({ timeout: 10000 });

    // 1. [Filter Set Name] text
    await expect(popup.getByText(displayName).first()).toBeVisible({
      timeout: 10000,
    });

    // 2. VIEW MORE LOGS button
    await expect(
      popup.getByRole("button", { name: /view more logs/i }),
    ).toBeVisible({ timeout: 10000 });

    // 3. Search line + "[N] Audit Events" text
    await expect(popup.getByPlaceholder(/search/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(popup.getByText(/\d+\s+Audit Events/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 4. Table with required columns
    for (const column of [
      "Timestamp",
      "ID",
      "Name",
      "Type",
      "Action",
      "Email",
      "Comment",
    ]) {
      await expect(
        page.getByRole("columnheader", {
          name: new RegExp(`^${column}$`, "i"),
        }),
      ).toBeVisible({ timeout: 10000 });
    }

    // 5. At least one record (timestamp cell contains a 4-digit year)
    const auditTable = page
      .locator("table")
      .filter({ has: page.getByRole("columnheader", { name: /timestamp/i }) })
      .first();
    await expect(auditTable.locator("tbody tr").first()).toContainText(
      /\d{4}/,
      { timeout: 15000 },
    );

    // 6. Pagination (Rows + page range + Page + of N)
    await expect(popup.getByText("Rows", { exact: true }).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(
      popup.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(popup.getByText(/^Page$/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(popup.getByText(/^of\s+\d+$/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test('38.Validate that the user can edit a Filter Set, close Filter Set, open Audit Log via clicking on "..." -> View Audit Log and data about changes appears in the Audit Log table', async ({
    page,
  }) => {
    test.setTimeout(240000);

    // Seed a fresh Filter Set so the test owns it and its audit entries.
    const seedName = `ccfsaudit${randAlpha(8)}`;
    const newName = `${seedName}renamed`;
    await createSeedFilterSet(page, seedName, 'colors: ANY("red")');

    try {
      // Edit: change the Filter Set Name and SAVE.
      await openEditByName(page, seedName);
      await editAndSaveName(page, newName);

      // Find it by its new name, then "..." -> View Audit Log.
      await openAuditLogByName(page, newName);

      const popup = auditPopup(page, newName);
      await expect(popup).toBeVisible({ timeout: 10000 });

      // Audit timestamps look like "Oct 12, 2026 ...".
      const today = new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric",
      });
      const auditTable = page
        .locator("table")
        .filter({ has: page.getByRole("columnheader", { name: /timestamp/i }) })
        .first();
      const todaysUpdate = auditTable
        .locator("tbody tr")
        .filter({ hasText: today })
        .filter({ has: page.getByRole("cell", { name: /^update$/i }) })
        .filter({ hasText: newName });
      await expect(todaysUpdate.first()).toBeVisible({ timeout: 30000 });
    } finally {
      await deleteFilterSetByName(page, newName);
      await deleteFilterSetByName(page, seedName);
    }
  });

  test("40.Validate that Pagination works correctly on Merchandising -> Filter Sets -> Audit Log window", async ({
    page,
  }) => {
    test.setTimeout(240000);

    await goToFilterSets(page);
    await searchForMine(page);
    const cnt = await gridRows(page).count();
    if (cnt === 0) {
      test.skip(true, "No filter sets last-modified by marcin1");
    }

    const firstRowName = await rowName(gridRows(page).first());
    await openAuditLogByName(page, firstRowName);

    const popup = auditPopup(page, firstRowName);
    await expect(popup).toBeVisible({ timeout: 10000 });

    const rangeLabel = popup.getByText(/^\d+\s*-\s*\d+\s+of\s+\d+$/).first();
    const readRange = async () => {
      const m = ((await rangeLabel.textContent()) ?? "").match(
        /(\d+)\s*-\s*(\d+)\s+of\s+(\d+)/,
      );
      expect(m, "range text 'X - Y of Z'").not.toBeNull();
      return { from: Number(m![1]), to: Number(m![2]), total: Number(m![3]) };
    };

    // --- Bar layout: [24 v] Rows | 1 - 1 of 1   << <  Page [1 v] of 1  > >> ---
    const combos = popup.getByRole("combobox");
    const rowsCombo = combos.nth(0);
    const pageCombo = combos.nth(1);
    await expect(rowsCombo).toBeVisible({ timeout: 15000 });
    await expect(rowsCombo).toHaveValue(/^\d+$/);
    await expect(popup.getByText("Rows", { exact: true })).toBeVisible();
    await expect(rangeLabel).toBeVisible();
    await expect(popup.getByText(/^Page$/)).toBeVisible();
    await expect(pageCombo).toBeVisible();
    await expect(pageCombo).toHaveValue(/^\d+$/);
    await expect(popup.getByText(/^of\s+\d+$/)).toBeVisible();

    // Nav arrows are the 4 unnamed buttons after "View More Logs", in order << < > >>.
    const navBtns = popup
      .getByRole("button")
      .filter({ hasNotText: /view more logs/i });
    const btnCount = await navBtns.count();
    expect(btnCount).toBeGreaterThanOrEqual(4);
    const arrows = {
      first: navBtns.nth(btnCount - 4),
      prev: navBtns.nth(btnCount - 3),
      next: navBtns.nth(btnCount - 2),
      last: navBtns.nth(btnCount - 1),
    };
    for (const btn of Object.values(arrows)) {
      await expect(btn).toBeVisible();
    }

    const { from, to, total } = await readRange();
    expect(from).toBeLessThanOrEqual(to);
    expect(to).toBeLessThanOrEqual(total);

    // --- Dropdowns open and list options ---
    await rowsCombo.click();
    await expect(
      page.getByRole("option", { name: "24", exact: true }),
    ).toBeVisible({
      timeout: 5000,
    });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toHaveCount(0, { timeout: 5000 });

    await pageCombo.click();
    await expect(
      page.getByRole("option", { name: "1", exact: true }),
    ).toBeVisible({
      timeout: 5000,
    });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toHaveCount(0, { timeout: 5000 });

    // --- Arrows: click when enabled and verify the range moves; disabled is OK ---
    const singlePage = from === 1 && to === total;
    if (singlePage) {
      for (const btn of Object.values(arrows)) {
        await expect(btn).toBeDisabled();
      }
    } else {
      await arrows.next.click();
      await expect
        .poll(async () => (await readRange()).from)
        .toBeGreaterThan(from);

      await arrows.prev.click();
      await expect.poll(async () => (await readRange()).from).toBe(1);

      await arrows.last.click();
      await expect.poll(async () => (await readRange()).to).toBe(total);

      await arrows.first.click();
      await expect.poll(async () => (await readRange()).from).toBe(1);
    }
  });

  test('42.Validate that the user is able to click on "X" btn to close Audit Log pop-up window', async ({
    page,
  }) => {
    await goToFilterSets(page);
    await searchForMine(page);
    const cnt = await gridRows(page).count();
    if (cnt === 0) {
      test.skip(true, "No filter sets last-modified by marcin1");
    }

    const firstRowName = await rowName(gridRows(page).first());
    await openAuditLogByName(page, firstRowName);

    // Popup is open: VIEW MORE LOGS and "Audit Events" text are visible
    await expect(
      page.getByRole("button", { name: /view more logs/i }),
    ).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/\d+\s+Audit Events/i).first()).toBeVisible({
      timeout: 10000,
    });

    // Click the X close button in the popup header (.close-item div)
    await page.locator(".close-item").first().click();
    await page.waitForTimeout(1500);

    // Popup is gone: VIEW MORE LOGS and "Audit Events" text no longer visible
    await expect(
      page.getByRole("button", { name: /view more logs/i }),
    ).toHaveCount(0);
    await expect(page.getByText(/\d+\s+Audit Events/i)).toHaveCount(0);
  });
});
