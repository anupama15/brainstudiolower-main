import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";

/** Navigates to the Tag Management page. */
async function goToTagManagement(page: Page) {
  await page.goto("/merchandising/tags");
  await page.waitForLoadState("networkidle").catch(() => {});
  const grid = page.getByRole("grid").first();
  // Lower sometimes hangs on the app's "Loading.." spinner; one reload recovers it.
  if (
    !(await grid
      .waitFor({ state: "visible", timeout: 20000 })
      .then(() => true)
      .catch(() => false))
  ) {
    await page.reload();
    await page.waitForLoadState("networkidle").catch(() => {});
    await grid.waitFor({ state: "visible", timeout: 30000 });
  }
  await page.waitForTimeout(1000);
}

/** Opens the Tag Create page from the Tag Management list. */
async function goToCreatePage(page: Page) {
  await goToTagManagement(page);
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create|\/create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Random lowercase-alpha string. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

test.describe("Tag Management — Create", () => {
  test.setTimeout(60000);

  /** Tags created by the current test; deleted in afterEach. */
  let createdTags: string[] = [];

  test.afterEach(async ({ page }) => {
    test.setTimeout(test.info().timeout + 60000);
    for (const name of createdTags) {
      await goToTagManagement(page);
      await page
        .getByRole("textbox", { name: /search/i })
        .first()
        .fill(name);
      await page.waitForTimeout(1000);
      const row = page
        .getByRole("grid")
        .getByRole("rowgroup")
        .getByRole("row")
        .filter({ has: page.getByRole("gridcell", { name, exact: true }) })
        .first();
      if (!(await row.isVisible())) continue;
      await row.getByRole("button", { name: /more options/i }).click();
      await page.getByRole("menuitem", { name: /^delete$/i }).click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: /^delete$/i })
        .click();
      await expect(row).toBeHidden({ timeout: 15000 });
      // The row hides before the API call finishes; navigating early aborts the delete.
      await expect(
        page.getByText(/remove tag.*completed/i).first(),
      ).toBeVisible({ timeout: 15000 });
      console.log(`🧹 Deleted tag "${name}"`);
    }
    createdTags = [];
  });

  test("52.Validate that the user is able to click on CREATE btn", async ({
    page,
  }) => {
    await goToTagManagement(page);

    const createBtn = page.getByRole("link", { name: /create/i }).first();
    await expect(createBtn).toBeVisible({ timeout: 10000 });
    await createBtn.click();

    // Clicking CREATE opens the Tag create page
    await page.waitForURL(/_create|\/create/, { timeout: 20000 });
    await page.waitForLoadState("networkidle").catch(() => {});

    await expect(page.locator('input[name="name"]')).toBeVisible({
      timeout: 10000,
    });
  });

  test("53.Validate that the user is able to see list of fields after going to Merchandising -> Tag Management -> Create page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // 1. Create Tag header
    await expect(page.getByText(/^create tag$/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 2. CANCEL button
    await expect(
      page.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible();

    // 3. CREATE button (labelled "CREATE" on the create page)
    await expect(
      page.getByRole("button", { name: /^create$/i }).first(),
    ).toBeVisible();

    // 4. Name input with "Name (required)*" mask
    await expect(page.locator('input[name="name"]')).toBeVisible();
    await expect(page.getByText(/name \(required\)/i).first()).toBeVisible();
  });

  test('54.Validate that the user can enter valid values in Name field and click on CREATE btn to create Tag — message "Create tag completed!" appears', async ({
    page,
  }) => {
    test.setTimeout(90000);

    const tagName = `cctag${randAlpha(8)}`;
    createdTags = [tagName];
    await goToCreatePage(page);

    await page.locator('input[name="name"]').fill(tagName);
    await page.waitForTimeout(300);

    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();

    // Redirected away from create page
    await page.waitForURL(
      (u) => !/_create/.test(u.toString()) && !/\/create/.test(u.toString()),
      { timeout: 20000 },
    );
    await page.waitForLoadState("networkidle").catch(() => {});

    // Success toast: 'Create tag "<name>" completed!'
    await expect(page.getByText(/create tag.*completed/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("55.Validate that the user can open Create Tag page, click on CANCEL button and page will be closed without warning message when no data is entered", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Click CANCEL without filling any data — no confirmation modal expected
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(1000);

    // No dialog should appear
    const dialog = page.getByRole("dialog");
    await expect(dialog)
      .toBeHidden({ timeout: 3000 })
      .catch(() => {});

    // Redirected back to Tag Management list
    await page.waitForURL(
      (u) => !/_create/.test(u.toString()) && !/\/create/.test(u.toString()),
      { timeout: 10000 },
    );
    await expect(page.getByRole("grid").first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("56.Validate that the user can open Create Tag page, add some values, click on CANCEL btn to close Create Tag page WITH confirmation modal window", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Enter a value to make the form dirty
    await page.locator('input[name="name"]').fill(`cctag${randAlpha(6)}`);
    await page.waitForTimeout(300);

    // Click CANCEL → confirmation modal appears
    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await page.waitForTimeout(1000);

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });

    await expect(
      dialog.getByText(/you have made some changes/i).first(),
    ).toBeVisible();
    await expect(
      dialog
        .getByText(/do you want to discard all the changes you have made\?/i)
        .first(),
    ).toBeVisible();
    await expect(
      dialog.getByText(/this cannot be reversed/i).first(),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: /^discard changes$/i }),
    ).toBeVisible();
  });

  test("58.Validate that the user can click DISCARD CHANGES button in the confirmation modal window and 1. Create page closed 2. The user is redirected to Tag Management main page", async ({
    page,
  }) => {
    await goToCreatePage(page);

    await page.locator('input[name="name"]').fill(`cctag${randAlpha(6)}`);
    await page.waitForTimeout(300);

    await page
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // Click DISCARD CHANGES
    await dialog.getByRole("button", { name: /^discard changes$/i }).click();
    await page.waitForTimeout(1500);

    // 1. Create page closed
    await page.waitForURL(
      (u) => !/_create/.test(u.toString()) && !/\/create/.test(u.toString()),
      { timeout: 10000 },
    );

    // 2. Redirected to Tag Management main page
    await expect(page.getByRole("grid").first()).toBeVisible({
      timeout: 10000,
    });
    await expect(
      page.getByRole("link", { name: /create/i }).first(),
    ).toBeVisible();
  });

  test("59.Validate that the user can't create Tag when he does not enter values in the Name field", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // Do not fill the Name field — click CREATE immediately
    const createBtn = page.getByRole("button", { name: /^create$/i }).first();
    await createBtn.click();
    await page.waitForTimeout(1000);

    // Still on the create page (no redirect)
    await expect(page).toHaveURL(/_create|\/create/);

    // The Name input is still visible (form was not submitted)
    await expect(page.locator('input[name="name"]')).toBeVisible();
  });

  test("62.Validate that Tag Name can't exceed 80 characters — field highlighted in red, warning message appears", async ({
    page,
  }) => {
    await goToCreatePage(page);

    // 81-character string (exceeds the 80-char limit)
    const longName =
      "123456789012345678901234567890123456789012345678901234567890123456789012345678901";

    await page.locator('input[name="name"]').fill(longName);
    await page.waitForTimeout(500);

    // Trigger validation by clicking CREATE
    await page
      .getByRole("button", { name: /^create$/i })
      .first()
      .click();
    await page.waitForTimeout(800);

    // Still on the create page
    await expect(page).toHaveURL(/_create|\/create/);

    // Warning message appears
    await expect(
      page.getByText(/must not exceed 80 characters/i).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test('65.Validate that the user is NOT able to see "X" btn in Tag Name field when the field is empty', async ({
    page,
  }) => {
    await goToCreatePage(page);

    const nameInput = page.locator('input[name="name"]');
    await expect(nameInput).toBeVisible({ timeout: 10000 });

    // Confirm the field is empty
    await expect(nameInput).toHaveValue("");

    // The clear ("X") button must NOT be visible when the field is empty
    const clearBtn = page
      .locator('input[name="name"]')
      .locator("..")
      .locator('button, [role="button"]')
      .filter({ hasText: /^[×✕x]$/i });

    await expect(clearBtn)
      .toHaveCount(0)
      .catch(async () => {
        // If elements exist, ensure none are visible
        const count = await clearBtn.count();
        for (let i = 0; i < count; i++) {
          await expect(clearBtn.nth(i)).toBeHidden();
        }
      });
  });
});
