import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getEnvironment } from "../../config/environments";

// collection differs per environment — not part of standard getTestTarget()
// lower uses productsClothing: productsClothingTest holds a single model, too few to verify filtering
const RECS_MODEL_COLLECTION: Record<string, string> = {
  lower: "productsClothing",
  upper: "productionproduct",
};

function getRecsModelCollection(): string {
  return RECS_MODEL_COLLECTION[getEnvironment()] ?? "productsClothing";
}

async function goToModelManagement(page: Page) {
  const collection = getRecsModelCollection();
  await page.goto(`/merchandising/recsModel/${collection}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

// ─── Table tests ──────────────────────────────────────────────────────────────

test.describe("Model Management — Table", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToModelManagement(page);
  });

  test("MM-T-00: Info icon shows expected tooltip text", async ({ page }) => {
    const infoIcon = page
      .locator(
        '[data-testid*="info"], [class*="info"], button[aria-label*="info" i], svg[aria-label*="info" i], i.fa-info-circle, [class*="InfoOutlined"], [class*="info-icon"]',
      )
      .first();
    await infoIcon.hover();
    await expect(
      page
        .getByText(/Create, oversee, and fine-tune your recommendation models/i)
        .first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page
        .getByText(
          /Placement and Filters can be adjusted once the model is trained/i,
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("MM-T-01: Page loads and shows Model Management heading", async ({
    page,
  }) => {
    await expect(
      page.getByText(/recs management|model management/i).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("MM-T-02: Table displays expected columns", async ({ page }) => {
    await expect(page.getByText(/model id/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText(/model name/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText(/model type/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText(/ready to query/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText(/data state/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText(/business objective/i).first()).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText(/created date/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("MM-T-03: CREATE button is visible", async ({ page }) => {
    await expect(
      page.getByRole("link", { name: /^create$/i }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("MM-T-04: Search input is present", async ({ page }) => {
    await expect(
      page.getByRole("textbox", { name: /search/i }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("MM-T-05: Searching filters the model list by model name only", async ({
    page,
  }) => {
    const rows = page
      .getByRole("row")
      .filter({ has: page.getByRole("button", { name: /more options/i }) });
    const nameCells = rows.locator('[data-field="displayName"]');
    await expect(rows.first()).toBeVisible({ timeout: 30000 });

    const names = (await nameCells.allInnerTexts()).map((n) => n.trim());
    const ids = (await rows.locator('[data-field="name"]').allInnerTexts()).map(
      (n) => n.trim(),
    );
    const searchInput = page.getByRole("textbox", { name: /search/i }).first();

    // search by an existing model name: only rows whose name contains it remain
    const term = names[0];
    const expectedCount = names.filter((n) =>
      n.toLowerCase().includes(term.toLowerCase()),
    ).length;
    await searchInput.fill(term);
    await expect(rows).toHaveCount(expectedCount, { timeout: 15000 });
    for (const name of await nameCells.allInnerTexts()) {
      expect(name.toLowerCase()).toContain(term.toLowerCase());
    }

    // a model-ID fragment that appears in no model name must not match anything
    const idOnlyTerm = ids
      .map((id) => id.split("_").slice(1).join("_"))
      .find(
        (fragment) =>
          fragment.length > 2 &&
          !names.some((n) => n.toLowerCase().includes(fragment.toLowerCase())),
      );
    test.skip(!idOnlyTerm, "No model-ID fragment absent from all model names");
    await searchInput.fill(idOnlyTerm!);
    await expect(rows).toHaveCount(0, { timeout: 15000 });
  });

  test("MM-T-06: Clearing search restores the model list", async ({ page }) => {
    const rows = page
      .getByRole("row")
      .filter({ has: page.getByRole("button", { name: /more options/i }) });
    await expect(rows.first()).toBeVisible({ timeout: 30000 });
    const initialCount = await rows.count();

    const searchInput = page.getByRole("textbox", { name: /search/i }).first();
    await searchInput.fill("zzz_nonexistent_xyz");
    await expect(rows).toHaveCount(0, { timeout: 15000 });

    await searchInput.clear();
    await expect(rows).toHaveCount(initialCount, { timeout: 15000 });
  });
});
