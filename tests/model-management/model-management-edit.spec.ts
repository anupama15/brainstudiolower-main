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

/** Opens the three-dots (more) menu on the first model row. */
async function openRowMenu(page: Page) {
  // the list renders as a grid (not a <table>); data rows carry a "More options" button
  const firstRow = page
    .getByRole("row")
    .filter({ has: page.getByRole("button", { name: /more options/i }) })
    .first();
  await firstRow.waitFor({ state: "visible", timeout: 30000 });
  await firstRow.hover();
  await page.waitForTimeout(300);
  await firstRow.getByRole("button", { name: /more options/i }).click();
  await page.waitForTimeout(300);
}

// ─── Edit tests ───────────────────────────────────────────────────────────────

test.describe("Model Management — Edit", () => {
  test.setTimeout(60000);

  test.beforeEach(async ({ page }) => {
    await goToModelManagement(page);
  });

  test("MM-E-01: Three-dots menu contains a View option", async ({ page }) => {
    await openRowMenu(page);
    await expect(
      page.getByRole("menuitem", { name: /^view$/i }).first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("MM-E-02: Clicking View navigates to the view model page", async ({
    page,
  }) => {
    const listUrl = page.url();
    const modelId = (
      await page
        .getByRole("row")
        .filter({ has: page.getByRole("button", { name: /more options/i }) })
        .first()
        .innerText()
    )
      .split("\n")[0]
      .trim();
    await openRowMenu(page);
    await page
      .getByRole("menuitem", { name: /^view$/i })
      .first()
      .click();
    await page.waitForURL((url) => url.href !== listUrl, { timeout: 15000 });
    expect(page.url()).toContain("recsModel");
    expect(decodeURIComponent(page.url())).toContain(modelId);
  });

  test("MM-E-03: View page shows the model name field pre-filled", async ({
    page,
  }) => {
    await openRowMenu(page);
    await page
      .getByRole("menuitem", { name: /^view$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    const nameInput = page.getByRole("textbox", { name: /name/i }).first();
    await expect(nameInput).toBeVisible({ timeout: 10000 });
    const value = await nameInput.inputValue();
    expect(value.length).toBeGreaterThan(0);
  });

  test("MM-E-04: Edit form shows the model type step in the stepper", async ({
    page,
  }) => {
    await openRowMenu(page);
    // recs models expose "View" (not "Edit") in the row menu; it opens the model editor
    await page
      .getByRole("menuitem", { name: /^view$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    await expect(page.getByText(/model type/i).first()).toBeVisible({
      timeout: 10000,
    });
  });

  test("MM-E-05: Edit form shows a Save or Submit button", async ({ page }) => {
    await openRowMenu(page);
    await page
      .getByRole("menuitem", { name: /^view$/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);

    // Save stays disabled until the form is changed — only presence is checked
    await expect(
      page.getByRole("button", { name: /save|submit/i }).first(),
    ).toBeVisible({ timeout: 10000 });
  });

  test("MM-E-06: Navigating back from view returns to the model list", async ({
    page,
  }) => {
    const listUrl = page.url();
    await openRowMenu(page);
    await page
      .getByRole("menuitem", { name: /^view$/i })
      .first()
      .click();
    await page.waitForURL((url) => url.href !== listUrl, { timeout: 15000 });

    await page.goBack();
    await page.waitForURL(listUrl, { timeout: 15000 });

    await expect(
      page
        .getByRole("row")
        .filter({ has: page.getByRole("button", { name: /more options/i }) })
        .first(),
    ).toBeVisible({ timeout: 30000 });
  });
});
