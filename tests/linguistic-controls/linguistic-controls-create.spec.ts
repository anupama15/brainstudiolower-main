import { test, expect } from "../fixtures/auth";
import { Locator, Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

async function goToLinguisticType(page: Page, type: string) {
  const { collection, area } = getTestTarget();
  await page.goto(
    `/merchandising/linguisticControls/${collection}/${area}?type=${type}`,
  );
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
  await page.waitForTimeout(1000);
}

async function goToOneWaySynonyms(page: Page) {
  await goToLinguisticType(page, "ONE_WAY_SYNONYM");
}

async function goToTwoWaySynonyms(page: Page) {
  await goToLinguisticType(page, "TWO_WAY_SYNONYM");
}

async function goToDoNotAssociate(page: Page) {
  await goToLinguisticType(page, "DO_NOT_ASSOCIATE");
}

async function goToIgnoreAction(page: Page) {
  await goToLinguisticType(page, "IGNORE");
}

async function goToReplacement(page: Page) {
  await goToLinguisticType(page, "REPLACEMENT");
}

async function deleteRow(page: Page, row: Locator) {
  await row.hover();
  await row.getByRole("button", { name: "More options" }).click();
  await page
    .getByRole("menuitem", { name: /^delete$/i })
    .first()
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^delete$/i })
    .click();
  await expect(row).not.toBeVisible({ timeout: 15000 });
  await page.waitForLoadState("networkidle").catch(() => {});
}

test("LC-C-01: Create and save a ONE-WAY SYNONYM with all required fields", async ({
  page,
}) => {
  const controlName = `lc-c-01-${Date.now()}`;

  await goToOneWaySynonyms(page);
  await page
    .getByRole("link", { name: /create one.way synonyms/i })
    .first()
    .click();
  await expect(
    page.getByText("Create One-Way Synonym Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  await page.locator("#linguistic-controls-name").fill(controlName);

  const triggerField = page
    .getByRole("combobox", { name: /trigger term/i })
    .first();
  await triggerField.click();
  await page.keyboard.type(`lc-c-01-trigger-${Date.now()}`);
  await page.keyboard.press("Enter");

  const synonymField = page.getByRole("combobox", { name: /synonym/i }).first();
  await synonymField.click();
  await page.keyboard.type(`lc-c-01-synonym-${Date.now()}`);
  await page.keyboard.press("Enter");

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await expect(
    page.getByText("Create One-Way Synonym Term", { exact: true }).first(),
  ).not.toBeVisible({ timeout: 15000 });
  const createdRow = page
    .getByRole("row")
    .filter({ hasText: controlName })
    .first();
  await expect(createdRow).toBeVisible({ timeout: 15000 });

  await deleteRow(page, createdRow);
});

test("LC-C-02: Create and save a TWO-WAY SYNONYM with two required synonyms", async ({
  page,
}) => {
  const controlName = `lc-c-02-${Date.now()}`;

  await goToTwoWaySynonyms(page);
  await page
    .getByRole("link", { name: /create two.way synonyms/i })
    .first()
    .click();
  await expect(
    page.getByText("Create Two-Way Synonym Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  await page.locator("#linguistic-controls-name").fill(controlName);

  const synonymField = page.getByRole("combobox", { name: /synonym/i }).first();
  await synonymField.click();
  await page.keyboard.type(`lc-c-02-synonym-one-${Date.now()}`);
  await page.keyboard.press("Enter");
  await page.keyboard.type(`lc-c-02-synonym-two-${Date.now()}`);
  await page.keyboard.press("Enter");

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await expect(
    page.getByText("Create Two-Way Synonym Term", { exact: true }).first(),
  ).not.toBeVisible({ timeout: 15000 });
  const createdRow = page
    .getByRole("row")
    .filter({ hasText: controlName })
    .first();
  await expect(createdRow).toBeVisible({ timeout: 15000 });

  await deleteRow(page, createdRow);
});

test("LC-C-03: Create and save a DO NOT ASSOCIATE term with all required fields", async ({
  page,
}) => {
  const controlName = `lc-c-03-${Date.now()}`;

  await goToDoNotAssociate(page);
  await page
    .getByRole("link", { name: /create do not associate/i })
    .first()
    .click();
  await expect(
    page.getByText("Create Do Not Associate Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  await page.locator("#linguistic-controls-name").fill(controlName);

  const triggerField = page
    .getByRole("combobox", { name: /trigger term/i })
    .first();
  await triggerField.click();
  await page.keyboard.type(`lc-c-03-trigger-${Date.now()}`);
  await page.keyboard.press("Enter");

  const doNotAssociateField = page
    .getByRole("combobox", { name: /do not associate/i })
    .first();
  await doNotAssociateField.click();
  await page.keyboard.type(`lc-c-03-term-${Date.now()}`);
  await page.keyboard.press("Enter");

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await expect(
    page.getByText("Create Do Not Associate Term", { exact: true }).first(),
  ).not.toBeVisible({ timeout: 15000 });
  const createdRow = page
    .getByRole("row")
    .filter({ hasText: controlName })
    .first();
  await expect(createdRow).toBeVisible({ timeout: 15000 });

  await deleteRow(page, createdRow);
});

test("LC-C-04: Create and save an IGNORE ACTION term with all required fields", async ({
  page,
}) => {
  const controlName = `lc-c-04-${Date.now()}`;

  await goToIgnoreAction(page);
  await page
    .getByRole("link", { name: /create ignore action/i })
    .first()
    .click();
  await expect(
    page.getByText("Create Ignore Action Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  await page.locator("#linguistic-controls-name").fill(controlName);

  const ignoreActionField = page
    .getByRole("combobox", { name: /ignore action/i })
    .first();
  await ignoreActionField.click();
  await page.keyboard.type(`lc-c-04-term-${Date.now()}`);
  await page.keyboard.press("Enter");

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await expect(
    page.getByText("Create Ignore Action Term", { exact: true }).first(),
  ).not.toBeVisible({ timeout: 15000 });
  const createdRow = page
    .getByRole("row")
    .filter({ hasText: controlName })
    .first();
  await expect(createdRow).toBeVisible({ timeout: 15000 });

  await deleteRow(page, createdRow);
});

test("LC-C-05: Create and save a REPLACEMENT term with all required fields", async ({
  page,
}) => {
  const controlName = `lc-c-05-${Date.now()}`;

  await goToReplacement(page);
  await page
    .getByRole("link", { name: /create replacement/i })
    .first()
    .click();
  await expect(
    page.getByText("Create Replacement Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  await page.locator("#linguistic-controls-name").fill(controlName);

  const triggerField = page
    .getByRole("combobox", { name: /trigger term/i })
    .first();
  await triggerField.click();
  await page.keyboard.type(`lc-c-05-trigger-${Date.now()}`);
  await page.keyboard.press("Enter");

  await page
    .getByRole("textbox", { name: /replacement term/i })
    .first()
    .fill(`lc-c-05-replacement-${Date.now()}`);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await expect(
    page.getByText("Create Replacement Term", { exact: true }).first(),
  ).not.toBeVisible({ timeout: 15000 });
  const createdRow = page
    .getByRole("row")
    .filter({ hasText: controlName })
    .first();
  await expect(createdRow).toBeVisible({ timeout: 15000 });

  await deleteRow(page, createdRow);
});
