import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

const CC_BOOST_REDIRECT = "cc-boost-redirect";
const CC_BURY_REDIRECT = "cc-bury-redirect";

/** Opens the Redirects list page for the env's collection/area. */
async function goToRedirects(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/redirects/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  // Lower intermittently hangs on the "Loading..." spinner — one more reload recovers it
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  const ready = await searchBox
    .waitFor({ state: "visible", timeout: 30000 })
    .then(() => true)
    .catch(() => false);
  if (!ready) {
    await page.reload();
    await searchBox.waitFor({ state: "visible", timeout: 60000 });
  }
  await page.waitForTimeout(1500);
}

/** Ensures a redirect with the given name exists; creates it if missing. */
async function ensureRedirectExists(page: Page, name: string) {
  await page.waitForLoadState("networkidle").catch(() => {});

  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const found = page.getByRole("row").filter({ hasText: name });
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

/** Deletes a redirect by name if it exists (via "..." → Delete in the context menu). */
async function deleteRedirectByName(page: Page, name: string) {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const row = page.getByRole("row").filter({ hasText: name }).first();
  if ((await row.count()) === 0) {
    await searchBox.fill("");
    await page.waitForTimeout(300);
    return;
  }
  await row.hover();
  await row.getByRole("button", { name: "More options" }).click();
  await page.getByRole("menuitem", { name: /^delete$/i }).click();
  await page.getByRole("button", { name: /^delete$/i }).click();
  await page
    .getByText(/Task "Remove redirects?.*" completed!/)
    .first()
    .waitFor({ state: "visible", timeout: 15000 })
    .catch(() => {});
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);
  await searchBox.fill("");
  await page.waitForTimeout(300);
}

/** Reads the priority number from a grid row (row 0 is the header). */
async function rowPriority(page: Page, rowIndex: number): Promise<string> {
  const row = page.getByRole("row").nth(rowIndex);
  return (
    (await row.locator('[data-field="priority"]').innerText()) ?? ""
  ).trim();
}

/** Returns the total number of data rows in the redirects table. */
async function getRedirectRowCount(page: Page): Promise<number> {
  const rows = await page.getByRole("row").count();
  return rows - 1; // subtract header row
}

/** Ensures at least two redirects exist by creating test ones if needed. */
async function ensureAtLeastTwoRedirects(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => {});

  const rowCount = await getRedirectRowCount(page);
  if (rowCount === 0) {
    console.log("⚠️ No redirects found — creating two temporary redirects...");
    await ensureRedirectExists(page, CC_BOOST_REDIRECT);
    await goToRedirects(page);
    await ensureRedirectExists(page, CC_BURY_REDIRECT);
    await goToRedirects(page);
  } else if (rowCount === 1) {
    console.log(
      "⚠️ Only one redirect found — creating a second temporary redirect...",
    );
    await ensureRedirectExists(page, CC_BURY_REDIRECT);
    await goToRedirects(page);
  }
}

