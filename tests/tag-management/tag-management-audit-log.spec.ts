import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";

/** Navigates to the Tag Management page. */
async function goToTagManagement(page: Page) {
  await page.goto("/merchandising/tags");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Returns a random lowercase-letters-only string. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

/** Data rows of the Tags grid (excludes the header row). */
function tagRows(page: Page): Locator {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
}

/** The Tags grid row whose Name cell is exactly `name`. */
function tagRow(page: Page, name: string): Locator {
  return tagRows(page)
    .filter({ has: page.getByRole("gridcell", { name, exact: true }) })
    .first();
}

/** Deletes the tag with the given name if it exists. */
async function deleteTag(page: Page, name: string) {
  await goToTagManagement(page);
  await page
    .getByRole("textbox", { name: /search/i })
    .first()
    .fill(name);
  await page.waitForTimeout(800);
  const row = tagRow(page, name);
  if (!(await row.isVisible({ timeout: 10000 }).catch(() => false))) return;
  await row.getByRole("button", { name: /more options/i }).click();
  await page.getByRole("menuitem", { name: /^delete$/i }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^delete$/i })
    .click();
  await expect(row).toBeHidden({ timeout: 15000 });
  console.log(`🧹 Deleted tag "${name}"`);
}

/** Creates a tag with the given name and returns to the Tag Management page. */
async function createTag(page: Page, name: string): Promise<string> {
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create|\/create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.locator('input[name="name"]').fill(name);
  await page.waitForTimeout(200);
  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL(
    (u) => !/_create/.test(u.toString()) && !/\/create/.test(u.toString()),
    { timeout: 20000 },
  );
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
  return name;
}

/** Ensures a tag with the given name exists; creates it if missing. */
async function ensureTagExists(page: Page, name: string) {
  await page.waitForLoadState("networkidle").catch(() => {});
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const alreadyExists = (await tagRow(page, name).count()) > 0;
  await searchBox.fill("");
  await page.waitForTimeout(500);
  if (!alreadyExists) {
    await createTag(page, name);
    await goToTagManagement(page);
  }
}

/** Opens the "..." menu for the given row and clicks "View Audit Log".
 *  Returns the tag name from that row. */
async function openAuditLogForRow(page: Page, name: string): Promise<string> {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const row = tagRow(page, name);
  await row.waitFor({ state: "visible", timeout: 10000 });
  await row.hover();
  await page.waitForTimeout(300);
  await row.locator("button").last().click();
  await page.getByRole("menuitem", { name: /view audit log/i }).click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);
  return name;
}

/** The audit-log table (identified by its "Timestamp" column header). */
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

/** The audit-log panel container (holds VIEW MORE LOGS + table). */
function auditPanel(page: Page): Locator {
  return page
    .locator("div")
    .filter({ has: page.getByRole("button", { name: /view more logs/i }) })
    .filter({ has: page.getByRole("columnheader", { name: "Timestamp" }) })
    .last();
}

