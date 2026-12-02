import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

type ControlType =
  | "ONE_WAY_SYNONYM"
  | "TWO_WAY_SYNONYM"
  | "DO_NOT_ASSOCIATE"
  | "IGNORE"
  | "REPLACEMENT";

async function goToLinguisticControls(page: Page, type: ControlType) {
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

async function deleteCreatedControl(page: Page, controlName: string) {
  const createdRow = page
    .getByRole("row", { name: new RegExp(controlName) })
    .first();
  await expect(createdRow).toBeVisible({ timeout: 15000 });

  await createdRow.getByRole("checkbox").click();
  await expect(
    page.getByRole("heading", { name: /1\s+Control\s+Selected/i }).first(),
  ).toBeVisible({ timeout: 5000 });
  await page
    .getByRole("button", { name: /delete/i })
    .first()
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^delete$/i })
    .click();
  await expect(createdRow).not.toBeVisible({ timeout: 15000 });
}

test("LC-D-01: Create and bulk delete a ONE-WAY SYNONYM from the table", async ({
  page,
}) => {
  const controlName = `lc-d-01-${Date.now()}`;

  await goToLinguisticControls(page, "ONE_WAY_SYNONYM");
  await page
    .getByRole("link", { name: /create one.way synonyms/i })
    .first()
    .click();
  await page.locator("#linguistic-controls-name").fill(controlName);

  const triggerField = page
    .getByRole("combobox", { name: /trigger term/i })
    .first();
  await triggerField.click();
  await page.keyboard.type(`lc-d-01-trigger-${Date.now()}`);
  await page.keyboard.press("Enter");

  const synonymField = page.getByRole("combobox", { name: /synonym/i }).first();
  await synonymField.click();
  await page.keyboard.type(`lc-d-01-synonym-${Date.now()}`);
  await page.keyboard.press("Enter");

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await deleteCreatedControl(page, controlName);
});

test("LC-D-02: Create and bulk delete a TWO-WAY SYNONYM from the table", async ({
  page,
}) => {
  const controlName = `lc-d-02-${Date.now()}`;

  await goToLinguisticControls(page, "TWO_WAY_SYNONYM");
  await page
    .getByRole("link", { name: /create two.way synonyms/i })
    .first()
    .click();
  await page.locator("#linguistic-controls-name").fill(controlName);

  const synonymField = page.getByRole("combobox", { name: /synonym/i }).first();
  await synonymField.click();
  await page.keyboard.type(`lc-d-02-synonym-one-${Date.now()}`);
  await page.keyboard.press("Enter");
  await page.keyboard.type(`lc-d-02-synonym-two-${Date.now()}`);
  await page.keyboard.press("Enter");

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await deleteCreatedControl(page, controlName);
});

test("LC-D-03: Create and bulk delete a DO NOT ASSOCIATE term from the table", async ({
  page,
}) => {
  const controlName = `lc-d-03-${Date.now()}`;

  await goToLinguisticControls(page, "DO_NOT_ASSOCIATE");
  await page
    .getByRole("link", { name: /create do not associate/i })
    .first()
    .click();
  await page.locator("#linguistic-controls-name").fill(controlName);

  const triggerField = page
    .getByRole("combobox", { name: /trigger term/i })
    .first();
  await triggerField.click();
  await page.keyboard.type(`lc-d-03-trigger-${Date.now()}`);
  await page.keyboard.press("Enter");

  const doNotAssociateField = page
    .getByRole("combobox", { name: /do not associate/i })
    .first();
  await doNotAssociateField.click();
  await page.keyboard.type(`lc-d-03-term-${Date.now()}`);
  await page.keyboard.press("Enter");

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await deleteCreatedControl(page, controlName);
});

test("LC-D-04: Create and bulk delete an IGNORE ACTION term from the table", async ({
  page,
}) => {
  const controlName = `lc-d-04-${Date.now()}`;

  await goToLinguisticControls(page, "IGNORE");
  await page
    .getByRole("link", { name: /create ignore action/i })
    .first()
    .click();
  await page.locator("#linguistic-controls-name").fill(controlName);

  const ignoreActionField = page
    .getByRole("combobox", { name: /ignore action/i })
    .first();
  await ignoreActionField.click();
  await page.keyboard.type(`lc-d-04-term-${Date.now()}`);
  await page.keyboard.press("Enter");

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await deleteCreatedControl(page, controlName);
});

test("LC-D-05: Create and bulk delete a REPLACEMENT term from the table", async ({
  page,
}) => {
  const controlName = `lc-d-05-${Date.now()}`;

  await goToLinguisticControls(page, "REPLACEMENT");
  await page
    .getByRole("link", { name: /create replacement/i })
    .first()
    .click();
  await page.locator("#linguistic-controls-name").fill(controlName);

  const triggerField = page
    .getByRole("combobox", { name: /trigger term/i })
    .first();
  await triggerField.click();
  await page.keyboard.type(`lc-d-05-trigger-${Date.now()}`);
  await page.keyboard.press("Enter");

  await page
    .getByRole("textbox", { name: /replacement term/i })
    .first()
    .fill(`lc-d-05-replacement-${Date.now()}`);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await deleteCreatedControl(page, controlName);
});
