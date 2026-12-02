import { test, expect } from "../fixtures/auth";
import { Locator, Page } from "@playwright/test";
import { getEnvironment } from "../../config/environments";

function getCollection() {
  return getEnvironment() === "upper"
    ? "productionproduct"
    : "productsClothingTest";
}

async function goToProductRecommendations(page: Page) {
  const collection = getCollection();

  await page.goto(`/merchandising/productRecommendations/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
}

function dataRows(page: Page) {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

/** Opens the Filters popover ("Where <column> <operator> <value>") and returns it. */
async function openFilters(page: Page): Promise<Locator> {
  await dataRows(page).first().waitFor({ state: "visible", timeout: 30000 });
  await page.getByRole("button", { name: /^filters$/i }).click();
  const panel = page
    .getByRole("tooltip")
    .filter({ has: page.getByRole("button", { name: /^apply$/i }) });
  await expect(panel).toBeVisible({ timeout: 10000 });
  return panel;
}

/** Column and operator comboboxes of the filter row at `index`. */
function filterRow(panel: Locator, index = 0) {
  return {
    column: panel.getByRole("combobox").nth(index * 2),
    operator: panel.getByRole("combobox").nth(index * 2 + 1),
  };
}

async function selectOption(page: Page, combo: Locator, option: string) {
  await combo.click();
  await page
    .getByRole("option", { name: new RegExp(`^${option}$`, "i") })
    .click();
}

async function expectOptions(page: Page, combo: Locator, options: string[]) {
  await combo.click();
  await expect(page.getByRole("option")).toHaveText(options, {
    timeout: 5000,
  });
  await page.keyboard.press("Escape");
}

const COLUMNS = [
  "Name",
  "Model Name",
  "Filter Set",
  "Event Type",
  "Last Modified",
];
const TEXT_OPERATORS = [
  "Contains",
  "Does Not Contain",
  "Is",
  "Is Not",
  "Starts With",
  "Ends With",
  "Is Any Of",
];
const DATE_OPERATORS = [
  "Is",
  "Is After",
  "Is Before",
  "Contains",
  "Does Not Contain",
];

// Filters UI was redesigned (2026-10): columns are Name / Model Name / Filter Set / Event Type /
// Last Modified (no Tag, Date Created or Date Modified), date operators have no "Between".
test.describe("Product Recommendations — Filters", () => {
  test.setTimeout(90000);

  test.beforeEach(async ({ page }) => {
    await goToProductRecommendations(page);
  });

  test("28 User can click on filters -> click column dropdown list to select: Name, Model Name, Filter Set, Event Type, Last Modified", async ({
    page,
  }) => {
    const panel = await openFilters(page);
    await expectOptions(page, filterRow(panel).column, COLUMNS);
  });

  test("29 On Name and Model Name filter User can click on operator dropdown list to select text operators", async ({
    page,
  }) => {
    const panel = await openFilters(page);
    const { column, operator } = filterRow(panel);

    for (const col of ["Name", "Model Name"]) {
      await selectOption(page, column, col);
      await expectOptions(page, operator, TEXT_OPERATORS);
    }
  });

  test("30 User can click on Value field to write filter text", async ({
    page,
  }) => {
    const panel = await openFilters(page);
    const valueInput = panel.getByPlaceholder("Value");

    await valueInput.click();
    await valueInput.fill("test filter text");
    await expect(valueInput).toHaveValue("test filter text");
  });

  test("31 User can click on X in Text field to clear the field", async () => {
    test.fixme(
      true,
      "Filters redesign: the Value field no longer has a clear (X) button",
    );
  });

  test("32 User can click on Trash btn to remove filter", async ({ page }) => {
    const panel = await openFilters(page);
    // Deleting the only filter row just resets it, so remove a second, added row
    await panel.getByRole("button", { name: /add filter/i }).click();
    await expect(panel.getByPlaceholder("Value")).toHaveCount(2, {
      timeout: 5000,
    });

    await panel.getByRole("button", { name: "Delete filter" }).last().click();

    await expect(panel.getByPlaceholder("Value")).toHaveCount(1, {
      timeout: 5000,
    });
    await expect(panel.getByRole("button", { name: "And" })).toHaveCount(0);
  });

  test("33 User can click on ADD FILTER btn to add new filter below and AND/OR toggle appears", async ({
    page,
  }) => {
    const panel = await openFilters(page);

    await panel.getByRole("button", { name: /add filter/i }).click();

    await expect(panel.getByPlaceholder("Value")).toHaveCount(2, {
      timeout: 5000,
    });
    await expect(panel.getByRole("button", { name: "And" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(panel.getByRole("button", { name: "Or" })).toBeVisible();
  });

  test("34 User can check that Name and Model Name Filters have the same fields", async ({
    page,
  }) => {
    const panel = await openFilters(page);
    const { column } = filterRow(panel);

    const snapshot = async () => ({
      comboboxes: await panel.getByRole("combobox").count(),
      valueInputs: await panel.getByPlaceholder("Value").count(),
      deleteButtons: await panel
        .getByRole("button", { name: "Delete filter" })
        .count(),
    });

    await selectOption(page, column, "Name");
    const nameState = await snapshot();
    await selectOption(page, column, "Model Name");
    const modelNameState = await snapshot();

    expect(modelNameState).toEqual(nameState);
    expect(nameState).toEqual({
      comboboxes: 2,
      valueInputs: 1,
      deleteButtons: 1,
    });
  });

  test("35 User can check if able to see valid results in table after fill all fields in filter", async ({
    page,
  }) => {
    await expect(dataRows(page).first()).toBeVisible({ timeout: 30000 });
    const knownName = (
      await dataRows(page).first().getByRole("gridcell").nth(1).innerText()
    ).trim();
    expect(knownName.length).toBeGreaterThan(0);

    const panel = await openFilters(page);
    const { column, operator } = filterRow(panel);
    await selectOption(page, column, "Name");
    await selectOption(page, operator, "Starts With");
    await panel.getByPlaceholder("Value").fill(knownName[0]);
    await panel.getByRole("button", { name: /^apply$/i }).click();
    await page.waitForLoadState("networkidle").catch(() => {});

    await expect(
      dataRows(page).filter({ hasText: knownName }).first(),
    ).toBeVisible({ timeout: 10000 });
    for (const name of await dataRows(page)
      .locator('[data-field="name"]')
      .allInnerTexts()) {
      expect(name.trim().toLowerCase()).toMatch(
        new RegExp(`^${knownName[0].toLowerCase()}`),
      );
    }
  });

  test("36 User can check that Last Modified Filter has fields: column dropdown, operator dropdown, Date field, Trash btn, ADD FILTER btn", async ({
    page,
  }) => {
    const panel = await openFilters(page);
    const { column, operator } = filterRow(panel);
    await selectOption(page, column, "Last Modified");

    await expect(column).toHaveText(/last modified/i);
    await expect(operator).toBeVisible();
    for (const part of ["Month", "Day", "Year"]) {
      await expect(panel.getByRole("spinbutton", { name: part })).toBeVisible();
    }
    await expect(
      panel.getByRole("button", { name: /choose date/i }),
    ).toBeVisible();
    await expect(
      panel.getByRole("button", { name: "Delete filter" }),
    ).toBeVisible();
    await expect(
      panel.getByRole("button", { name: /add filter/i }),
    ).toBeVisible();
  });

  test("37 User can click on operator dropdown list on Last Modified filter to select: Is, Is After, Is Before, Contains, Does Not Contain", async ({
    page,
  }) => {
    const panel = await openFilters(page);
    const { column, operator } = filterRow(panel);
    await selectOption(page, column, "Last Modified");

    await expectOptions(page, operator, DATE_OPERATORS);
  });

  test("38 User can set Date in Date field manually or select from calendar when selected Is Before or Is After", async ({
    page,
  }) => {
    const panel = await openFilters(page);
    const { column, operator } = filterRow(panel);
    await selectOption(page, column, "Last Modified");

    for (const op of ["Is Before", "Is After"]) {
      await selectOption(page, operator, op);

      // Manual entry into the MM/DD/YYYY sections
      await panel.getByRole("spinbutton", { name: "Month" }).click();
      await page.keyboard.type("01152025");
      await expect(panel.getByRole("spinbutton", { name: "Month" })).toHaveText(
        "01",
      );
      await expect(panel.getByRole("spinbutton", { name: "Day" })).toHaveText(
        "15",
      );
      await expect(panel.getByRole("spinbutton", { name: "Year" })).toHaveText(
        "2025",
      );

      // Calendar picker
      await panel.getByRole("button", { name: /choose date/i }).click();
      const calendar = page.getByRole("dialog").last();
      await expect(calendar).toBeVisible({ timeout: 5000 });
      await calendar.getByRole("gridcell", { name: "10" }).click();
      await expect(calendar).not.toBeVisible({ timeout: 5000 });
      await expect(panel.getByRole("spinbutton", { name: "Day" })).toHaveText(
        "10",
      );
    }
  });

  test("39 User can set Start Date and End Date in Date field manually or select from calendar when selected Between", async () => {
    test.fixme(
      true,
      'Filters redesign: Last Modified operators no longer include "Between"',
    );
  });
});
