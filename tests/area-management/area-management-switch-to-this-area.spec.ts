import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Navigates to the Area Management page. */
async function goToAreaManagement(page: Page) {
  await page.goto("/merchandising/areas");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Wait for the table to be ready
  await page
    .getByText(/^loading$/i)
    .first()
    .waitFor({ state: "hidden", timeout: 20000 })
    .catch(() => {});
  await page.waitForTimeout(500);
}

test.describe("Area Management — Switch to this area", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToAreaManagement(page);
  });

  test("31 Validate that Switch to this area btn is ENabled if the user is NOT in current Area", async ({
    page,
  }) => {
    const { area } = getTestTarget();

    // Filter to user-owned areas so every row has an accessible ⋮ button
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(600);
    await page
      .getByText(/loading/i)
      .first()
      .waitFor({ state: "hidden", timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(400);

    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });
    const rowCount = await rows.count();

    // Find the first row that is NOT the currently active area —
    // its "Switch to this area" button must be enabled.
    let foundEnabled = false;
    for (let i = 0; i < rowCount; i++) {
      const row = rows.nth(i);
      const rowText = (await row.textContent()) ?? "";
      // Skip the current area — it is expected to have the button disabled
      if (rowText.includes(area)) continue;

      await row.hover();
      await page.waitForTimeout(200);

      const moreBtn = row.locator(
        ".MuiTableCell-alignRight .MuiBox-root .MuiButtonBase-root",
      );
      if (!(await moreBtn.isVisible({ timeout: 1000 }).catch(() => false)))
        continue;

      await moreBtn.click();
      await page.waitForTimeout(300);

      const menu = page.getByRole("menu").first();
      if (!(await menu.isVisible({ timeout: 2000 }).catch(() => false)))
        continue;

      const switchItem = menu.getByRole("menuitem", {
        name: /switch to this area/i,
      });
      await expect(switchItem).toBeVisible({ timeout: 5000 });
      await expect(switchItem).not.toHaveAttribute("aria-disabled", "true");
      foundEnabled = true;
      break;
    }

    expect(
      foundEnabled,
      "Could not find a non-current area with an enabled Switch to this area button",
    ).toBe(true);
  });

  test("32 Validate that clicking on Switch to this area btn redirects user to /collection/area Home page in current window tab", async ({
    page,
  }) => {
    // Filter to user-owned areas so every row has an enabled ⋮ button
    await page
      .getByRole("checkbox", { name: /only my areas/i })
      .first()
      .click();
    await page.waitForTimeout(600);
    await page
      .getByText(/loading/i)
      .first()
      .waitFor({ state: "hidden", timeout: 15000 })
      .catch(() => {});
    await page.waitForTimeout(400);

    const rows = page.locator("table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    // Find the first row whose "Switch to this area" menu item is enabled
    // (the currently active area has it disabled)
    let switchableAreaName = "";
    const rowCount = await rows.count();

    for (let i = 0; i < rowCount; i++) {
      const row = rows.nth(i);
      await row.hover();
      await page.waitForTimeout(200);

      const moreBtn = row.locator(
        ".MuiTableCell-alignRight .MuiBox-root .MuiButtonBase-root",
      );
      if (!(await moreBtn.isVisible({ timeout: 1000 }).catch(() => false)))
        continue;

      await moreBtn.click();
      await page.waitForTimeout(300);

      const menu = page.getByRole("menu").first();
      if (!(await menu.isVisible({ timeout: 2000 }).catch(() => false)))
        continue;

      const switchItem = menu.getByRole("menuitem", {
        name: /switch to this area/i,
      });
      const isDisabled = await switchItem
        .evaluate((el) => el.getAttribute("aria-disabled") === "true")
        .catch(() => true);

      if (!isDisabled) {
        switchableAreaName =
          (await row.locator("td").nth(1).textContent()) ?? "";
        switchableAreaName = switchableAreaName.trim();
        break;
      }

      // Close menu and try next row
      await page.keyboard.press("Escape");
      await page.waitForTimeout(200);
    }

    expect(switchableAreaName).not.toBe("");

    // The menu is already open on the switchable row — register popup listener
    let popupOpened = false;
    page.once("popup", () => {
      popupOpened = true;
    });

    const menu = page.getByRole("menu").first();
    await menu.getByRole("menuitem", { name: /switch to this area/i }).click();

    // Navigation must happen in the same tab — URL leaves /areas
    await page.waitForURL((url) => !url.pathname.includes("/areas"), {
      timeout: 15000,
    });

    // No new tab/popup should have been opened
    expect(popupOpened).toBe(false);

    // Should land on the merchandising home page
    expect(page.url()).toContain("/merchandising");
    expect(page.url()).not.toContain("/areas");

    // Wait for the header bar to render
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(800);

    // The AREA dropdown in the top header bar should reflect the area we switched to
    const areaDropdown = page
      .locator("text=AREA")
      .locator("..")
      .getByText(switchableAreaName, { exact: true });

    await expect(areaDropdown.first()).toBeVisible({ timeout: 10000 });
  });
});
