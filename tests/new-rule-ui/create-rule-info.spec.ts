import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

async function ensureCollectionAndArea(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/rules/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});

  if ((await page.content()).includes(area)) {
    return;
  }

  const areaDropdown = page
    .locator(
      '[data-testid="area-select"], [aria-label*="area" i], [aria-label*="Area" i]',
    )
    .first();
  await areaDropdown.click();
  await page.locator('input[placeholder="Search"]').last().fill(area);
  await page.getByRole("option", { name: new RegExp(area, "i") }).click();
  await page
    .locator('button:has-text("APPLY"):not([disabled])')
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
}

test.describe("New Rule UI - Rule Creation", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("1. Validate that the user can create a Rule with name only", async ({
    page,
  }) => {
    const ruleName = `name-only-rule-${Date.now()}`;

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    const nameInput = page.locator("#rule-name");
    await nameInput.waitFor({ state: "visible" });
    await nameInput.fill(ruleName);

    await nameInput.press("Tab");
    const publishButton = page.getByRole("button", { name: /^publish$/i });
    await expect(publishButton).toBeEnabled();
    await publishButton.click();
    await page
      .getByRole("button", { name: /^save$/i })
      .last()
      .click();
    await page.waitForURL(/\/merchandising\/rules/);

    const searchInput = page
      .locator('input[placeholder="Search"]:visible')
      .first();
    await searchInput.waitFor({ state: "visible" });
    await searchInput.fill(ruleName);

    const ruleRow = page
      .getByRole("row", { name: new RegExp(ruleName, "i") })
      .first();
    await expect(ruleRow).toBeVisible();

    await ruleRow.locator("button:not([disabled])").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page
      .getByRole("button", { name: /^delete$/i })
      .last()
      .click();
    await expect(
      page.getByRole("row", { name: new RegExp(ruleName, "i") }),
    ).toHaveCount(0);
  });

  test("2. Validate that user can set Ongoing or Schedule by click on radio button", async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    const ongoingRadio = page.getByRole("radio", { name: /^ongoing$/i });
    const scheduleRadio = page.getByRole("radio", { name: /^schedule$/i });

    await expect(ongoingRadio).toBeVisible();
    await expect(scheduleRadio).toBeVisible();

    await scheduleRadio.click();
    await expect(scheduleRadio).toBeChecked();
    await expect(ongoingRadio).not.toBeChecked();

    await ongoingRadio.click();
    await expect(ongoingRadio).toBeChecked();
    await expect(scheduleRadio).not.toBeChecked();
  });

  test("3. Validate that user can Add tags", async ({ page }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    const tagName = `automation-tag-${Date.now()}`;
    const tagInput = page.getByLabel(/add tags/i).first();
    await tagInput.waitFor({ state: "visible" });
    await tagInput.fill(tagName);
    await tagInput.press("Enter");

    await expect(page.getByText(tagName)).toBeVisible();
    await expect(tagInput).toHaveValue("");
  });

  test("4. Validate that user can select a folder if it will be more than one folder to select", async ({
    page,
  }) => {
    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    const folderSelect = page.getByLabel(/add to folder/i).first();
    await folderSelect.waitFor({ state: "visible" });
    await folderSelect.click();

    // "Ungrouped" is itself a selectable option, so it counts as a folder choice.
    const folderOptions = page.getByRole("option");
    const folderCount = await folderOptions.count();
    if (folderCount < 2) {
      await page.keyboard.press("Escape");
      test.skip(true, "Need at least 2 folders to validate folder selection");
    }

    const firstFolderName = (await folderOptions.nth(0).textContent())?.trim();
    const secondFolderName = (await folderOptions.nth(1).textContent())?.trim();

    await folderOptions.nth(0).click();
    await expect(folderSelect).toContainText(firstFolderName!);

    await folderSelect.click();
    await page
      .getByRole("option")
      .filter({ hasText: secondFolderName! })
      .first()
      .click();
    await expect(folderSelect).toContainText(secondFolderName!);
  });

  test("4.1 A rule can be saved as a draft", async ({ page }) => {
    const ruleName = `draft-rule-${Date.now()}`;

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    const nameInput = page.locator("#rule-name");
    await nameInput.waitFor({ state: "visible" });
    await nameInput.fill(ruleName);
    await nameInput.press("Tab");

    const saveAsDraftButton = page.getByTestId("save-as-draft-button");
    await expect(saveAsDraftButton).toBeEnabled();
    await saveAsDraftButton.click();
    await page.waitForURL((url) => !url.pathname.endsWith("/_create"));
    await page.waitForLoadState("networkidle").catch(() => {});

    const searchInput = page
      .locator('input[placeholder="Search"]:visible')
      .first();
    await searchInput.waitFor({ state: "visible" });
    await searchInput.fill(ruleName);

    const ruleRow = page
      .getByRole("row", { name: new RegExp(ruleName, "i") })
      .first();
    await expect(ruleRow).toBeVisible();
    await expect(ruleRow).toContainText(/draft/i);

    await ruleRow.locator("button:not([disabled])").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page
      .getByRole("button", { name: /^delete$/i })
      .last()
      .click();
    await expect(
      page.getByRole("row", { name: new RegExp(ruleName, "i") }),
    ).toHaveCount(0);
  });

  test("4.2 A rule can be archived and reactivated, without ever being deleted", async ({
    page,
  }) => {
    test.setTimeout(90000);
    const ruleName = `archive-rule-${Date.now()}`;

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    const nameInput = page.locator("#rule-name");
    await nameInput.waitFor({ state: "visible" });
    await nameInput.fill(ruleName);
    await nameInput.press("Tab");

    const publishButton = page.getByRole("button", { name: /^publish$/i });
    await expect(publishButton).toBeEnabled();
    await publishButton.click();
    await page
      .getByRole("button", { name: /^save$/i })
      .last()
      .click();
    await page.waitForURL((url) => !url.pathname.endsWith("/_create"));
    await page.waitForLoadState("networkidle").catch(() => {});

    const searchInput = page
      .locator('input[placeholder="Search"]:visible')
      .first();
    await searchInput.waitFor({ state: "visible" });
    await searchInput.fill(ruleName);

    const ruleRow = page
      .getByRole("row", { name: new RegExp(ruleName, "i") })
      .first();
    await expect(ruleRow).toBeVisible();

    const priorityIndex = await page
      .getByRole("columnheader")
      .evaluateAll((headers) =>
        headers.findIndex((h) => /priority/i.test(h.textContent ?? "")),
      );
    expect(priorityIndex).toBeGreaterThanOrEqual(0);
    const priorityCell = (row: typeof ruleRow) =>
      row.locator("td, [role='cell'], [role='gridcell']").nth(priorityIndex);

    await expect(ruleRow).toContainText(/published/i);
    await expect(priorityCell(ruleRow)).toHaveText(/^\s*\d+\s*$/);

    await ruleRow.locator("button:not([disabled])").last().click();
    await page.getByRole("menuitem", { name: /archive rule/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});

    await expect(ruleRow).toContainText(/archived/i);
    await expect(priorityCell(ruleRow)).toHaveText(/^\s*–\s*$/);

    // Archived rules are partitioned after every rule that still holds a priority.
    await searchInput.fill("");
    await page.waitForLoadState("networkidle").catch(() => {});
    const priorities = await page
      .getByRole("row")
      .filter({ has: page.locator("td, [role='cell'], [role='gridcell']") })
      .evaluateAll(
        (rows, idx) =>
          rows.map(
            (r) =>
              r
                .querySelectorAll("td, [role='cell'], [role='gridcell']")
                [idx]?.textContent?.trim() ?? "",
          ),
        priorityIndex,
      );
    const firstArchived = priorities.indexOf("–");
    if (firstArchived >= 0) {
      expect(
        priorities.slice(firstArchived).every((p) => p === "–"),
      ).toBeTruthy();
    }

    await searchInput.fill(ruleName);
    await expect(ruleRow).toBeVisible();
    await ruleRow.locator("button:not([disabled])").last().click();
    await page.getByRole("menuitem", { name: /publish rule/i }).click();

    const priorityDialog = page
      .getByRole("dialog")
      .filter({ hasText: /change priority/i });
    await expect(priorityDialog).toBeVisible();
    const saveButton = priorityDialog.getByRole("button", { name: /^save$/i });
    await expect(saveButton).toBeEnabled();
    await saveButton.click();
    await expect(priorityDialog).toBeHidden();
    await page.waitForLoadState("networkidle").catch(() => {});

    await expect(ruleRow).toContainText(/published/i);
    await expect(priorityCell(ruleRow)).toHaveText(/^\s*\d+\s*$/);

    await ruleRow.locator("button:not([disabled])").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    await page
      .getByRole("button", { name: /^delete$/i })
      .last()
      .click();
    await expect(
      page.getByRole("row", { name: new RegExp(ruleName, "i") }),
    ).toHaveCount(0);
  });

  test("4.3 Draft and Archived rules are filterable and clearly labeled in the rules table", async ({
    page,
  }) => {
    test.setTimeout(180000);
    const cellSelector = "td, [role='cell'], [role='gridcell']";
    const searchInput = page
      .locator('input[placeholder="Search"]:visible')
      .first();
    const statusFilterButton = page
      .getByRole("button", { name: /^status:/i })
      .first();
    const createdRules: string[] = [];

    const columnIndex = (header: RegExp) =>
      page
        .getByRole("columnheader")
        .evaluateAll(
          (headers, source) =>
            headers.findIndex((h) =>
              new RegExp(source, "i").test(h.textContent?.trim() ?? ""),
            ),
          header.source,
        );

    const readRows = async () => {
      const statusIdx = await columnIndex(/^status/);
      const nameIdx = await columnIndex(/^name/);
      return page
        .getByRole("row")
        .filter({ has: page.locator(cellSelector) })
        .evaluateAll(
          (rows, [sel, s, n]) =>
            rows.map((r) => {
              const cells = r.querySelectorAll(sel as string);
              return {
                status: cells[s as number]?.textContent?.trim() ?? "",
                name: cells[n as number]?.textContent?.trim() ?? "",
              };
            }),
          [cellSelector, statusIdx, nameIdx],
        );
    };

    const rowByName = (name: string) =>
      page
        .getByRole("row", {
          name: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
        })
        .first();

    const createRule = async (name: string, mode: "draft" | "publish") => {
      await page.getByRole("link", { name: /create/i }).click();
      await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
      const nameInput = page.locator("#rule-name");
      await nameInput.waitFor({ state: "visible" });
      await nameInput.fill(name);
      await nameInput.press("Tab");
      if (mode === "draft") {
        await page.getByTestId("save-as-draft-button").click();
      } else {
        await page.getByRole("button", { name: /^publish$/i }).click();
        await page
          .getByRole("button", { name: /^save$/i })
          .last()
          .click();
      }
      await page.waitForURL((url) => !url.pathname.endsWith("/_create"));
      await page.waitForLoadState("networkidle").catch(() => {});
      createdRules.push(name);
    };

    const setStatusFilter = async (status: RegExp | null) => {
      await statusFilterButton.click();
      const clearButton = page.getByRole("button", { name: /^clear$/i }).last();
      if (await clearButton.isEnabled()) {
        await clearButton.click();
      }
      if (status) {
        await page.getByRole("menuitem", { name: status }).click();
      }
      await page.keyboard.press("Escape");
    };

    await expect(searchInput).toBeVisible();
    let rows = await readRows();
    let draftName = rows.find((r) => /^draft$/i.test(r.status))?.name;
    let archivedName = rows.find((r) => /^archived$/i.test(r.status))?.name;

    if (!draftName) {
      draftName = `draft-filter-rule-${Date.now()}`;
      await createRule(draftName, "draft");
    }

    if (!archivedName) {
      archivedName = `archived-filter-rule-${Date.now()}`;
      await createRule(archivedName, "publish");
      await searchInput.fill(archivedName);
      await rowByName(archivedName)
        .locator("button:not([disabled])")
        .last()
        .click();
      await page.getByRole("menuitem", { name: /archive rule/i }).click();
      await expect(rowByName(archivedName)).toContainText(/archived/i);
      await searchInput.fill("");
    }

    for (const [label, name] of [
      [/^draft$/i, draftName],
      [/^archived$/i, archivedName],
    ] as const) {
      await setStatusFilter(label);
      await expect(statusFilterButton).toContainText(
        label.source.slice(1, -1),
        {
          ignoreCase: true,
        },
      );

      rows = await readRows();
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.status).toMatch(label);
      }

      await searchInput.fill(name);
      await expect(rowByName(name)).toBeVisible();
      await expect(rowByName(name)).toContainText(
        new RegExp(label.source.slice(1, -1), "i"),
      );
      await searchInput.fill("");
    }

    await setStatusFilter(null);

    for (const name of createdRules) {
      await searchInput.fill(name);
      await rowByName(name).locator("button:not([disabled])").last().click();
      await page.getByRole("menuitem", { name: /delete/i }).click();
      await page
        .getByRole("button", { name: /^delete$/i })
        .last()
        .click();
      await expect(
        page.getByRole("row", { name: new RegExp(name, "i") }),
      ).toHaveCount(0);
    }
    await searchInput.fill("");
  });
});
