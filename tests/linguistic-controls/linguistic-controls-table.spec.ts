import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

const LC_TOOLTIP =
  "Linguistic controls allows users to create sets of actions when the required condition is triggered.";

async function goToLinguisticControls(page: Page) {
  const { collection, area } = getTestTarget();
  await page.goto(`/merchandising/linguisticControls/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  // Lower sometimes hangs on "Loading." — reload until the list renders
  for (let i = 0; i < 2; i++) {
    const loaded = await page
      .getByRole("tablist")
      .waitFor({ timeout: 15000 })
      .then(() => true)
      .catch(() => false);
    if (loaded) break;
    await page.reload();
    await page.waitForLoadState("networkidle").catch(() => {});
  }

  // Read the area name shown in the header dropdown (the <p> inside the Area button)
  const selectedArea = await page
    .locator(
      'nav[aria-label="Area Selection"] p, navigation[aria-label="Area Selection"] p',
    )
    .first()
    .textContent({ timeout: 5000 })
    .catch(() => "");

  if (!selectedArea.toLowerCase().includes(area.toLowerCase())) {
    const areaDropdown = page
      .locator(
        '[data-testid="area-select"], [aria-label*="area" i], [aria-label*="Area" i]',
      )
      .first();
    await areaDropdown.click();
    await page.waitForTimeout(500);
    const searchInput = page.locator('input[placeholder="Search"]').last();
    await searchInput.fill(area);
    await page.waitForTimeout(500);
    await page.getByRole("option", { name: new RegExp(area, "i") }).click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page
      .locator('button:has-text("APPLY"):not([disabled])')
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
  }
  await page.waitForTimeout(1000);
}

function dataRows(page: Page) {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

async function createOneWaySynonym(page: Page, name: string): Promise<void> {
  await page
    .getByRole("link", { name: /create one.way synonyms/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  await page.locator("#linguistic-controls-name").fill(name);
  await page.waitForTimeout(300);

  const triggerField = page.getByRole("combobox").first();
  await triggerField.click();
  await page.keyboard.type("testterm");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);

  const synonymField = page.getByRole("combobox").last();
  await synonymField.click();
  await page.keyboard.type("testsynonym");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

test("LC-T-01: Info icon shows expected tooltip text", async ({ page }) => {
  await goToLinguisticControls(page);

  const infoIcon = page.locator(`[aria-label="${LC_TOOLTIP}"]`).first();
  await expect(infoIcon).toBeVisible({ timeout: 10000 });
  await infoIcon.hover();
  await expect(page.getByRole("tooltip")).toContainText(LC_TOOLTIP, {
    timeout: 5000,
  });
});

test("LC-T-02: Validate that the page header is 'Linguistic Controls'", async ({
  page,
}) => {
  await goToLinguisticControls(page);

  await expect(
    page.getByText("Linguistic Controls", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });
});

test("LC-T-03: Validate that TOTAL CREATED equals the sum of all tab counts", async ({
  page,
}) => {
  await goToLinguisticControls(page);

  const tabNames = [
    /one.way synonyms/i,
    /two.way synonyms/i,
    /do not associate/i,
    /ignore action/i,
    /replacement/i,
  ];

  // Sum the trailing number from each tab label (e.g. "ONE-WAY SYNONYMS 3" → 3)
  let tabSum = 0;
  for (const name of tabNames) {
    const tabText =
      (await page.getByRole("tab", { name }).first().textContent()) ?? "";
    tabSum += Number(tabText.match(/(\d+)\s*$/)?.[1] ?? 0);
  }

  // "Total Created" and its count render as a single text node: "Total Created7"
  const totalText =
    (await page
      .getByText(/^Total Created\d+$/)
      .first()
      .textContent({ timeout: 10000 })) ?? "";
  const totalCreated = Number(totalText.match(/(\d+)$/)?.[1] ?? -1);

  expect(totalCreated).toBe(tabSum);
});

test("LC-T-04: Validate that CREATE ONE-WAY SYNONYMS button is visible when ONE-WAY SYNONYMS tab is selected", async ({
  page,
}) => {
  await goToLinguisticControls(page);

  await page
    .getByRole("tab", { name: /one.way synonyms/i })
    .first()
    .click();
  await page.waitForTimeout(500);

  await expect(
    page.getByRole("link", { name: /create one.way synonyms/i }).first(),
  ).toBeVisible({ timeout: 10000 });
});

test("LC-T-05: Validate that ONE-WAY SYNONYMS tab is selected and all other tabs are visible", async ({
  page,
}) => {
  await goToLinguisticControls(page);

  await expect(
    page.getByRole("tab", { name: /one.way synonyms/i }).first(),
  ).toHaveAttribute("aria-selected", "true", { timeout: 10000 });

  for (const name of [
    /two.way synonyms/i,
    /do not associate/i,
    /ignore action/i,
    /replacement/i,
  ]) {
    await expect(page.getByRole("tab", { name }).first()).toBeVisible({
      timeout: 10000,
    });
  }
});

test("LC-T-06: Validate that CREATE TWO-WAY SYNONYMS button is visible when TWO-WAY SYNONYMS tab is selected", async ({
  page,
}) => {
  await goToLinguisticControls(page);

  await page
    .getByRole("tab", { name: /two.way synonyms/i })
    .first()
    .click();
  await page.waitForTimeout(500);

  await expect(
    page.getByRole("link", { name: /create two.way synonyms/i }).first(),
  ).toBeVisible({ timeout: 10000 });
});

test("LC-T-07: Validate that CREATE DO NOT ASSOCIATE button is visible when DO NOT ASSOCIATE tab is selected", async ({
  page,
}) => {
  await goToLinguisticControls(page);

  await page
    .getByRole("tab", { name: /do not associate/i })
    .first()
    .click();
  await page.waitForTimeout(500);

  await expect(
    page.getByRole("link", { name: /create do not associate/i }).first(),
  ).toBeVisible({ timeout: 10000 });
});

test("LC-T-08: Validate that CREATE IGNORE ACTION button is visible when IGNORE ACTION tab is selected", async ({
  page,
}) => {
  await goToLinguisticControls(page);

  await page
    .getByRole("tab", { name: /ignore action/i })
    .first()
    .click();
  await page.waitForTimeout(500);

  await expect(
    page.getByRole("link", { name: /create ignore action/i }).first(),
  ).toBeVisible({ timeout: 10000 });
});

test("LC-T-09: Validate that CREATE REPLACEMENT button is visible when REPLACEMENT tab is selected", async ({
  page,
}) => {
  await goToLinguisticControls(page);

  await page
    .getByRole("tab", { name: /replacement/i })
    .first()
    .click();
  await page.waitForTimeout(500);

  await expect(
    page.getByRole("link", { name: /create replacement/i }).first(),
  ).toBeVisible({ timeout: 10000 });
});

test("LC-T-10: Validate that the Search input is visible and the controls counter matches the number of table rows", async ({
  page,
}) => {
  await goToLinguisticControls(page);

  await expect(
    page.getByRole("textbox", { name: /search/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  const rowCount = await dataRows(page).count();

  const counterText =
    (await page
      .getByText(/\d+\s+Controls?/i)
      .first()
      .textContent({ timeout: 10000 })) ?? "";
  const counterNum = Number(counterText.match(/(\d+)/)?.[1] ?? -1);

  expect(counterNum).toBe(rowCount);
});

test('LC-T-11: Validate that columns are checkbox, "Name", "Trigger Term", "Synonyms" in order (ONE-WAY SYNONYMS tab)', async ({
  page,
}) => {
  await goToLinguisticControls(page);

  await page
    .getByRole("tab", { name: /one.way synonyms/i })
    .first()
    .click();
  await page.waitForTimeout(500);

  const headers = page.getByRole("columnheader");
  await expect(headers.first()).toBeVisible({ timeout: 10000 });

  await expect(headers.nth(0).getByRole("checkbox")).toBeVisible();
  await expect(headers.nth(1)).toContainText("Name");
  await expect(headers.nth(2)).toContainText("Trigger Term");
  await expect(headers.nth(3)).toContainText("Synonyms");
});

test("LC-T-12: Validate that selecting a checkbox reveals the selection counter and Bulk actions bar with DELETE", async ({
  page,
}) => {
  await goToLinguisticControls(page);

  if ((await dataRows(page).count()) === 0) {
    await createOneWaySynonym(page, `lct12-${Date.now()}`);
    await goToLinguisticControls(page);
  }

  await dataRows(page).first().getByRole("checkbox").click();
  await page.waitForTimeout(500);

  await expect(
    page.getByRole("heading", { name: /\d+\s+Controls?\s+Selected/i }).first(),
  ).toBeVisible({ timeout: 5000 });

  await expect(
    page.getByRole("button", { name: /delete/i }).first(),
  ).toBeVisible({ timeout: 5000 });
});

test("LC-T-13: Validate that user can select any row by clicking on the checkbox in that row", async ({
  page,
}) => {
  await goToLinguisticControls(page);

  if ((await dataRows(page).count()) === 0) {
    await createOneWaySynonym(page, `lct13-${Date.now()}`);
    await goToLinguisticControls(page);
  }

  const firstRow = dataRows(page).first();
  const checkbox = firstRow.getByRole("checkbox");

  await expect(checkbox).not.toBeChecked({ timeout: 10000 });
  await checkbox.click();
  await page.waitForTimeout(300);
  await expect(checkbox).toBeChecked({ timeout: 5000 });
});

test("LC-T-14: Validate that user can select more than one row by clicking checkboxes", async ({
  page,
}) => {
  test.setTimeout(90000);
  await goToLinguisticControls(page);

  // Ensure at least 2 rows exist
  const rowCount = () => dataRows(page).count();

  if ((await rowCount()) < 1) {
    await createOneWaySynonym(page, `lct14a-${Date.now()}`);
    await goToLinguisticControls(page);
  }
  if ((await rowCount()) < 2) {
    await createOneWaySynonym(page, `lct14b-${Date.now()}`);
    await goToLinguisticControls(page);
  }

  const rows = dataRows(page);
  const cb1 = rows.nth(0).getByRole("checkbox");
  const cb2 = rows.nth(1).getByRole("checkbox");

  await cb1.click();
  await page.waitForTimeout(300);
  await cb2.click();
  await page.waitForTimeout(300);

  await expect(cb1).toBeChecked({ timeout: 5000 });
  await expect(cb2).toBeChecked({ timeout: 5000 });

  await expect(
    page.getByRole("heading", { name: /2\s+Controls\s+Selected/i }).first(),
  ).toBeVisible({ timeout: 5000 });
});