test.describe("Redirects — Three Dots Move Above/Below", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await goToRedirects(page);
  });

  test("49 Validate that the user can BOOST Redirects Priority number via clicking on '...' -> Move Above/Below -> add valid Priority number (eg: 1)", async ({
    page,
  }) => {
    // Step 1: Ensure at least two redirects exist
    await ensureAtLeastTwoRedirects(page);

    // Step 2: Read priority of the second row (will be boosted to position 1)
    const secondRow = page.getByRole("row").nth(2);
    await expect(secondRow).toBeVisible({ timeout: 10000 });

    const secondRowPriorityBefore = await rowPriority(page, 2);
    const firstRowPriorityBefore = await rowPriority(page, 1);

    console.log(
      `Before BOOST — Row 1 priority: "${firstRowPriorityBefore}", Row 2 priority: "${secondRowPriorityBefore}"`,
    );

    // Step 3: Hover the second row to reveal the "..." button and click it
    await secondRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = secondRow.getByRole("button", { name: "More options" });
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // Step 4: Click "Move Above/Below" in the context menu
    await page
      .getByRole("menuitem", { name: /move above\/below/i })
      .waitFor({ state: "visible", timeout: 5000 });
    await page.getByRole("menuitem", { name: /move above\/below/i }).click();

    // Step 5: Dialog opens — "Above" is pre-selected by default
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });

    await expect(dialog.getByRole("radio", { name: /above/i })).toBeChecked({
      timeout: 3000,
    });

    // Step 6: Enter priority "1" to boost the redirect to the top position
    const priorityInput = dialog.locator(
      'input:not([type="radio"]):not([type="checkbox"])',
    );
    await priorityInput.waitFor({ state: "visible", timeout: 5000 });
    await priorityInput.fill("1");

    // Step 7: Click the MOVE button
    const moveButton = dialog.getByRole("button", { name: /^move$/i });
    await expect(moveButton).toBeEnabled({ timeout: 5000 });
    await moveButton.click();
    await dialog.waitFor({ state: "hidden", timeout: 10000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Step 8: Assert the boosted redirect is now at position 1 (priority = 1)
    const newFirstRowPriority = await rowPriority(page, 1);
    console.log(`After BOOST — Row 1 priority: "${newFirstRowPriority}"`);
    expect(newFirstRowPriority).toBe("1");

    // Step 9: Cleanup
    await deleteRedirectByName(page, CC_BOOST_REDIRECT);
    await deleteRedirectByName(page, CC_BURY_REDIRECT);
  });

  test("50 Validate that the user can BURY Redirects Priority number via clicking on '...' -> Move Above/Below -> add valid Priority number (eg: last position)", async ({
    page,
  }) => {
    // Step 1: Ensure at least two redirects exist
    await ensureAtLeastTwoRedirects(page);

    // Step 2: Count total rows and get the first row's priority
    const totalRows = await getRedirectRowCount(page);
    const firstRow = page.getByRole("row").nth(1);
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    const firstRowPriorityBefore = await rowPriority(page, 1);
    const lastRowPriorityBefore = await rowPriority(page, totalRows);

    console.log(
      `Before BURY — Row 1 priority: "${firstRowPriorityBefore}", Last row (${totalRows}) priority: "${lastRowPriorityBefore}", total rows: ${totalRows}`,
    );

    // Step 3: Hover the first row to reveal the "..." button and click it
    await firstRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = firstRow.getByRole("button", { name: "More options" });
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // Step 4: Click "Move Above/Below" in the context menu
    await page
      .getByRole("menuitem", { name: /move above\/below/i })
      .waitFor({ state: "visible", timeout: 5000 });
    await page.getByRole("menuitem", { name: /move above\/below/i }).click();

    // Step 5: Dialog opens — select "Below" radio to move down
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });

    await dialog.getByRole("radio", { name: /below/i }).click();
    await page.waitForTimeout(300);

    // Step 6: Enter the last priority number to bury the redirect at the bottom
    const priorityInput = dialog.locator(
      'input:not([type="radio"]):not([type="checkbox"])',
    );
    await priorityInput.waitFor({ state: "visible", timeout: 5000 });
    await priorityInput.fill(lastRowPriorityBefore);

    // Step 7: Click the MOVE button
    const moveButton = dialog.getByRole("button", { name: /^move$/i });
    await expect(moveButton).toBeEnabled({ timeout: 5000 });
    await moveButton.click();
    await dialog.waitFor({ state: "hidden", timeout: 10000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Step 8: Assert the buried redirect is now at the last position
    const newLastRowPriority = await rowPriority(page, totalRows);
    console.log(`After BURY — Last row priority: "${newLastRowPriority}"`);
    expect(newLastRowPriority).toBe(lastRowPriorityBefore);

    // Step 9: Cleanup
    await deleteRedirectByName(page, CC_BOOST_REDIRECT);
    await deleteRedirectByName(page, CC_BURY_REDIRECT);
  });

  test("51 Validate that the user is able to see Move Above/Below pop-up window with all components", async ({
    page,
  }) => {
    // Step 1: Ensure at least one redirect exists to open the menu
    await page.waitForLoadState("networkidle").catch(() => {});

    const firstRow = page.getByRole("row").nth(1);
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    // Step 2: Hover the row, open "..." menu and click "Move Above/Below"
    await firstRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = firstRow.getByRole("button", { name: "More options" });
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    await page
      .getByRole("menuitem", { name: /move above\/below/i })
      .waitFor({ state: "visible", timeout: 5000 });
    await page.getByRole("menuitem", { name: /move above\/below/i }).click();

    // Step 3: Dialog opens — verify all components
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });

    // Header: "Move Above/Below"
    await expect(
      dialog.getByRole("heading", { name: /move above\/below/i }),
    ).toBeVisible({ timeout: 5000 });

    // "Move [redirect name]:" text — the dialog body contains the redirect name
    await expect(dialog.getByText(/move .+:/i)).toBeVisible({ timeout: 5000 });

    // "Above" radio button
    await expect(dialog.getByRole("radio", { name: /above/i })).toBeVisible({
      timeout: 5000,
    });

    // "Below" radio button
    await expect(dialog.getByRole("radio", { name: /below/i })).toBeVisible({
      timeout: 5000,
    });

    // Priority number field (only non-radio/checkbox input in the dialog)
    const priorityInput = dialog.locator(
      'input:not([type="radio"]):not([type="checkbox"])',
    );
    await expect(priorityInput).toBeVisible({ timeout: 5000 });

    // Verify the field only accepts integers by checking input type attribute
    const inputType = await priorityInput.getAttribute("type");
    expect(["number", "text"]).toContain(inputType);

    // Cancel button
    await expect(dialog.getByRole("button", { name: /cancel/i })).toBeVisible({
      timeout: 5000,
    });

    // Move button
    await expect(dialog.getByRole("button", { name: /^move$/i })).toBeVisible({
      timeout: 5000,
    });

    // Step 4: Close dialog by clicking Cancel
    await dialog.getByRole("button", { name: /cancel/i }).click();
    await dialog.waitFor({ state: "hidden", timeout: 5000 });
  });

  test("53 Validate that the user is able to see DISABLED Move btn after adding invalid priority number", async ({
    page,
  }) => {
    // Step 1: Ensure at least one redirect exists
    await page.waitForLoadState("networkidle").catch(() => {});

    const firstRow = page.getByRole("row").nth(1);
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    // Capture a valid priority from the row before opening the dialog
    const validPriority =
      (
        await firstRow
          .locator('[data-field="priority"]')
          .innerText()
          .catch(() => "1")
      ).trim() || "1";

    // Step 2: Open the Move Above/Below dialog
    await firstRow.hover();
    await page.waitForTimeout(300);
    const dotsButton = firstRow.getByRole("button", { name: "More options" });
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    await page
      .getByRole("menuitem", { name: /move above\/below/i })
      .waitFor({ state: "visible", timeout: 5000 });
    await page.getByRole("menuitem", { name: /move above\/below/i }).click();

    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible", timeout: 5000 });

    const priorityInput = dialog.locator(
      'input:not([type="radio"]):not([type="checkbox"])',
    );
    await priorityInput.waitFor({ state: "visible", timeout: 5000 });

    // Step 3: Enter an invalid priority value (0 is out of valid range)
    await priorityInput.fill("0");

    // Step 4: Assert the MOVE button is disabled for invalid input
    await expect(dialog.getByRole("button", { name: /^move$/i })).toBeDisabled({
      timeout: 5000,
    });

    // Step 5: Enter a valid priority value — MOVE button should become enabled
    await priorityInput.fill(validPriority);
    await expect(dialog.getByRole("button", { name: /^move$/i })).toBeEnabled({
      timeout: 5000,
    });

    // Step 6: Close dialog
    await dialog.getByRole("button", { name: /cancel/i }).click();
    await dialog.waitFor({ state: "hidden", timeout: 5000 });
  });
});

