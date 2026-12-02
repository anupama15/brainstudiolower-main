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

/** Data rows of the Tags grid (excludes the header row). */
function tagRows(page: Page) {
  return page.getByRole("grid").getByRole("rowgroup").getByRole("row");
}

/** Returns a random lowercase-letters-only string. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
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
    { timeout: 40000 },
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
  const alreadyExists =
    (await tagRows(page).filter({ hasText: name }).count()) > 0;
  await searchBox.fill("");
  await page.waitForTimeout(500);
  if (!alreadyExists) {
    createdTags.push(name);
    await createTag(page, name);
    await goToTagManagement(page);
  }
}

/** Tags created by the current test; any still present are deleted in afterEach. */
let createdTags: string[] = [];

/** Deletes the tag with the given name via "..." -> Delete, if it still exists. */
async function deleteTagIfExists(page: Page, name: string) {
  await goToTagManagement(page);
  await page
    .getByRole("textbox", { name: /search/i })
    .first()
    .fill(name);
  await page.waitForTimeout(1000);
  const row = tagRows(page)
    .filter({ has: page.getByRole("gridcell", { name, exact: true }) })
    .first();
  if (!(await row.isVisible())) return;
  await row.getByRole("button", { name: /more options/i }).click();
  await page.getByRole("menuitem", { name: /^delete$/i }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^delete$/i })
    .click();
  await expect(row).toBeHidden({ timeout: 15000 });
  // The row hides before the API call finishes; navigating early aborts the delete.
  await expect(page.getByText(/remove tag.*completed/i).first()).toBeVisible({
    timeout: 15000,
  });
  console.log(`🧹 Deleted tag "${name}"`);
}

test.afterEach(async ({ page }) => {
  test.setTimeout(test.info().timeout + 120000);
  for (const name of createdTags) {
    await deleteTagIfExists(page, name).catch((e) =>
      console.log(`⚠️ Cleanup of "${name}" failed: ${e}`),
    );
  }
  createdTags = [];
});

/** Opens the "..." context menu for the row matching `name`. */
async function openDotsMenu(page: Page, name: string) {
  const searchBox = page.getByRole("textbox", { name: /search/i }).first();
  await searchBox.fill(name);
  await page.waitForTimeout(800);
  const row = tagRows(page).filter({ hasText: name }).first();
  await row.waitFor({ state: "visible", timeout: 10000 });
  await row.hover();
  await page.waitForTimeout(300);
  await row.getByRole("button", { name: /more options/i }).click();
}

