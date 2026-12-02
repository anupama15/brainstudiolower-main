import { test, expect } from "../fixtures/auth";

// Known translations of "Audit Log" label across supported languages
const AUDIT_LOG_LABEL_TRANSLATIONS = [
  "Audit Log", // English
  "Journal d'audit", // French
  "Audit-Protokoll", // German
  "Registro de auditoría", // Spanish
  "Log de auditoria", // Portuguese
  "Registro di controllo", // Italian
  "Auditlogboek", // Dutch
  "監査ログ", // Japanese
  "审计日志", // Chinese
];

/** Opens the user menu from /merchandising and returns the Audit Log item locator. */
async function openMenuGetAuditLogItem(page: any) {
  await page.goto("/merchandising");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);

  const userIcon = page.locator("header").getByRole("button").last();
  await expect(userIcon).toBeVisible({ timeout: 40000 });
  await userIcon.click();
  await page.waitForTimeout(500);

  for (const label of AUDIT_LOG_LABEL_TRANSLATIONS) {
    const candidate = page.getByText(label, { exact: true }).first();
    if (await candidate.isVisible({ timeout: 500 }).catch(() => false)) {
      return candidate;
    }
  }
  throw new Error("Audit Log menu item not found in any supported language");
}

/** Navigates to the Audit Log page via the user menu. */
async function navigateToAuditLog(page: any) {
  const item = await openMenuGetAuditLogItem(page);
  await item.click();
  await page.waitForLoadState("networkidle");
  // Close the user menu if it is still open (MUI modal backdrop would block interactions)
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
}

test.describe("Audit Log", () => {
  test.setTimeout(90000);

  test("16[CC] Validate that the user is able to click on Audit Log button", async ({
    page,
  }) => {
    const auditLogBtn = await openMenuGetAuditLogItem(page);
    await expect(auditLogBtn).toBeVisible({ timeout: 10000 });
    await auditLogBtn.click();
    await page.waitForLoadState("networkidle");
  });

  test("17[CC] Validate that the Audit Log button is fully clickable", async ({
    page,
  }) => {
    const auditLogBtn = await openMenuGetAuditLogItem(page);
    await expect(auditLogBtn).toBeVisible({ timeout: 10000 });
    await expect(auditLogBtn).toBeEnabled();

    const box = await auditLogBtn.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);
  });

  test("18[CC] Validate that the user is redirected to Audit Log page", async ({
    page,
  }) => {
    const auditLogBtn = await openMenuGetAuditLogItem(page);
    await auditLogBtn.click();
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL(/auditLog/i, { timeout: 10000 });
  });

  test("19[CC] Validate that Audit Log page includes all required fields", async ({
    page,
  }) => {
    await navigateToAuditLog(page);

    // 1. Audit Log header
    await expect(
      page.getByRole("heading", { name: /audit log/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 2. Subtitle text
    await expect(
      page
        .getByText(/view activity across your organization('s)? areas/i)
        .first(),
    ).toBeVisible({ timeout: 10000 });

    // 3. Search input and audit events count
    await expect(
      page.locator('input[placeholder*="Search" i]').first(),
    ).toBeVisible({ timeout: 10000 });

    await expect(page.getByText(/\d+\s+audit events/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 4. Area label and All Areas drop-down
    await expect(page.getByText("Area", { exact: true }).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(
      page
        .getByRole("combobox", { name: /area/i })
        .or(page.getByText(/all areas/i).first()),
    ).toBeVisible({ timeout: 10000 });

    // 5. Type label and All Types drop-down
    await expect(page.getByText("Type", { exact: true }).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(
      page
        .getByRole("combobox", { name: /type/i })
        .or(page.getByText(/all types/i).first()),
    ).toBeVisible({ timeout: 10000 });

    // 6. Action label and All Actions drop-down
    await expect(page.getByText("Action", { exact: true }).first()).toBeVisible(
      { timeout: 10000 },
    );
    await expect(
      page
        .getByRole("combobox", { name: /action/i })
        .or(page.getByText(/all actions/i).first()),
    ).toBeVisible({ timeout: 10000 });

    // 7. User label and All Users drop-down
    await expect(page.getByText("User", { exact: true }).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(
      page
        .getByRole("combobox", { name: /user/i })
        .or(page.getByText(/all users/i).first()),
    ).toBeVisible({ timeout: 10000 });

    // 8. Start Date input (MUI custom placeholder, not a standard HTML label/placeholder)
    await expect(
      page.getByText("Start Date", { exact: true }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 9. End Date input
    await expect(
      page.getByText("End Date", { exact: true }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 10. Table with expected column headers
    await expect(
      page.locator("table, [role='grid'], [role='table']").first(),
    ).toBeVisible({ timeout: 10000 });

    for (const col of [
      "Timestamp",
      "ID",
      "Name",
      "Type",
      "Action",
      "Email",
      "Comment",
    ]) {
      await expect(
        page.getByRole("columnheader", { name: new RegExp(col, "i") }).first(),
      ).toBeVisible({ timeout: 10000 });
    }

    // 11. Pagination
    await expect(
      page
        .locator('[aria-label*="pagination" i], [role="navigation"], nav')
        .first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("20[CC] Validate that RESET FILTERS button appears after selecting a filter", async ({
    page,
  }) => {
    await navigateToAuditLog(page);

    const resetBtn = page
      .getByRole("button", { name: /reset filters/i })
      .first();

    // Helper: open a dropdown, click its first real option (the li immediately after "All X"),
    // verify RESET FILTERS appears, then reset for the next scenario.
    async function testDropdown(triggerText: string) {
      await expect(resetBtn).not.toBeVisible();
      await page.getByText(triggerText).first().click();
      await page.waitForTimeout(500);
      // CSS adjacent sibling: li containing "All X" text, then its next sibling li = first real option
      const firstRealItem = page
        .locator(`li:has-text("${triggerText}") + li`)
        .first();
      await firstRealItem.waitFor({ state: "visible", timeout: 5000 });
      await firstRealItem.click();
      await page.waitForTimeout(300);
      await expect(resetBtn).toBeVisible({ timeout: 10000 });
      await resetBtn.click();
      await page.waitForTimeout(300);
    }

    // --- Area dropdown ---
    await testDropdown("All Areas");

    // --- Type dropdown ---
    await testDropdown("All Types");

    // --- Action dropdown ---
    await testDropdown("All Actions");

    // --- User dropdown ---
    await testDropdown("All Users");

    // --- Start Date input ---
    await expect(resetBtn).not.toBeVisible();
    const startDateInput = page
      .locator('input[placeholder="MM-DD-YYYY"]')
      .first();
    await expect(startDateInput).toBeVisible({ timeout: 10000 });
    await startDateInput.click();
    await page.waitForTimeout(200);
    await page.keyboard.type("01-01-2025");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    await expect(resetBtn).toBeVisible({ timeout: 10000 });
    await resetBtn.click();
    await page.waitForTimeout(300);

    // --- End Date input ---
    await expect(resetBtn).not.toBeVisible();
    const endDateInput = page.locator('input[placeholder="MM-DD-YYYY"]').last();
    await expect(endDateInput).toBeVisible({ timeout: 10000 });
    await endDateInput.click();
    await page.waitForTimeout(200);
    await page.keyboard.type("12-31-2025");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(500);
    await expect(resetBtn).toBeVisible({ timeout: 10000 });
  });
});
