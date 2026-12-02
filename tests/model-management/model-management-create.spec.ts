import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getEnvironment } from "../../config/environments";

const RECS_MODEL_COLLECTION: Record<string, string> = {
  lower: "productsClothingTest",
  upper: "productionproduct",
};

function getRecsModelCollection(): string {
  return RECS_MODEL_COLLECTION[getEnvironment()] ?? "productsClothingTest";
}

async function goToModelManagement(page: Page) {
  const collection = getRecsModelCollection();
  await page.goto(`/merchandising/recsModel/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

async function goToCreatePage(page: Page) {
  await goToModelManagement(page);
  await page
    .getByRole("link", { name: /^create$/i })
    .first()
    .click();
  await page.waitForURL(/recsModel.*create|_create/i, { timeout: 15000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(500);
}

// Model types confirmed present on productionproduct (upper) and productsClothingTest (lower).
// "Recently Viewed" is not available in these collections.
const MODEL_TYPES = [
  "Recommended for you",
  "Others you may like",
  "Frequently bought together",
  "Similar Items",
  "Buy it again",
  "On Sale",
];

// ─── Create tests ─────────────────────────────────────────────────────────────

test.describe("Model Management — Create", () => {
  test.setTimeout(60000);

  test("MM-C-01: CREATE button navigates to the create page", async ({
    page,
  }) => {
    await goToModelManagement(page);
    const createBtn = page.getByRole("link", { name: /^create$/i }).first();
    await expect(createBtn).toBeVisible({ timeout: 10000 });
    await createBtn.click();
    await page.waitForURL(/recsModel.*create|_create/i, { timeout: 15000 });
    await expect(page).toHaveURL(/recsModel.*create|_create/i);
  });

  test("MM-C-02: Name the Model step shows heading, subtitle, and name input", async ({
    page,
  }) => {
    await goToCreatePage(page);

    const nextBtn = page.getByRole("button", { name: /next/i }).first();
    const hasNextBtn = await nextBtn
      .isVisible({ timeout: 2000 })
      .catch(() => false);

    if (hasNextBtn) {
      // Stepper UI (lower): select a model type and advance to the name step
      await page.getByText(MODEL_TYPES[0], { exact: false }).first().click();
      await page.waitForTimeout(300);
      await nextBtn.click();
      await page.waitForTimeout(500);
    }

    await expect(page.getByText(/name the model/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(
      page
        .getByText(
          /Choose a memorable name that will appear in the model dropdown menus/i,
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page.getByRole("textbox", { name: /name/i }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("MM-C-03: All model types are listed on the type-selection step", async ({
    page,
  }) => {
    await goToCreatePage(page);
    await expect(page.getByText(/choose a model type/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(
      page.getByText(/validate with your Rezolve Ai representative/i).first(),
    ).toBeVisible({ timeout: 10000 });
    for (const modelType of MODEL_TYPES) {
      await expect(
        page.getByText(new RegExp(modelType, "i")).first(),
      ).toBeVisible({ timeout: 10000 });
    }
  });

  test("MM-C-04: Selecting a model type enables the CREATE button", async ({
    page,
  }) => {
    await goToCreatePage(page);
    const createBtn = page.getByRole("button", { name: /^create$/i }).first();
    await page.getByRole("textbox").first().fill("Automation Test Model");
    await page.waitForTimeout(300);
    await expect(createBtn).toBeDisabled({ timeout: 5000 });
    await page.getByText(MODEL_TYPES[0], { exact: false }).first().click();
    await page.waitForTimeout(300);
    await expect(createBtn).toBeEnabled({ timeout: 5000 });
  });

  test("MM-C-05: Selecting a model type replaces the Data Requirements placeholder", async ({
    page,
  }) => {
    await goToCreatePage(page);
    await expect(
      page.getByText(/select a model to see data requirements/i).first(),
    ).toBeVisible({ timeout: 10000 });
    await page.getByText(MODEL_TYPES[0], { exact: false }).first().click();
    await page.waitForTimeout(300);
    await expect(
      page.getByText(/select a model to see data requirements/i),
    ).not.toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/data requirements/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("MM-C-06: CREATE is disabled with model only, enabled after filling name", async ({
    page,
  }) => {
    await goToCreatePage(page);
    const createBtn = page.getByRole("button", { name: /^create$/i }).first();
    await page.getByText(MODEL_TYPES[0], { exact: false }).first().click();
    await page.waitForTimeout(300);
    await expect(createBtn).toBeDisabled({ timeout: 5000 });
    await page
      .getByRole("textbox", { name: /name/i })
      .first()
      .fill("Automation Test Model");
    await page.waitForTimeout(300);
    await expect(createBtn).toBeEnabled({ timeout: 5000 });
  });

  test("MM-C-07: CREATE is disabled with name only, enabled after selecting a model type", async ({
    page,
  }) => {
    await goToCreatePage(page);
    const createBtn = page.getByRole("button", { name: /^create$/i }).first();
    await page
      .getByRole("textbox", { name: /name/i })
      .first()
      .fill("Automation Test Model");
    await page.waitForTimeout(300);
    await expect(createBtn).toBeDisabled({ timeout: 5000 });
    await page.getByText(MODEL_TYPES[0], { exact: false }).first().click();
    await page.waitForTimeout(300);
    await expect(createBtn).toBeEnabled({ timeout: 5000 });
  });

  test("MM-C-08: Each model type expands and all its radio buttons are selectable", async ({
    page,
  }) => {
    await goToCreatePage(page);

    for (const modelType of MODEL_TYPES) {
      await page.getByText(modelType, { exact: false }).first().click();
      await page.waitForTimeout(400);

      const radios = page.getByRole("radio");
      const count = await radios.count();

      // some models have no sub-options — skip radio check for those
      for (let i = 0; i < count; i++) {
        const radio = radios.nth(i);
        await radio.click();
        await page.waitForTimeout(200);
        await expect(radio).toBeChecked({ timeout: 5000 });
      }
    }
  });

  test("MM-C-09: Selecting each model type shows data under Data Requirements", async ({
    page,
  }) => {
    await goToCreatePage(page);
    const seenRequirements = new Set<string>();

    for (const modelType of MODEL_TYPES) {
      await page.getByText(modelType, { exact: false }).first().click();
      await page.waitForTimeout(400);
      await expect(
        page.getByText(/select a model to see data requirements/i),
      ).not.toBeVisible({ timeout: 5000 });

      // capture requirements panel text to confirm it's populated and unique per model
      const requirementsText = await page
        .getByText(/data requirements/i)
        .first()
        .locator("xpath=ancestor::*[position()=3]")
        .innerText()
        .catch(() => "");

      expect(requirementsText.trim().length).toBeGreaterThan(0);
      seenRequirements.add(requirementsText.trim());
    }

    // every model must produce distinct requirements content
    expect(seenRequirements.size).toBe(MODEL_TYPES.length);
  });

  test("MM-C-10: Create a Similar Items model and verify it appears then delete it", async ({
    page,
  }) => {
    test.setTimeout(120000);
    const modelName = `AutoTest-SimilarItems-${Date.now()}`;

    // this test always uses productsClothing regardless of environment
    await page.goto(`/merchandising/recsModel/productsClothing`);
    await page.waitForLoadState("networkidle").catch(() => {});
    // Lower sometimes hangs on "Loading." — reload until the list renders
    for (let i = 0; i < 2; i++) {
      const loaded = await page
        .getByRole("link", { name: /^create$/i })
        .first()
        .waitFor({ timeout: 20000 })
        .then(() => true)
        .catch(() => false);
      if (loaded) break;
      await page.reload();
      await page.waitForLoadState("networkidle").catch(() => {});
    }
    await page
      .getByRole("link", { name: /^create$/i })
      .first()
      .click();
    await page.waitForURL(/recsModel.*create|_create/i, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(500);

    await page.getByRole("textbox", { name: /name/i }).first().fill(modelName);
    await page.getByText("Similar Items", { exact: false }).first().click();
    await page.waitForTimeout(300);
    const createBtn = page.getByRole("button", { name: /^create$/i }).first();
    await expect(createBtn).toBeEnabled({ timeout: 5000 });
    // App shows no UI error on failure (e.g. GCP 20-model quota), so assert the API response
    const [createResponse] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.request().method() === "POST" &&
          /\/recommendation\/models\//.test(r.url()),
        { timeout: 30000 },
      ),
      createBtn.click(),
    ]);
    expect(
      createResponse.ok(),
      `Create model API failed: ${await createResponse.text().catch(() => "")}`,
    ).toBe(true);
    await page.waitForURL((url) => !url.pathname.includes("_create"), {
      timeout: 20000,
    });
    await page.waitForLoadState("networkidle").catch(() => {});

    await page.goto(`/merchandising/recsModel/productsClothing`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);
    // search to locate the model regardless of pagination
    await page
      .getByRole("textbox", { name: /search/i })
      .first()
      .fill(modelName);
    await page.waitForTimeout(800);
    await expect(page.getByText(modelName).first()).toBeVisible({
      timeout: 15000,
    });

    // delete the created model to clean up
    const row = page.getByRole("row").filter({ hasText: modelName }).first();
    await row.hover();
    await page.waitForTimeout(300);
    await row.locator("button").last().click();
    await page.waitForTimeout(300);
    await page
      .getByRole("menuitem", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForTimeout(500);
    await page
      .getByRole("button", { name: /^delete$/i })
      .first()
      .click();
    await page.waitForTimeout(1000);
    await expect(page.getByText(modelName)).not.toBeVisible({ timeout: 10000 });
  });
});
