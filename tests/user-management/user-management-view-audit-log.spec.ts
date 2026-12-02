import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function goToUserManagement(page: Page) {
  await page.goto("/merchandising/users");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** The audit log panel — identified by "View More Logs" button + Timestamp column header. */
function auditPanel(page: Page) {
  return page
    .locator("div")
    .filter({ has: page.getByRole("button", { name: /view more logs/i }) })
    .filter({ has: page.getByRole("columnheader", { name: "Timestamp" }) })
    .last();
}

/** Opens the "..." menu → View Audit Logs for the first table row. */
async function openAuditLogModal(page: Page): Promise<string> {
  const firstRow = page
    .getByRole("grid")
    .getByRole("rowgroup")
    .getByRole("row")
    .first();
  await expect(firstRow).toBeVisible({ timeout: 10000 });

  // Capture the user name for assertion
  const userName = (
    await firstRow.getByRole("gridcell").nth(2).innerText()
  ).trim();

  await firstRow.hover();
  await page.waitForTimeout(300);
  await firstRow.getByRole("button").last().click({ force: true });
  await page.waitForTimeout(300);

  await page
    .getByRole("menuitem", { name: /audit log/i })
    .first()
    .click();
  await page.waitForTimeout(500);

  return userName;
}

// ─── Tests ───────────────────────────────────────────────────────────────────

test.describe("User Management — View Audit Log", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToUserManagement(page);
  });

  test('UM-AL-01[CC] Validate that clicking "View Audit Logs" opens the Audit Log modal', async ({
    page,
  }) => {
    await openAuditLogModal(page);

    await expect(auditPanel(page)).toBeVisible({ timeout: 15000 });
  });

  test("UM-AL-02[CC] Validate that the Audit Log modal title contains the user name", async ({
    page,
  }) => {
    const userName = await openAuditLogModal(page);

    const panel = auditPanel(page);
    await expect(panel).toBeVisible({ timeout: 10000 });

    if (userName) {
      await expect(panel).toContainText(userName, { timeout: 5000 });
    }
  });

  test("UM-AL-03[CC] Validate that the Audit Log modal contains the Audit Events count label", async ({
    page,
  }) => {
    await openAuditLogModal(page);

    const panel = auditPanel(page);
    await expect(panel).toBeVisible({ timeout: 10000 });

    // The modal shows "N Audit Events" next to the search box (e.g. "24 Audit Events")
    await expect(panel.getByText(/audit events?/i).first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("UM-AL-04[CC] Validate that the Audit Log modal can be closed with the close button", async ({
    page,
  }) => {
    await openAuditLogModal(page);

    await expect(auditPanel(page)).toBeVisible({ timeout: 10000 });

    // The × close button in @groupby/ui-components Modal renders as an SVG icon (role="img"),
    // not role="button". It is the first SVG element in the modal panel header.
    await auditPanel(page).locator("svg").first().click();
    await page.waitForTimeout(500);

    await expect(auditPanel(page)).not.toBeVisible({ timeout: 5000 });
  });

  test.skip("UM-AL-05[CC] Validate that the Audit Log modal can be closed by pressing Escape", async ({
    page,
  }) => {
    await openAuditLogModal(page);

    await expect(auditPanel(page)).toBeVisible({ timeout: 10000 });

    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);

    await expect(auditPanel(page)).not.toBeVisible({ timeout: 5000 });
  });

  test("UM-AL-06[CC] Validate that the Audit Log modal shows a search input or event list", async ({
    page,
  }) => {
    await openAuditLogModal(page);

    const panel = auditPanel(page);
    await expect(panel).toBeVisible({ timeout: 10000 });

    // The audit log panel should contain either a search field or a list of events
    const hasSearch = await panel
      .locator('input[type="search"], input[placeholder*="search" i]')
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    const hasList = await panel
      .locator("table, [role='list'], [role='listitem']")
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);

    const hasContent = await panel
      .getByText(/no.*data|no.*event|action|type|date/i)
      .first()
      .isVisible({ timeout: 5000 })
      .catch(() => false);

    expect(hasSearch || hasList || hasContent).toBe(true);
  });

  test("UM-AL-07[CC] Validate that the Audit Log modal does not navigate away from the User Management page", async ({
    page,
  }) => {
    await openAuditLogModal(page);

    await expect(auditPanel(page)).toBeVisible({ timeout: 10000 });

    // URL should still be the user management list page
    expect(page.url()).toMatch(/\/merchandising\/users/);

    await page.keyboard.press("Escape");
  });
});