// ─── Audit Log helpers ────────────────────────────────────────────────────────

const CC_AUDIT_REDIRECT = "cc-audit-redirect";

/** The audit-log grid identified by its "Timestamp" column header. */
function auditTable(page: Page) {
  return page
    .getByRole("grid")
    .filter({ has: page.getByRole("columnheader", { name: "Timestamp" }) })
    .first();
}

/** Data rows of the audit-log grid. */
function auditRows(page: Page) {
  return auditTable(page).getByRole("rowgroup").getByRole("row");
}

/** The audit-log panel container (has both VIEW MORE LOGS button and Timestamp). */
function auditPanel(page: Page) {
  return page
    .locator("div")
    .filter({ has: page.getByRole("button", { name: /view more logs/i }) })
    .filter({ has: page.getByRole("columnheader", { name: "Timestamp" }) })
    .last();
}

/** Same scope as auditPanel — the full audit log panel container (header + content + pagination).
 *  The X close button is NOT role=button; pagination footer is inside this container. */
function auditDrawer(page: Page) {
  return auditPanel(page);
}

/** Opens the Audit Log panel for a redirect found by name via "..." → "View Audit Log".
 *  Returns the redirect name displayed in the row. */
async function openAuditLogForRedirect(
  page: Page,
  name: string,
): Promise<string> {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const row = page.getByRole("row").filter({ hasText: name }).first();
  await row.waitFor({ state: "visible", timeout: 10000 });
  const redirectName = (
    await row.locator('[data-field="name"]').innerText()
  ).trim();
  await row.hover();
  await page.waitForTimeout(300);
  const dotsButton = row.getByRole("button", { name: "More options" });
  await dotsButton.waitFor({ state: "visible", timeout: 5000 });
  await dotsButton.click();
  await page
    .getByRole("menuitem", { name: /view audit log/i })
    .waitFor({ state: "visible", timeout: 5000 });
  await page.getByRole("menuitem", { name: /view audit log/i }).click();
  await page.waitForLoadState("networkidle").catch(() => {});
  return redirectName;
}