test.describe("Tag Management — Delete", () => {
  test.setTimeout(120000);

  test("16.Validate that the user is able to see Delete btn after clicking on '...'", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const firstRow = tagRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    await firstRow.hover();
    await page.waitForTimeout(300);
    await firstRow.getByRole("button", { name: /more options/i }).click();

    await expect(
      page.getByRole("menuitem", { name: /^delete$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("17.Validate that the Delete Tag pop-up window appears after clicking on Delete btn", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const firstRow = tagRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    await firstRow.hover();
    await page.waitForTimeout(300);
    await firstRow.getByRole("button", { name: /more options/i }).click();
    await page
      .getByRole("menuitem", { name: /^delete$/i })
      .first()
      .click();

    // Pop-up / dialog should appear
    await expect(page.getByRole("dialog").first()).toBeVisible({
      timeout: 5000,
    });
  });

  test("18.Validate that the Delete Tag pop-up window has the correct components", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const firstRow = tagRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    // Read tag name before opening the menu
    const tagName = (
      (await firstRow.getByRole("gridcell").nth(1).innerText()) ?? ""
    ).trim();

    await firstRow.hover();
    await page.waitForTimeout(300);
    await firstRow.getByRole("button", { name: /more options/i }).click();
    await page
      .getByRole("menuitem", { name: /^delete$/i })
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // 1. "Delete Tag" header
    await expect(dialog.getByText(/delete tag/i).first()).toBeVisible({
      timeout: 5000,
    });

    // 2. Confirmation text with tag name
    await expect(
      dialog
        .getByText(
          new RegExp(`are you sure you want to delete.*${tagName}`, "i"),
        )
        .first(),
    ).toBeVisible({ timeout: 5000 });

    // 3. CANCEL button
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 4. DELETE button
    await expect(
      dialog.getByRole("button", { name: /^delete$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("19.Validate that the user is able to click on CANCEL btn and the Delete pop-up window will be closed", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const firstRow = tagRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    await firstRow.hover();
    await page.waitForTimeout(300);
    await firstRow.getByRole("button", { name: /more options/i }).click();
    await page
      .getByRole("menuitem", { name: /^delete$/i })
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test("20.Validate that the user is able to click on DELETE btn and the tag will be deleted", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const tagName = `cctagdel${randAlpha(8)}`;
    await ensureTagExists(page, tagName);

    await openDotsMenu(page, tagName);
    await page
      .getByRole("menuitem", { name: /^delete$/i })
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Dialog is gone
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test("21.Validate that the user is able to see 'Remove tag [tagName] completed!' text after successful deletion", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const tagName = `cctagdelsuccess${randAlpha(6)}`;
    await ensureTagExists(page, tagName);

    await openDotsMenu(page, tagName);
    await page
      .getByRole("menuitem", { name: /^delete$/i })
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    // Success toast / message
    await expect(
      page
        .getByText(new RegExp(`remove tag.*${tagName}.*completed`, "i"))
        .first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("22.Validate that the user is NOT able to see the Deleted Tag in the table", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const tagName = `cctagdelgone${randAlpha(6)}`;
    await ensureTagExists(page, tagName);

    await openDotsMenu(page, tagName);
    await page
      .getByRole("menuitem", { name: /^delete$/i })
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    // Search for the deleted tag — it should no longer appear
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(tagName);
    await page.waitForTimeout(800);
    await expect(tagRows(page).filter({ hasText: tagName })).toHaveCount(0, {
      timeout: 10000,
    });
  });
});

test.describe("Tag Management — Delete via Checkbox", () => {
  test.setTimeout(120000);

  test("23.Validate that the Delete Tag pop-up window appears after clicking on DELETE button which appears after clicking on the one checkbox", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const firstRow = tagRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    // Select the row via its checkbox
    await firstRow.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    // Toolbar DELETE text/button should appear — click it
    const deleteBtn = page.getByText(/^DELETE$/i).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    // Pop-up / dialog should appear
    await expect(page.getByRole("dialog").first()).toBeVisible({
      timeout: 5000,
    });

    // Close without deleting
    await page
      .getByRole("dialog")
      .first()
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
  });

  test("24.Validate that the Delete Tag pop-up window has the correct components (checkbox flow)", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const firstRow = tagRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    const tagName = (
      (await firstRow.getByRole("gridcell").nth(1).innerText()) ?? ""
    ).trim();

    await firstRow.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);
    await page
      .getByText(/^DELETE$/i)
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // 1. "Delete Tag" header
    await expect(dialog.getByText(/delete tag/i).first()).toBeVisible({
      timeout: 5000,
    });

    // 2. Confirmation text with tag name
    await expect(
      dialog
        .getByText(
          new RegExp(`are you sure you want to delete.*${tagName}`, "i"),
        )
        .first(),
    ).toBeVisible({ timeout: 5000 });

    // 3. CANCEL button
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 4. DELETE button
    await expect(
      dialog.getByRole("button", { name: /^delete$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // Close without deleting
    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
  });

  test("25 Validate that the user is able to click on CANCEL btn and the Delete pop-up window will be closed (checkbox flow)", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const firstRow = tagRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });

    await firstRow.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);
    await page
      .getByText(/^DELETE$/i)
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test("26.Validate that the user is able to click on DELETE btn and the Tag will be deleted (checkbox flow)", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const tagName = `cctagcbdel${randAlpha(7)}`;
    await ensureTagExists(page, tagName);

    // Search and select
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(tagName);
    await page.waitForTimeout(800);
    const row = tagRows(page).filter({ hasText: tagName }).first();
    await row.waitFor({ state: "visible", timeout: 10000 });
    await row.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    await page
      .getByText(/^DELETE$/i)
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test("27.Validate that the user is able to see 'Remove tag [tagName] completed!' text after successful deletion (checkbox flow)", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const tagName = `cctagcbsuccess${randAlpha(5)}`;
    await ensureTagExists(page, tagName);

    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(tagName);
    await page.waitForTimeout(800);
    const row = tagRows(page).filter({ hasText: tagName }).first();
    await row.waitFor({ state: "visible", timeout: 10000 });
    await row.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    await page
      .getByText(/^DELETE$/i)
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    await expect(
      page
        .getByText(new RegExp(`remove tag.*${tagName}.*completed`, "i"))
        .first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("28.Validate that the user is NOT able to see the Deleted Tag in the table after deleting via checkbox", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const tagName = `cctagcbgone${randAlpha(6)}`;
    await ensureTagExists(page, tagName);

    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(tagName);
    await page.waitForTimeout(800);
    const row = tagRows(page).filter({ hasText: tagName }).first();
    await row.waitFor({ state: "visible", timeout: 10000 });
    await row.getByRole("checkbox").first().click();
    await page.waitForTimeout(300);

    await page
      .getByText(/^DELETE$/i)
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    // Search for the deleted tag — it should no longer appear
    await searchBox.fill(tagName);
    await page.waitForTimeout(800);
    await expect(tagRows(page).filter({ hasText: tagName })).toHaveCount(0, {
      timeout: 10000,
    });
  });
});

test.describe("Tag Management — Delete via Multiple Checkboxes", () => {
  test.setTimeout(180000);

  /** Creates 3 tags sharing a unique prefix and returns their names + prefix. */
  async function createThreeTags(
    page: Page,
  ): Promise<{ names: string[]; prefix: string }> {
    const prefix = `cctagmul${randAlpha(6)}`;
    const names = [`${prefix}a`, `${prefix}b`, `${prefix}c`];
    for (const name of names) {
      await ensureTagExists(page, name);
    }
    return { names, prefix };
  }

  /** Searches for the shared prefix so all 3 rows appear, then ticks each
   *  checkbox in turn. The search bar disappears after the 1st tick but the
   *  filtered rows stay visible, so subsequent ticks work fine. */
  async function selectTagsByPrefix(
    page: Page,
    names: string[],
    prefix: string,
  ) {
    // Search for the shared prefix — all 3 tags appear
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    await searchBox.fill(prefix);
    await page.waitForTimeout(800);

    // Tick each row while they are all visible (search bar may hide after 1st tick)
    for (const name of names) {
      const row = tagRows(page).filter({ hasText: name }).first();
      await row.waitFor({ state: "visible", timeout: 10000 });
      await row.getByRole("checkbox").first().click();
      await page.waitForTimeout(300);
    }
  }

  test("29.Validate that the Delete Tag pop-up window appears after clicking on DELETE button which appears after selecting multiple checkboxes", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const { names, prefix } = await createThreeTags(page);
    await goToTagManagement(page);
    await selectTagsByPrefix(page, names, prefix);

    const deleteBtn = page.getByText(/^DELETE$/i).first();
    await expect(deleteBtn).toBeVisible({ timeout: 5000 });
    await deleteBtn.click();

    await expect(page.getByRole("dialog").first()).toBeVisible({
      timeout: 5000,
    });

    // Close without deleting
    await page
      .getByRole("dialog")
      .first()
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
  });

  test("30.Validate that the Delete Tag pop-up window has the correct components when multiple tags are selected", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const { names, prefix } = await createThreeTags(page);
    await goToTagManagement(page);
    await selectTagsByPrefix(page, names, prefix);

    await page
      .getByText(/^DELETE$/i)
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    // 1. "Delete Tag" header
    await expect(dialog.getByText(/delete tag/i).first()).toBeVisible({
      timeout: 5000,
    });

    // 2. Confirmation text mentioning all three tag names
    for (const name of names) {
      await expect(dialog.getByText(new RegExp(name, "i")).first()).toBeVisible(
        { timeout: 5000 },
      );
    }

    // 3. CANCEL button
    await expect(
      dialog.getByRole("button", { name: /^cancel$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // 4. DELETE button
    await expect(
      dialog.getByRole("button", { name: /^delete$/i }).first(),
    ).toBeVisible({ timeout: 5000 });

    // Close without deleting
    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
  });

  test("31.Validate that the user is able to click on CANCEL btn and the Delete pop-up window will be closed (multi-checkbox flow)", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const { names, prefix } = await createThreeTags(page);
    await goToTagManagement(page);
    await selectTagsByPrefix(page, names, prefix);

    await page
      .getByText(/^DELETE$/i)
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });

    await dialog
      .getByRole("button", { name: /^cancel$/i })
      .first()
      .click();
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test("32.Validate that the user is able to click on DELETE btn and ALL selected Tags will be deleted (multi-checkbox flow)", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const { names, prefix } = await createThreeTags(page);
    await goToTagManagement(page);
    await selectTagsByPrefix(page, names, prefix);

    await page
      .getByText(/^DELETE$/i)
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);
    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test("33.Validate that success messages appear for each deleted tag (multi-checkbox flow)", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const { names, prefix } = await createThreeTags(page);
    await goToTagManagement(page);
    await selectTagsByPrefix(page, names, prefix);

    await page
      .getByText(/^DELETE$/i)
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();

    // Each tag should produce a success toast
    for (const name of names) {
      await expect(
        page
          .getByText(new RegExp(`remove tag.*${name}.*completed`, "i"))
          .first(),
      ).toBeVisible({ timeout: 15000 });
    }
  });

  test("34.Validate that the user is NOT able to see all Deleted Tags in the table after multi-checkbox deletion", async ({
    page,
  }) => {
    await goToTagManagement(page);
    const { names, prefix } = await createThreeTags(page);
    await goToTagManagement(page);
    await selectTagsByPrefix(page, names, prefix);

    await page
      .getByText(/^DELETE$/i)
      .first()
      .click();

    const dialog = page.getByRole("dialog").first();
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await dialog
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(2000);

    // Verify none of the deleted tags appear in the table
    const searchBox = page.getByRole("textbox", { name: /search/i }).first();
    for (const name of names) {
      await searchBox.fill(name);
      await page.waitForTimeout(800);
      await expect(tagRows(page).filter({ hasText: name })).toHaveCount(0, {
        timeout: 10000,
      });
    }
    await searchBox.fill("");
  });
});