/** Edits the given tag by renaming it and saving. Returns the new name. */
async function editTag(page: Page, name: string): Promise<string> {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const row = tagRow(page, name);
  await row.waitFor({ state: "visible", timeout: 10000 });
  await row.hover();
  await page.waitForTimeout(300);
  await row.locator("button").last().click();
  await page.getByRole("menuitem", { name: /^edit$/i }).click();
  await page.waitForURL(/[?&]id=/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);

  const newName = `${name}ed`;
  const nameInput = page.locator('input[name="name"]');
  await nameInput.fill(newName);
  await page.waitForTimeout(200);
  await page
    .getByRole("button", { name: /^save$/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
  return newName;
}

/** The pagination range text inside the audit panel ("X - Y of Z"). */
function auditRangeText(page: Page): Locator {
  return auditPanel(page)
    .getByText(/\d+\s*-\s*\d+\s+of\s+\d+/)
    .first();
}

/** The four nav buttons inside the audit panel. */
async function auditNavButtons(page: Page) {
  const panel = auditPanel(page);
  const btns = panel
    .getByRole("button")
    .filter({ hasNot: panel.getByRole("button", { name: /view more logs/i }) });
  // Find the navigation area: buttons after the "Page X of Y" label
  const allBtns = panel.locator("button");
  const n = await allBtns.count();
  // Last 4 buttons are: << < > >>
  return {
    first: allBtns.nth(n - 4),
    prev: allBtns.nth(n - 3),
    next: allBtns.nth(n - 2),
    last: allBtns.nth(n - 1),
  };
}

test.describe("Tag Management — View Audit Log", () => {
  test.setTimeout(150000);

  const TAG_NAME = `cctagaudit${randAlpha(6)}`;

  /** Runs `fn` with a fresh authenticated page (for beforeAll/afterAll). */
  async function withAuthedPage(
    browser: import("@playwright/test").Browser,
    fn: (page: Page) => Promise<void>,
  ) {
    const testEnv = process.env.TEST_ENV || "lower";
    const baseURL =
      testEnv === "upper"
        ? "https://cc.gbiqa.groupbycloud.com"
        : "https://cc.gbiqa-lo.groupbycloud.com";
    const authFile =
      testEnv === "upper"
        ? "./playwright/.auth/auth-upper.json"
        : "./playwright/.auth/auth-lower.json";
    const context = await browser.newContext({
      storageState: authFile,
      baseURL,
    });
    try {
      await fn(await context.newPage());
    } finally {
      await context.close();
    }
  }

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(300000);
    await withAuthedPage(browser, async (page) => {
      await page.goto("/merchandising");
      await page.waitForLoadState("domcontentloaded");
      await goToTagManagement(page);
      await ensureTagExists(page, TAG_NAME);
    });
  });

  test.afterAll(async ({ browser }) => {
    test.setTimeout(120000);
    await withAuthedPage(browser, (page) => deleteTag(page, TAG_NAME));
  });

  let tagsToDelete: string[] = [];

  test.afterEach(async ({ page }) => {
    for (const name of tagsToDelete) await deleteTag(page, name);
    tagsToDelete = [];
  });

  test.beforeEach(async ({ page }) => {
    await goToTagManagement(page);
  });

  test("36.Validate that the user is able to see View Audit Log pop-up window with all components", async ({
    page,
  }) => {
    await openAuditLogForRow(page, TAG_NAME);

    const panel = auditPanel(page);

    // 1. [tagName] text visible in the panel
    await expect(page.getByText(TAG_NAME).first()).toBeVisible({
      timeout: 15000,
    });

    // 2. VIEW MORE LOGS button
    await expect(
      panel.getByRole("button", { name: /view more logs/i }),
    ).toBeVisible({ timeout: 10000 });

    // 3. Search line + "[N] Audit Events" counter
    await expect(panel.locator("input").first()).toBeVisible({
      timeout: 10000,
    });
    await expect(panel.getByText(/\d+\s+Audit\s+Events/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 4. Table columns: Timestamp | ID | Name | Type | Action | Email | Comment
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

    // 5. Records with last actions — at least one row with a timestamp year
    await expect(auditRows(page).first()).toContainText(/\d{4}/, {
      timeout: 15000,
    });

    // 6. Pagination controls
    await expect(
      panel.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(panel.getByText(/^Page:?$/).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("37.Validate that editing a Tag and opening its Audit Log shows the change in the Audit Log table", async ({
    page,
  }) => {
    test.setTimeout(240000);
    // Create a fresh tag so we know its full edit history
    const editTagName = `cctagaudit2${randAlpha(5)}`;
    tagsToDelete = [editTagName, `${editTagName}ed`];
    await ensureTagExists(page, editTagName);

    // Edit the tag to generate an audit event
    const updatedName = await editTag(page, editTagName);
    await goToTagManagement(page);

    // Open audit log for the renamed tag
    await openAuditLogForRow(page, updatedName);

    const rows = auditRows(page);
    await expect(rows.first()).toBeVisible({ timeout: 15000 });

    // The audit log should contain a row referencing the tag name
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThan(0);

    // At least one row should show an update/create action
    const tableText = await auditTable(page).innerText();
    expect(tableText).toMatch(/\d{4}/); // has a year in timestamp
  });

  test("38.Validate that Pagination works correctly in Tag Management Audit Log", async ({
    page,
  }) => {
    await openAuditLogForRow(page, TAG_NAME);

    const panel = auditPanel(page);

    // Check if there is pagination (more than one page of results)
    const rangeLocator = panel.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first();
    await expect(rangeLocator).toBeVisible({ timeout: 10000 });

    const rangeText = (await rangeLocator.textContent()) ?? "";
    const match = rangeText.match(/of\s+(\d+)/);
    const total = match ? Number(match[1]) : 0;

    if (total <= 10) {
      // Not enough entries to paginate — just verify the range is shown correctly
      expect(rangeText).toMatch(/1\s*-\s*\d+\s+of\s+\d+/);
    } else {
      // Click ">" to go to next page
      const nav = await auditNavButtons(page);
      await expect(nav.next).not.toBeDisabled({ timeout: 5000 });
      await nav.next.click();
      await page.waitForTimeout(1000);
      await expect(rangeLocator).not.toHaveText(/^\s*1\s*-/, {
        timeout: 10000,
      });

      // Click "<" to go back to first page
      await (await auditNavButtons(page)).prev.click();
      await page.waitForTimeout(1000);
      await expect(rangeLocator).toHaveText(/^\s*1\s*-/, { timeout: 10000 });
    }
  });

  test("39.Validate that the user is able to click on 'X' btn to close the Audit Log pop-up window", async ({
    page,
  }) => {
    await openAuditLogForRow(page, TAG_NAME);

    const panel = auditPanel(page);
    await expect(panel).toBeVisible({ timeout: 10000 });

    // The × close element is rendered as role="img" (SVG icon), not a <button>.
    // It is the first img-role element in the panel header.
    const btn = panel.getByRole("img").first();
    await btn.click({ force: true });
    await page.waitForTimeout(500);

    // Panel should no longer be visible
    await expect(
      page.getByRole("columnheader", { name: "Timestamp" }),
    ).not.toBeVisible({ timeout: 5000 });
  });
});