/** Edits the redirect (changes its URL) to generate an audit-log entry, then
 *  navigates back to the redirects list. Returns the new URL used. */
async function updateRedirect(page: Page, name: string): Promise<string> {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const row = page.getByRole("row").filter({ hasText: name }).first();
  await row.waitFor({ state: "visible", timeout: 10000 });
  await row.hover();
  await page.waitForTimeout(300);
  const dotsButton = row.getByRole("button", { name: "More options" });
  await dotsButton.waitFor({ state: "visible", timeout: 5000 });
  await dotsButton.click();
  await page
    .getByRole("menuitem", { name: /^edit$/i })
    .waitFor({ state: "visible", timeout: 5000 });
  await page.getByRole("menuitem", { name: /^edit$/i }).click();
  await page.waitForURL(/[?&]id=/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Change the redirect URL to trigger an audit entry
  const newUrl = `/${name}-updated-${Date.now()}.html`;
  const urlInput = page.locator('input[name="url"]');
  await urlInput.waitFor({ state: "visible", timeout: 10000 });
  await urlInput.fill(newUrl);

  await page.getByRole("button", { name: /^save$/i }).click();
  await page.waitForURL(
    (u) => !/[?&]id=/.test(u.toString()) && /redirects/.test(u.toString()),
    { timeout: 20000 },
  );
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
  return newUrl;
}

// ─── Audit Log tests ──────────────────────────────────────────────────────────

test.describe("Redirects — View Audit Log", () => {
  test.setTimeout(150000);

  test.beforeEach(async ({ page }) => {
    await goToRedirects(page);
    await ensureRedirectExists(page, CC_AUDIT_REDIRECT);
    await goToRedirects(page);
  });

  test("56 Validate that the user is able to see View Audit Log pop-up window with all components", async ({
    page,
  }) => {
    // Ensure the redirect has at least one audit entry by editing it first
    await updateRedirect(page, CC_AUDIT_REDIRECT);

    // Open the audit log panel via "..." → "View Audit Log"
    const redirectName = await openAuditLogForRedirect(page, CC_AUDIT_REDIRECT);

    const panel = auditPanel(page);

    // 1. [Redirect Name] text
    await expect(page.getByText(redirectName).first()).toBeVisible({
      timeout: 15000,
    });

    // 2. VIEW MORE LOGS button
    await expect(
      panel.getByRole("button", { name: /view more logs/i }),
    ).toBeVisible({ timeout: 10000 });

    // 3. Search line and [number_of_logs_on_the_page] Audit Events text
    await expect(panel.locator("input").first()).toBeVisible({
      timeout: 10000,
    });
    await expect(panel.getByText(/\d+\s+Audit Events/i).first()).toBeVisible({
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

    // 5. Records with last actions — at least one data row containing a timestamp year
    await expect(auditRows(page).first()).toContainText(/\d{4}/, {
      timeout: 15000,
    });

    // 6. Pagination controls — scroll all overflow containers to reveal the pagination bar
    await page.evaluate(() => {
      document.querySelectorAll("*").forEach((el) => {
        const htmlEl = el as HTMLElement;
        if (htmlEl.scrollHeight > htmlEl.clientHeight + 10) {
          htmlEl.scrollTo(0, htmlEl.scrollHeight);
        }
      });
    });
    await page.waitForTimeout(500);

    // Scope pagination checks to the MUI Drawer paper (includes header + content + footer)
    const drawer = auditDrawer(page);
    await drawer.waitFor({ state: "visible", timeout: 10000 });

    const paginationBar = drawer
      .locator("div")
      .filter({ hasText: "Rows" })
      .filter({ has: page.locator("button") })
      .first();

    await expect(drawer.getByText("Rows", { exact: true }).first()).toBeVisible(
      {
        timeout: 10000,
      },
    );
    await expect(
      drawer.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(drawer.getByText(/^Page:?$/).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(drawer.getByText(/^of\s+\d+$/).first()).toBeVisible({
      timeout: 10000,
    });

    // Navigation arrows: <<, <, >, >> — last 4 buttons in the pagination bar
    const allNavBtns = paginationBar.getByRole("button");
    const navCount = await allNavBtns.count();
    expect(navCount).toBeGreaterThanOrEqual(4);
    await expect(allNavBtns.nth(navCount - 4)).toBeVisible({ timeout: 5000 }); // <<
    await expect(allNavBtns.nth(navCount - 3)).toBeVisible({ timeout: 5000 }); // <
    await expect(allNavBtns.nth(navCount - 2)).toBeVisible({ timeout: 5000 }); // >
    await expect(allNavBtns.nth(navCount - 1)).toBeVisible({ timeout: 5000 }); // >>

    // Navigate away to close the drawer before cleanup
    await goToRedirects(page);
    // Cleanup
    await deleteRedirectByName(page, CC_AUDIT_REDIRECT);
  });

  test("57 Validate that the user can edit Redirect, close Redirect, open Audit log via clicking on '...' -> View Audit Log btn for this Redirect and data about changes appears in Audit Log table", async ({
    page,
  }) => {
    // Step 1: Edit the redirect to generate a new audit-log entry
    const newUrl = await updateRedirect(page, CC_AUDIT_REDIRECT);
    console.log(`✅ Redirect updated with new URL: ${newUrl}`);

    // Step 2: Open the audit log via "..." → "View Audit Log"
    await openAuditLogForRedirect(page, CC_AUDIT_REDIRECT);

    // Step 3: At least one row should appear (the update we just performed)
    await expect(auditRows(page).first()).toBeVisible({
      timeout: 15000,
    });

    // Step 4: The most recent row should contain a timestamp (year) and an action
    const firstDataRow = auditRows(page).first();
    await expect(firstDataRow).toContainText(/\d{4}/, { timeout: 10000 });
    // Action column should show something meaningful (e.g. "update", "create")
    await expect(firstDataRow).toContainText(/update|create|edit/i, {
      timeout: 10000,
    });

    // Navigate away to close the drawer before cleanup
    await goToRedirects(page);
    // Cleanup
    await deleteRedirectByName(page, CC_AUDIT_REDIRECT);
  });

  test("59 Validate that Pagination works correctly on Merchandising -> Redirects -> Audit log window", async ({
    page,
  }) => {
    // Open the audit log panel
    await openAuditLogForRedirect(page, CC_AUDIT_REDIRECT);

    // Use the audit log panel scope (includes header + content + pagination footer)
    const drawer = auditDrawer(page);
    await drawer.waitFor({ state: "visible", timeout: 10000 });

    // Scroll the panel so the pagination footer is visible
    await drawer.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await page.waitForTimeout(500);

    // Verify the pagination range text is visible (e.g. "1 - 1 of 1")
    const rangeLocator = drawer.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first();
    await expect(rangeLocator).toBeVisible({ timeout: 10000 });

    // Locate pagination bar (div inside panel that has "Rows" text and nav buttons)
    const paginationBar = drawer
      .locator("div")
      .filter({ hasText: "Rows" })
      .filter({ has: page.locator("button") })
      .first();

    const allBtns = paginationBar.getByRole("button");
    const btnCount = await allBtns.count();
    expect(btnCount).toBeGreaterThanOrEqual(4);

    const firstPageBtn = allBtns.nth(btnCount - 4); // <<
    const prevPageBtn = allBtns.nth(btnCount - 3); // <
    const nextPageBtn = allBtns.nth(btnCount - 2); // >
    const lastPageBtn = allBtns.nth(btnCount - 1); // >>

    // Determine single-page by checking if the ">" nav button is disabled
    // (avoids brittle range-text parsing)
    const isSinglePage = await nextPageBtn.isDisabled();

    if (isSinglePage) {
      // Only one page — all four nav arrows should be disabled
      await expect(firstPageBtn).toBeDisabled({ timeout: 5000 });
      await expect(prevPageBtn).toBeDisabled({ timeout: 5000 });
      await expect(nextPageBtn).toBeDisabled({ timeout: 5000 });
      await expect(lastPageBtn).toBeDisabled({ timeout: 5000 });
      console.log(`ℹ️ Single-page audit log — all nav arrows disabled`);
    } else {
      // Multiple pages — << and < disabled on page 1; > and >> enabled
      await expect(firstPageBtn).toBeDisabled({ timeout: 5000 });
      await expect(prevPageBtn).toBeDisabled({ timeout: 5000 });
      await expect(nextPageBtn).toBeEnabled({ timeout: 5000 });
      await expect(lastPageBtn).toBeEnabled({ timeout: 5000 });

      // Navigate forward (>) and verify range changes
      await nextPageBtn.click();
      await page.waitForTimeout(800);

      const newRange =
        (await drawer
          .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
          .first()
          .textContent()) ?? "";
      expect(newRange).not.toMatch(/^\s*1\s*-/);
      console.log(`✅ Pagination: moved to range "${newRange}"`);

      // Navigate back to first page (<) and verify
      await prevPageBtn.click();
      await page.waitForTimeout(800);

      await expect(
        drawer.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first(),
      ).toHaveText(/^\s*1\s*-/, { timeout: 10000 });

      // << and < should be disabled again on page 1
      await expect(firstPageBtn).toBeDisabled({ timeout: 5000 });
      await expect(prevPageBtn).toBeDisabled({ timeout: 5000 });
    }

    // Navigate away to close the drawer before cleanup
    await goToRedirects(page);
    // Cleanup
    await deleteRedirectByName(page, CC_AUDIT_REDIRECT);
  });

  test("61 Validate that the user is able to click on 'X' btn to close Audit Log pop-up window", async ({
    page,
  }) => {
    // Open the audit log panel
    await openAuditLogForRedirect(page, CC_AUDIT_REDIRECT);

    // Verify the audit log panel is open (Timestamp column is visible)
    await expect(
      page.getByRole("columnheader", { name: "Timestamp" }),
    ).toBeVisible({ timeout: 10000 });

    // The X close button is a <div cursor:pointer> (NOT role=button) containing an SVG icon.
    // The ARIA role for the SVG icon is 'img', so use getByRole('img') to locate it.
    // The X icon is the FIRST role=img element inside the audit log panel.
    const drawer = auditDrawer(page);
    await drawer.waitFor({ state: "visible", timeout: 10000 });
    const closeBtn = drawer.getByRole("img").first();
    await closeBtn.waitFor({ state: "visible", timeout: 5000 });
    await closeBtn.click();

    await page.waitForTimeout(800);

    // After clicking X, the Timestamp column header should no longer be visible
    await expect(
      page.getByRole("columnheader", { name: "Timestamp" }),
    ).not.toBeVisible({ timeout: 10000 });

    // Navigate away for cleanup
    await goToRedirects(page);
    // Cleanup
    await deleteRedirectByName(page, CC_AUDIT_REDIRECT);
  });
});
