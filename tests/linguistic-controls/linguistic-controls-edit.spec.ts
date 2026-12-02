import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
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

function dataRows(page: Page) {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

async function goToLinguisticControls(page: Page) {
  await goToLinguisticType(page, "ONE_WAY_SYNONYM");
}

async function goToTwoWaySynonyms(page: Page) {
  await goToLinguisticType(page, "TWO_WAY_SYNONYM");
}

async function createOneWaySynonymIfTableEmpty(page: Page): Promise<void> {
  await dataRows(page)
    .first()
    .waitFor({ state: "visible", timeout: 10000 })
    .catch(() => {});
  const isEmpty = await page.locator("text=No data available").isVisible();
  if (!isEmpty) return;

  await page
    .getByRole("link", { name: /create one.way synonyms/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  await page.locator("#linguistic-controls-name").fill("test-edit-seed");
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

async function createTwoWaySynonymIfTableEmpty(page: Page): Promise<void> {
  const isEmpty = await page.locator("text=No data available").isVisible();
  if (!isEmpty) return;

  await page
    .getByRole("link", { name: /create two.way synonyms/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  await page.locator("#linguistic-controls-name").fill("test-edit-seed-2way");
  await page.waitForTimeout(300);

  const synonymField = page.getByRole("combobox", { name: /synonym/i }).first();
  await synonymField.click();
  await page.keyboard.type("seedterm1");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(200);
  await page.keyboard.type("seedterm2");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Navigate back to the two-way list after seed creation
  await goToTwoWaySynonyms(page);
}

test("LC-E-01: On ONE_WAY SYNONYMS tab, Validate that clicking ... and the EDIT button opens the edit view with Title: Edit One-Way Synonym Term, Section: Name with Name input, Section: Trigger Term with Trigger Term input, Section: One-Way Synonym with input Synonym(s), button: CANCEL, button: SAVE", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await createOneWaySynonymIfTableEmpty(page);

  // Ensure ONE-WAY SYNONYMS tab is active
  await page
    .getByRole("tab", { name: /one.way synonyms/i })
    .first()
    .click();
  await page.waitForTimeout(500);

  // Open the "..." action menu on the first row
  const firstRow = dataRows(page).first();
  await firstRow.hover();
  await page.waitForTimeout(300);
  await firstRow.locator("button").last().click({ force: true });
  await page.waitForTimeout(500);

  // Click the EDIT menu item
  await page
    .getByRole("menuitem", { name: /^edit$/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Title
  await expect(
    page.getByText("Edit One-Way Synonym Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  // Section: Name label + Name input
  await expect(page.getByRole("heading", { name: "Name" }).first()).toBeVisible(
    { timeout: 10000 },
  );
  await expect(
    page.getByRole("textbox", { name: /name/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // Section: Trigger Term label + input
  await expect(
    page.getByRole("heading", { name: "Trigger Term" }).first(),
  ).toBeVisible({ timeout: 10000 });
  await expect(
    page.getByRole("combobox", { name: /trigger term/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // Section: One-Way Synonym(s) label + Synonym(s) input
  await expect(
    page.getByRole("heading", { name: "One-Way Synonym(s)" }).first(),
  ).toBeVisible({ timeout: 10000 });
  await expect(
    page.getByRole("combobox", { name: /synonym/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // CANCEL button
  await expect(
    page.getByRole("button", { name: /^cancel$/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // SAVE button
  await expect(
    page.getByRole("button", { name: /^save$/i }).first(),
  ).toBeVisible({ timeout: 10000 });
});

test("LC-E-02: On TWO_WAY SYNONYMS tab, Validate that clicking ... and the EDIT button opens the edit view with Title: Edit Two-Way Synonym Term, Section: Name with Name input, Section: Two-Way Synonym with input Synonym(s), button: CANCEL, button: SAVE", async ({
  page,
}) => {
  await goToTwoWaySynonyms(page);
  await createTwoWaySynonymIfTableEmpty(page);

  // Ensure TWO-WAY SYNONYMS tab is active
  await page
    .getByRole("tab", { name: /two.way synonyms/i })
    .first()
    .click();
  await page.waitForTimeout(500);

  // Open the "..." action menu on the first row
  const firstRow = dataRows(page).first();
  await firstRow.hover();
  await page.waitForTimeout(300);
  await firstRow.locator("button").last().click({ force: true });
  await page.waitForTimeout(500);

  // Click the EDIT menu item
  await page
    .getByRole("menuitem", { name: /^edit$/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Title
  await expect(
    page.getByText("Edit Two-Way Synonym Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  // Section: Name label + Name input
  await expect(page.getByRole("heading", { name: "Name" }).first()).toBeVisible(
    { timeout: 10000 },
  );
  await expect(
    page.getByRole("textbox", { name: /name/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // Section: Two-Way Synonym(s) label + Synonym(s) input
  await expect(
    page.getByRole("heading", { name: /two.way synonym/i }).first(),
  ).toBeVisible({ timeout: 10000 });
  await expect(
    page.getByRole("combobox", { name: /synonym/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // CANCEL button
  await expect(
    page.getByRole("button", { name: /^cancel$/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // SAVE button
  await expect(
    page.getByRole("button", { name: /^save$/i }).first(),
  ).toBeVisible({ timeout: 10000 });
});

async function goToDoNotAssociate(page: Page) {
  await goToLinguisticType(page, "DO_NOT_ASSOCIATE");
}

async function createDoNotAssociateIfTableEmpty(page: Page): Promise<void> {
  const isEmpty = await page.locator("text=No data available").isVisible();
  if (!isEmpty) return;

  await page
    .getByRole("link", { name: /create do not associate/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  await page.locator("#linguistic-controls-name").fill("test-edit-seed-dna");
  await page.waitForTimeout(300);

  const triggerField = page.getByRole("combobox").first();
  await triggerField.click();
  await page.keyboard.type("seedtrigger");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);

  const doNotAssocField = page.getByRole("combobox").last();
  await doNotAssocField.click();
  await page.keyboard.type("seeddna");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  await goToDoNotAssociate(page);
}

test("LC-E-03: On DO NOT ASSOCIATE tab, Validate that clicking ... and the EDIT button opens the edit view with Title: Edit Do Not Associate Term, Section: Name with Name input, Section: Trigger Term with Trigger Term input, Section: Do Not Associate Term with input Do Not Associate Term(s), button: CANCEL, button: SAVE", async ({
  page,
}) => {
  await goToDoNotAssociate(page);
  await createDoNotAssociateIfTableEmpty(page);

  // Ensure DO NOT ASSOCIATE tab is active
  await page
    .getByRole("tab", { name: /do not associate/i })
    .first()
    .click();
  await page.waitForTimeout(500);

  // Open the "..." action menu on the first row
  const firstRow = dataRows(page).first();
  await firstRow.hover();
  await page.waitForTimeout(300);
  await firstRow.locator("button").last().click({ force: true });
  await page.waitForTimeout(500);

  // Click the EDIT menu item
  await page
    .getByRole("menuitem", { name: /^edit$/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Title
  await expect(
    page.getByText("Edit Do Not Associate Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  // Section: Name label + Name input
  await expect(page.getByRole("heading", { name: "Name" }).first()).toBeVisible(
    { timeout: 10000 },
  );
  await expect(
    page.getByRole("textbox", { name: /name/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // Section: Trigger Term label + input
  await expect(
    page.getByRole("heading", { name: "Trigger Term" }).first(),
  ).toBeVisible({ timeout: 10000 });
  await expect(
    page.getByRole("combobox", { name: /trigger term/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // Section: Do Not Associate Term label + input
  await expect(
    page.getByRole("heading", { name: /do not associate term/i }).first(),
  ).toBeVisible({ timeout: 10000 });
  await expect(
    page.getByRole("combobox", { name: /do not associate/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // CANCEL button
  await expect(
    page.getByRole("button", { name: /^cancel$/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // SAVE button
  await expect(
    page.getByRole("button", { name: /^save$/i }).first(),
  ).toBeVisible({ timeout: 10000 });
});

async function goToIgnoreAction(page: Page) {
  await goToLinguisticType(page, "IGNORE");
}

async function createIgnoreActionIfTableEmpty(page: Page): Promise<void> {
  // Wait for the table to finish loading before checking empty state
  await dataRows(page)
    .first()
    .waitFor({ state: "visible", timeout: 10000 })
    .catch(() => {});
  const isEmpty = await page.locator("text=No data available").isVisible();
  if (!isEmpty) return;

  await page
    .getByRole("link", { name: /create ignore action/i })
    .first()
    .click();
  // Wait for the create form title to confirm the form has fully loaded
  await page
    .getByText("Create Ignore Action Term")
    .waitFor({ state: "visible", timeout: 15000 });
  await page.waitForTimeout(500);

  await page
    .locator("#linguistic-controls-name")
    .fill(`seed-ignore-${Date.now()}`);
  await page.waitForTimeout(300);

  const ignoreField = page.getByRole("combobox").first();
  await ignoreField.click();
  await page.keyboard.type("seedignore");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(500);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);

  await goToIgnoreAction(page);
}

test("LC-E-04: On IGNORE ACTION tab, Validate that clicking ... and the EDIT button opens the edit view with Title: Edit Ignore Action Term, Section: Name with Name input, Section: Ignore Action with input Ignore Action Term, button: CANCEL, button: SAVE", async ({
  page,
}) => {
  test.setTimeout(90000);
  await goToIgnoreAction(page);
  await createIgnoreActionIfTableEmpty(page);

  // Ensure IGNORE ACTION tab is active
  await page
    .getByRole("tab", { name: /ignore action/i })
    .first()
    .click();
  await page.waitForTimeout(500);

  // Open the "..." action menu on the first row
  const firstRow = dataRows(page).first();
  await firstRow.hover();
  await page.waitForTimeout(300);
  await firstRow.locator("button").last().click({ force: true });
  await page.waitForTimeout(500);

  // Click the EDIT menu item
  await page
    .getByRole("menuitem", { name: /^edit$/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Title
  await expect(
    page.getByText("Edit Ignore Action Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  // Section: Name label + Name input
  await expect(page.getByRole("heading", { name: "Name" }).first()).toBeVisible(
    { timeout: 10000 },
  );
  await expect(
    page.getByRole("textbox", { name: /name/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // Section: Ignore Action label + input
  await expect(
    page.getByRole("heading", { name: /ignore action/i }).first(),
  ).toBeVisible({ timeout: 10000 });
  await expect(
    page.getByRole("combobox", { name: /ignore action/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // CANCEL button
  await expect(
    page.getByRole("button", { name: /^cancel$/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // SAVE button
  await expect(
    page.getByRole("button", { name: /^save$/i }).first(),
  ).toBeVisible({ timeout: 10000 });
});

async function goToReplacement(page: Page) {
  await goToLinguisticType(page, "REPLACEMENT");
}

async function createReplacementIfTableEmpty(page: Page): Promise<void> {
  await dataRows(page)
    .first()
    .waitFor({ state: "visible", timeout: 10000 })
    .catch(() => {});
  const isEmpty = await page.locator("text=No data available").isVisible();
  if (!isEmpty) return;

  await page
    .getByRole("link", { name: /create replacement/i })
    .first()
    .click();
  // match either "Create Replacement" or "Create Replacement Term"
  await page
    .getByText(/create replacement/i)
    .first()
    .waitFor({ state: "visible", timeout: 15000 });
  await page.waitForTimeout(500);

  await page
    .locator("#linguistic-controls-name")
    .fill(`seed-replacement-${Date.now()}`);
  await page.waitForTimeout(300);

  const triggerField = page.getByRole("combobox").first();
  await triggerField.click();
  await page.keyboard.type("seedtrigger");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);

  // Replacement Term is a plain text input, not a combobox
  await page
    .getByRole("textbox", { name: /replacement term/i })
    .first()
    .fill("seedreplacement");
  await page.waitForTimeout(300);

  await page
    .getByRole("button", { name: /^create$/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  await goToReplacement(page);
}

test("LC-E-05: On REPLACEMENT tab, Validate that clicking ... and the EDIT button opens the edit view with Title: Edit Replacement Term, Section: Name with Name input, Section: Trigger Term with Trigger Term input, Section: Replacement Term with input Replacement Term, button: CANCEL, button: SAVE", async ({
  page,
}) => {
  await goToReplacement(page);
  await createReplacementIfTableEmpty(page);

  // Ensure REPLACEMENT tab is active
  await page
    .getByRole("tab", { name: /replacement/i })
    .first()
    .click();
  await page.waitForTimeout(500);

  // Open the "..." action menu on the first row
  const firstRow = dataRows(page).first();
  await firstRow.hover();
  await page.waitForTimeout(300);
  await firstRow.locator("button").last().click({ force: true });
  await page.waitForTimeout(500);

  // Click the EDIT menu item
  await page
    .getByRole("menuitem", { name: /^edit$/i })
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);

  // Title
  await expect(
    page.getByText("Edit Replacement Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  // Section: Name label + Name input
  await expect(page.getByRole("heading", { name: "Name" }).first()).toBeVisible(
    { timeout: 10000 },
  );
  await expect(
    page.getByRole("textbox", { name: /name/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // Section: Trigger Term label + input
  await expect(
    page.getByRole("heading", { name: "Trigger Term" }).first(),
  ).toBeVisible({ timeout: 10000 });
  await expect(
    page.getByRole("combobox", { name: /trigger term/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // Section: Replacement Term label + input (plain text input)
  await expect(
    page.getByRole("heading", { name: /replacement term/i }).first(),
  ).toBeVisible({ timeout: 10000 });
  await expect(
    page.getByRole("textbox", { name: /replacement term/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // CANCEL button
  await expect(
    page.getByRole("button", { name: /^cancel$/i }).first(),
  ).toBeVisible({ timeout: 10000 });

  // SAVE button
  await expect(
    page.getByRole("button", { name: /^save$/i }).first(),
  ).toBeVisible({ timeout: 10000 });
});

test("LC-E-06: Edit and save a ONE-WAY SYNONYM after updating trigger terms and one-way synonyms", async ({
  page,
}) => {
  await goToLinguisticControls(page);
  await createOneWaySynonymIfTableEmpty(page);

  const firstRow = dataRows(page).first();
  await firstRow.hover();
  await firstRow.locator("button").last().click({ force: true });
  await page
    .getByRole("menuitem", { name: /^edit$/i })
    .first()
    .click();
  await expect(
    page.getByText("Edit One-Way Synonym Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  const triggerField = page
    .getByRole("combobox", { name: /trigger term/i })
    .first();
  const synonymField = page.getByRole("combobox", { name: /synonym/i }).first();
  const fields = [triggerField, synonymField];

  for (const [index, field] of fields.entries()) {
    const chipField = field.locator(
      "xpath=ancestor::*[.//*[@data-testid='chip-counter']][1]",
    );
    const chipCounter = chipField.getByTestId("chip-counter");
    const chipCount = Number((await chipCounter.textContent())?.split("/")[0]);

    if (chipCount >= 2) {
      await chipField
        .locator(".MuiChip-root")
        .first()
        .locator("svg")
        .last()
        .click();
      await expect(chipCounter).toHaveText(`${chipCount - 1}/100`);
    } else {
      await field.click();
      await page.keyboard.type(`lc-e-06-${index}-${Date.now()}`);
      await page.keyboard.press("Enter");
    }
  }

  await page
    .getByRole("button", { name: /^save$/i })
    .first()
    .click();
  await expect(
    page.getByText("Edit One-Way Synonym Term", { exact: true }).first(),
  ).not.toBeVisible({ timeout: 15000 });
  await expect(dataRows(page).first()).toBeVisible({
    timeout: 15000,
  });
});

test("LC-E-07: Edit and save a TWO-WAY SYNONYM after updating two-way synonyms", async ({
  page,
}) => {
  await goToTwoWaySynonyms(page);
  await createTwoWaySynonymIfTableEmpty(page);

  const firstRow = dataRows(page).first();
  await firstRow.hover();
  await firstRow.locator("button").last().click({ force: true });
  await page
    .getByRole("menuitem", { name: /^edit$/i })
    .first()
    .click();
  await expect(
    page.getByText("Edit Two-Way Synonym Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  const synonymField = page.getByRole("combobox", { name: /synonym/i }).first();
  const chipField = synonymField.locator(
    "xpath=ancestor::*[.//*[@data-testid='chip-counter']][1]",
  );
  const chipCounter = chipField.getByTestId("chip-counter");
  let chipCount = Number((await chipCounter.textContent())?.split("/")[0]);

  while (chipCount < 3) {
    await synonymField.click();
    await page.keyboard.type(`lc-e-07-${Date.now()}`);
    await page.keyboard.press("Enter");
    chipCount += 1;
    await expect(chipCounter).toHaveText(`${chipCount}/100`);
  }
  await chipField
    .locator(".MuiChip-root")
    .first()
    .locator("svg")
    .last()
    .click();
  await expect(chipCounter).toHaveText(`${chipCount - 1}/100`);

  await page
    .getByRole("button", { name: /^save$/i })
    .first()
    .click();
  await expect(
    page.getByText("Edit Two-Way Synonym Term", { exact: true }).first(),
  ).not.toBeVisible({ timeout: 15000 });
  await expect(dataRows(page).first()).toBeVisible({
    timeout: 15000,
  });
});

test("LC-E-08: Edit and save a DO NOT ASSOCIATE term after updating trigger terms and do not associate terms", async ({
  page,
}) => {
  await goToDoNotAssociate(page);
  await createDoNotAssociateIfTableEmpty(page);

  const firstRow = dataRows(page).first();
  await firstRow.hover();
  await firstRow.locator("button").last().click({ force: true });
  await page
    .getByRole("menuitem", { name: /^edit$/i })
    .first()
    .click();
  await expect(
    page.getByText("Edit Do Not Associate Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  const triggerField = page
    .getByRole("combobox", { name: /trigger term/i })
    .first();
  const doNotAssociateField = page
    .getByRole("combobox", { name: /do not associate/i })
    .first();
  const fields = [triggerField, doNotAssociateField];

  for (const [index, field] of fields.entries()) {
    const chipField = field.locator(
      "xpath=ancestor::*[.//*[@data-testid='chip-counter']][1]",
    );
    const chipCounter = chipField.getByTestId("chip-counter");
    const chipCount = Number((await chipCounter.textContent())?.split("/")[0]);

    if (chipCount >= 2) {
      await chipField
        .locator(".MuiChip-root")
        .first()
        .locator("svg")
        .last()
        .click();
      await expect(chipCounter).toHaveText(`${chipCount - 1}/100`);
    } else {
      await field.click();
      await page.keyboard.type(`lc-e-08-${index}-${Date.now()}`);
      await page.keyboard.press("Enter");
    }
  }

  await page
    .getByRole("button", { name: /^save$/i })
    .first()
    .click();
  await expect(
    page.getByText("Edit Do Not Associate Term", { exact: true }).first(),
  ).not.toBeVisible({ timeout: 15000 });
  await expect(dataRows(page).first()).toBeVisible({
    timeout: 15000,
  });
});

test("LC-E-09: Edit and save an IGNORE ACTION TERM after updating ignore action terms", async ({
  page,
}) => {
  await goToIgnoreAction(page);
  await createIgnoreActionIfTableEmpty(page);

  const firstRow = dataRows(page).first();
  await firstRow.hover();
  await firstRow.locator("button").last().click({ force: true });
  await page
    .getByRole("menuitem", { name: /^edit$/i })
    .first()
    .click();
  await expect(
    page.getByText("Edit Ignore Action Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  const ignoreActionField = page
    .getByRole("combobox", { name: /ignore action/i })
    .first();
  const chipField = ignoreActionField.locator(
    "xpath=ancestor::*[.//*[@data-testid='chip-counter']][1]",
  );
  const chipCounter = chipField.getByTestId("chip-counter");
  const chipCount = Number((await chipCounter.textContent())?.split("/")[0]);

  if (chipCount >= 2) {
    const deleteIcon = chipField
      .locator(".MuiChip-root")
      .first()
      .locator("svg")
      .last();
    await deleteIcon.click();
    await expect(chipCounter).toHaveText(`${chipCount - 1}/100`);
  } else {
    await ignoreActionField.click();
    await page.keyboard.type(`lc-e-09-${Date.now()}`);
    await page.keyboard.press("Enter");
  }

  await page
    .getByRole("button", { name: /^save$/i })
    .first()
    .click();
  await expect(
    page.getByText("Edit Ignore Action Term", { exact: true }).first(),
  ).not.toBeVisible({ timeout: 15000 });
  await expect(dataRows(page).first()).toBeVisible({
    timeout: 15000,
  });
});

test("LC-E-10: Edit and save a REPLACEMENT term after updating trigger and replacement terms", async ({
  page,
}) => {
  await goToReplacement(page);
  await createReplacementIfTableEmpty(page);

  const firstRow = dataRows(page).first();
  await firstRow.hover();
  await firstRow.locator("button").last().click({ force: true });
  await page
    .getByRole("menuitem", { name: /^edit$/i })
    .first()
    .click();
  await expect(
    page.getByText("Edit Replacement Term", { exact: true }).first(),
  ).toBeVisible({ timeout: 10000 });

  const triggerField = page
    .getByRole("combobox", { name: /trigger term/i })
    .first();
  const triggerChipField = triggerField.locator(
    "xpath=ancestor::*[.//*[@data-testid='chip-counter']][1]",
  );
  const triggerCounter = triggerChipField.getByTestId("chip-counter");
  const triggerCount = Number(
    (await triggerCounter.textContent())?.split("/")[0],
  );

  if (triggerCount >= 2) {
    await triggerChipField
      .locator(".MuiChip-root")
      .first()
      .locator("svg")
      .last()
      .click();
    await expect(triggerCounter).toHaveText(`${triggerCount - 1}/100`);
  } else {
    await triggerField.click();
    await page.keyboard.type(`lc-e-10-trigger-${Date.now()}`);
    await page.keyboard.press("Enter");
  }

  await page
    .getByRole("textbox", { name: /replacement term/i })
    .first()
    .fill(`lc-e-10-replacement-${Date.now()}`);

  await page
    .getByRole("button", { name: /^save$/i })
    .first()
    .click();
  await expect(
    page.getByText("Edit Replacement Term", { exact: true }).first(),
  ).not.toBeVisible({ timeout: 15000 });
  await expect(dataRows(page).first()).toBeVisible({
    timeout: 15000,
  });
});
