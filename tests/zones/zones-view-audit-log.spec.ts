import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** The Search input on the Zones page. */
function searchInput(page: Page): Locator {
  return page.getByRole("textbox", { name: /search/i }).first();
}

/** Data rows of the Zones grid (excludes the header row). */
function zoneRows(page: Page): Locator {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
}

/** Navigates to the Zones page (Merchandising -> Zones). */
async function goToZones(page: Page) {
  const { collection, area } = getTestTarget();
  await page.goto(`/merchandising/zones/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // If the collection/area context isn't applied yet the page shows an empty
  // state ("Select a collection and area to start"). Click APPLY to load it —
  // but only when the button is actually enabled.
  const emptyState = page
    .getByText(/select a collection and area to start/i)
    .first();
  if (await emptyState.isVisible({ timeout: 3000 }).catch(() => false)) {
    const applyBtn = page.locator('button:has-text("APPLY")').first();
    if (await applyBtn.isEnabled().catch(() => false)) {
      await applyBtn.click({ timeout: 10000 }).catch(() => {});
      await page.waitForLoadState("networkidle").catch(() => {});
      await page.waitForTimeout(1500);
    }
  }

  // Wait for the "Loading" spinner to disappear and the list to be ready.
  await page
    .getByText(/^loading$/i)
    .first()
    .waitFor({ state: "hidden", timeout: 20000 })
    .catch(() => {});
  await searchInput(page)
    .waitFor({ state: "visible", timeout: 20000 })
    .catch(() => {});
  // Wait for the grid rows to render before returning.
  await zoneRows(page)
    .first()
    .waitFor({ state: "visible", timeout: 20000 })
    .catch(() => {});
  await page.waitForTimeout(500);
}

/** Opens the first zone's "..." menu and clicks "View Audit Log".
 *  Returns the zone name read from the Name column. */
async function openAuditLogForFirstZone(page: Page): Promise<string> {
  const firstRow = zoneRows(page).first();
  const zoneName = (
    (await firstRow.getByRole("gridcell").nth(1).innerText()) ?? ""
  ).trim();

  await firstRow.hover();
  await page.waitForTimeout(300);
  await firstRow.locator("button").first().click();
  await page.waitForTimeout(400);
  await page.getByRole("menuitem", { name: /view audit log/i }).click();
  await page.waitForLoadState("networkidle").catch(() => {});
  return zoneName;
}

/** Edits the first zone's name and saves it, producing a fresh audit-log entry.
 *  Returns the original and new zone names. */
async function updateFirstZone(
  page: Page,
): Promise<{ original: string; edited: string }> {
  const firstRow = zoneRows(page).first();
  await expect(firstRow).toBeVisible({ timeout: 10000 });
  const original = (
    (await firstRow.getByRole("gridcell").nth(1).innerText()) ?? ""
  ).trim();

  // Open the "..." context menu and click Edit
  await firstRow.hover();
  await page.waitForTimeout(300);
  await firstRow.locator("button").first().click();
  await page.waitForTimeout(400);
  await page
    .getByRole("menuitem", { name: /^edit$/i })
    .first()
    .click();
  await page.waitForURL(/\/merchandising\/zones\//, { timeout: 15000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);

  // Change the name to a unique value
  const nameInput = page.locator('input[name="name"]').first();
  const newName = `cc-zone-audit-${Date.now().toString().slice(-6)}`;
  await nameInput.fill(newName);
  await page.waitForTimeout(300);

  // Save and confirm success
  await page
    .getByRole("button", { name: /^save$/i })
    .first()
    .click();
  await expect(page.getByText(/update\s+zone/i).first()).toBeVisible({
    timeout: 20000,
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
  return { original, edited: newName };
}

/** The audit-log table (uniquely identified by its "Timestamp" column). */
function auditTable(page: Page): Locator {
  return page
    .locator('table, [role="grid"]')
    .filter({ has: page.getByRole("columnheader", { name: "Timestamp" }) })
    .first();
}

/** Data rows of the audit-log table (excludes the header row). */
function auditRows(page: Page): Locator {
  return auditTable(page)
    .getByRole("row")
    .filter({ hasNot: page.getByRole("columnheader") });
}

/** The audit-log panel container (holds VIEW MORE LOGS button + audit table). */
function auditPanel(page: Page): Locator {
  return page
    .locator("div")
    .filter({ has: page.getByRole("button", { name: /view more logs/i }) })
    .filter({ has: page.getByRole("columnheader", { name: "Timestamp" }) })
    .last();
}

test.describe("Zone View Audit Log", () => {
  test.setTimeout(150000);

  test.beforeEach(async ({ page }) => {
    await goToZones(page);
  });

  let renamedZone: { original: string; edited: string } | undefined;

  test.afterEach(async ({ page }) => {
    if (!renamedZone) return;
    const { original, edited } = renamedZone;
    renamedZone = undefined;

    await goToZones(page);
    await searchInput(page).fill(edited);
    await page.waitForTimeout(1000);
    const row = zoneRows(page)
      .filter({
        has: page.getByRole("gridcell", { name: edited, exact: true }),
      })
      .first();
    if (!(await row.isVisible({ timeout: 10000 }).catch(() => false))) return;

    await row.getByRole("gridcell").nth(1).click();
    await page.waitForURL((u) => u.searchParams.has("id"), { timeout: 15000 });
    await page.locator('input[name="name"]').first().fill(original);
    await page
      .getByRole("button", { name: /^save$/i })
      .first()
      .click();
    await expect(page.getByText(/update\s+zone/i).first()).toBeVisible({
      timeout: 15000,
    });
    console.log(`↩️ Renamed "${edited}" back to "${original}"`);
  });

  test('59 Validate that the user can open Audit log via clicking on "..." -> View Audit Log btn', async ({
    page,
  }) => {
    // Open the audit log via the row "..." menu
    await openAuditLogForFirstZone(page);

    // The Audit Log panel is open: its table and VIEW MORE LOGS button are shown
    await expect(
      page.getByRole("columnheader", { name: "Timestamp" }),
    ).toBeVisible({ timeout: 15000 });
    await expect(
      page.getByRole("button", { name: /view more logs/i }),
    ).toBeVisible({ timeout: 10000 });
  });

  test("60 Validate that the user is able to see View Audit Log pop-up window with text below", async ({
    page,
  }) => {
    const zoneName = await openAuditLogForFirstZone(page);

    const panel = auditPanel(page);

    // 1. [Zone Name] text
    await expect(page.getByText(zoneName).first()).toBeVisible({
      timeout: 15000,
    });

    // 2. VIEW MORE LOGS button
    await expect(
      panel.getByRole("button", { name: /view more logs/i }),
    ).toBeVisible({ timeout: 10000 });

    // 3. Search line + [number_of_logs_on_the_page] Audit Events text
    await expect(panel.locator("input").first()).toBeVisible({
      timeout: 10000,
    });
    const eventsCounter = panel.getByText(/\d+\s+Audit Events/i).first();
    await expect(eventsCounter).toBeVisible({ timeout: 10000 });

    // 4. Table with all required columns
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

    // 5. Records with last actions — at least one data row (with a timestamp year).
    // The first zone may have no recent events ("0 Audit Events"); rows only exist when > 0.
    const eventCount = Number(
      ((await eventsCounter.textContent()) ?? "").match(/\d+/)?.[0] ?? 0,
    );
    if (eventCount > 0) {
      await expect(auditRows(page).first()).toContainText(/\d{4}/, {
        timeout: 15000,
      });
    }

    // 6. Pagination (scoped to the panel)
    await expect(panel.getByText("Rows", { exact: true }).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(
      panel.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(panel.getByText(/^Page:?$/).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(panel.getByText(/^of\s+\d+$/).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test('61 Validate that the user can edit Zone, close Zone, open Audit log via clicking on "..." -> View Audit Log btn for this Zone and data about changes appears in Audit Log table', async ({
    page,
  }) => {
    // Edit the first zone and save — this creates a fresh audit entry
    renamedZone = await updateFirstZone(page);
    const newName = renamedZone.edited;

    // Navigate back to the Zones list and search for the edited zone
    await goToZones(page);
    await searchInput(page).fill(newName);
    await page.waitForTimeout(800);

    const editedRow = zoneRows(page).first();
    await expect(editedRow).toBeVisible({ timeout: 10000 });

    // Open the audit log via "..." -> View Audit Log
    await editedRow.hover();
    await page.waitForTimeout(300);
    await editedRow.locator("button").first().click();
    await page.waitForTimeout(400);
    await page.getByRole("menuitem", { name: /view audit log/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});

    // The audit log panel is open
    await expect(
      page.getByRole("columnheader", { name: "Timestamp" }),
    ).toBeVisible({ timeout: 15000 });

    // Data about changes appears — at least one row with a timestamp year
    const latestEntry = auditRows(page).first();
    await expect(latestEntry).toBeVisible({ timeout: 15000 });
    await expect(latestEntry).toContainText(/\d{4}/, { timeout: 15000 });

    // The most recent entry should reflect the update action
    await expect(latestEntry).toContainText(/update/i, { timeout: 10000 });
  });

  test('65 Validate that the user is able to click on "X" btn to close Audit Log pop-up window', async ({
    page,
  }) => {
    // Open the audit log via the row "..." menu
    await openAuditLogForFirstZone(page);

    // Confirm the panel is open
    await expect(
      page.getByRole("columnheader", { name: "Timestamp" }),
    ).toBeVisible({ timeout: 15000 });

    // The × close element is rendered as role="img" (SVG icon), not a <button>.
    // It is the first img-role element in the audit panel header.
    const panel = auditPanel(page);
    await panel.getByRole("img").first().click({ force: true });
    await page.waitForTimeout(500);

    // The audit log panel should no longer be visible
    await expect(
      page.getByRole("columnheader", { name: "Timestamp" }),
    ).toBeHidden({ timeout: 10000 });
  });
});
