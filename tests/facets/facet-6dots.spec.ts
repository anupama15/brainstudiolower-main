import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

/** Opens the Facets list page for the test collection/area. */
async function goToFacets(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/navigations/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});

  const pageContent = await page.content();
  if (!pageContent.includes(area)) {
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
  await page.waitForTimeout(1500);
}

/** Returns the number of real facet rows (excludes empty-state rows). */
async function countFacets(page: Page): Promise<number> {
  const rows = page.locator('[role="grid"] [role="rowgroup"] [role="row"]');
  const count = await rows.count();
  let real = 0;
  for (let i = 0; i < count; i++) {
    if ((await rows.nth(i).locator('[role="gridcell"]').count()) >= 3) real++;
  }
  return real;
}

/** Creates a facet when the list is empty so the visibility test can validate a real row. */
async function ensureFacetExists(page: Page) {
  const isEmpty = await page
    .getByText("No data available")
    .first()
    .isVisible()
    .catch(() => false);

  if (!isEmpty) return;

  const createLink = page.getByRole("link", { name: /create/i }).first();
  await createLink.click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);

  const propInput = page.locator('input[type="text"]').first();
  await propInput.click();
  await page.waitForTimeout(1000);

  const options = page.getByRole("option");
  await expect(options.first()).toBeVisible({ timeout: 10000 });

  const optionCount = await options.count();
  let chosenProp = "";
  for (let i = 0; i < optionCount; i++) {
    const text = (await options.nth(i).innerText()).trim();
    const prop = text.split(" (")[0].trim();
    if (prop) {
      await options.nth(i).click();
      chosenProp = prop;
      break;
    }
  }
  expect(chosenProp, "an unused property name should be available").not.toBe(
    "",
  );

  const displayName = `cc-facet-${Date.now()}`;
  await page.locator('input[name="name"]').fill(displayName);
  await page.getByRole("button", { name: "CREATE" }).click();
  await expect(page).not.toHaveURL(/_create/, { timeout: 30000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);

  await goToFacets(page);
}

test.describe("Facet 6-dots drag handle", () => {
  test.setTimeout(120000);

  test.beforeEach(async ({ page }) => {
    await goToFacets(page);
    await ensureFacetExists(page);
    await page
      .waitForSelector('[role="grid"] [role="rowgroup"] [role="row"]', {
        timeout: 30000,
      })
      .catch(() => {});
  });

  test("50 Validate that the user is able to see 6 dots at the right of each and every Facet line", async ({
    page,
  }) => {
    const facetCount = await countFacets(page);
    expect(
      facetCount,
      "There should be at least one visible facet row to validate",
    ).toBeGreaterThan(0);

    const rows = page.locator('[role="grid"] [role="rowgroup"] [role="row"]');
    const total = await rows.count();

    let realRowIndex = 0;
    for (let i = 0; i < total; i++) {
      const row = rows.nth(i);
      const cellCount = await row.locator('[role="gridcell"]').count();

      if (cellCount < 3) continue;

      const firstCell = row.locator('[role="gridcell"]').first();
      const handle = firstCell.locator(
        "img, svg, [role='button'], button, [draggable='true'], div[class*='drag' i], div[class*='grip' i], div[class*='handle' i], div[aria-label*='drag' i]",
      );

      await expect(
        handle.first(),
        `Row ${realRowIndex + 1}: expected the first-column 6-dot handle to be visible`,
      ).toBeVisible({ timeout: 15000 });

      realRowIndex++;
    }

    console.log(
      `✅ Verified 6-dot handle visible on all ${realRowIndex} facet row(s)`,
    );
  });

  test("51 Validate that the user is able to change the priority of the Facet by moving Facet line down by drag and drop", async ({
    page,
  }) => {
    const facetCount = await countFacets(page);
    expect(
      facetCount,
      "There should be at least 2 facet rows to validate drag and drop",
    ).toBeGreaterThanOrEqual(2);

    const rows = page.locator('[role="grid"] [role="rowgroup"] [role="row"]');

    // Record the names of the first two real rows before the drag
    const firstRow = rows.first();
    const secondRow = rows.nth(1);

    const firstName = (
      await firstRow.locator('[role="gridcell"]').nth(3).innerText()
    )
      .replace(/\s+/g, " ")
      .trim();
    const secondName = (
      await secondRow.locator('[role="gridcell"]').nth(3).innerText()
    )
      .replace(/\s+/g, " ")
      .trim();
    console.log(`Before drag — row 1: "${firstName}", row 2: "${secondName}"`);

    const dragSelector =
      "img, svg, [role='button'], button, [draggable='true'], div[class*='drag' i], div[class*='grip' i], div[class*='handle' i], div[aria-label*='drag' i]";
    const firstHandle = firstRow
      .locator('[role="gridcell"]')
      .first()
      .locator(dragSelector)
      .first();
    const secondHandle = secondRow
      .locator('[role="gridcell"]')
      .first()
      .locator(dragSelector)
      .first();

    await expect(firstHandle, "The first facet must show six dots").toBeVisible(
      { timeout: 10000 },
    );
    await expect(
      secondHandle,
      "The second facet must show six dots",
    ).toBeVisible({ timeout: 10000 });

    const sourceBox = await firstHandle.boundingBox();
    const targetBox = await secondRow.boundingBox();
    expect(
      sourceBox,
      "The first six-dot handle must have a bounding box",
    ).not.toBeNull();
    expect(
      targetBox,
      "The second facet row must have a bounding box",
    ).not.toBeNull();

    const sourceX = sourceBox!.x + sourceBox!.width / 2;
    const sourceY = sourceBox!.y + sourceBox!.height / 2;
    const targetX = targetBox!.x + targetBox!.width / 2;
    const targetY = targetBox!.y + targetBox!.height * 0.85;

    await page.mouse.move(sourceX, sourceY);
    await page.mouse.down();
    await page.waitForTimeout(400);
    await page.mouse.move(sourceX, sourceY + 8, { steps: 5 });
    await page.mouse.move(targetX, targetY, { steps: 20 });
    await page.waitForTimeout(400);
    await page.mouse.up();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.reload();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1000);
    await expect
      .poll(
        async () =>
          await page
            .locator('[role="grid"] [role="rowgroup"] [role="row"]')
            .evaluateAll((currentRows) =>
              currentRows
                .slice(0, 2)
                .map((row) =>
                  (
                    row.querySelectorAll('[role="gridcell"]')[3] as HTMLElement
                  )?.innerText
                    .replace(/\s+/g, " ")
                    .trim(),
                ),
            ),
        { timeout: 30000 },
      )
      .toEqual([secondName, firstName]);

    // After the drag, the original second row should now be first
    const newFirstName = (
      await page
        .locator('[role="grid"] [role="rowgroup"] [role="row"]')
        .first()
        .locator('[role="gridcell"]')
        .nth(3)
        .innerText()
    )
      .replace(/\s+/g, " ")
      .trim();
    const newSecondName = (
      await page
        .locator('[role="grid"] [role="rowgroup"] [role="row"]')
        .nth(1)
        .locator('[role="gridcell"]')
        .nth(3)
        .innerText()
    )
      .replace(/\s+/g, " ")
      .trim();

    console.log(
      `After drag — row 1: "${newFirstName}", row 2: "${newSecondName}"`,
    );

    expect(
      newFirstName,
      "After dragging row 1 down, the original row 2 should become row 1",
    ).toBe(secondName);
    expect(
      newSecondName,
      "After dragging row 1 down, the original row 1 should become row 2",
    ).toBe(firstName);

    console.log("✅ Facet priority changed successfully via drag and drop");
  });

  test("52 Validate that the user is able to change the priority of the Facet by moving Facet line up", async ({
    page,
  }) => {
    const facetCount = await countFacets(page);
    expect(
      facetCount,
      "There should be at least 2 facet rows to validate drag and drop",
    ).toBeGreaterThanOrEqual(2);

    const rows = page.locator('[role="grid"] [role="rowgroup"] [role="row"]');

    // Record the names of the first two real rows before the drag
    const firstRow = rows.first();
    const secondRow = rows.nth(1);

    const firstName = (
      await firstRow.locator('[role="gridcell"]').nth(3).innerText()
    )
      .replace(/\s+/g, " ")
      .trim();
    const secondName = (
      await secondRow.locator('[role="gridcell"]').nth(3).innerText()
    )
      .replace(/\s+/g, " ")
      .trim();
    console.log(`Before drag — row 1: "${firstName}", row 2: "${secondName}"`);

    const dragSource = secondRow.locator('[role="gridcell"]').first();
    const dropTarget = firstRow.locator('[role="gridcell"]').first();
    await expect(dragSource).toBeVisible({ timeout: 5000 });
    await expect(dropTarget).toBeVisible({ timeout: 5000 });
    const sourceBox = await dragSource.boundingBox();
    const targetBox = await dropTarget.boundingBox();
    expect(
      sourceBox,
      "Drag source bounding box should be available",
    ).not.toBeNull();
    expect(
      targetBox,
      "Drop target bounding box should be available",
    ).not.toBeNull();

    const sourceX = sourceBox!.x + sourceBox!.width / 2;
    const sourceY = sourceBox!.y + sourceBox!.height / 2;
    const targetX = targetBox!.x + targetBox!.width / 2;
    const targetY = targetBox!.y + 4;

    await page.mouse.move(sourceX, sourceY);
    await page.mouse.down();
    await page.waitForTimeout(400);
    await page.mouse.move(sourceX, sourceY + 8, { steps: 5 });
    await page.mouse.move(targetX, targetY, { steps: 20 });
    await page.waitForTimeout(400);
    await page.mouse.up();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    // After the drag, the original second row should now be first
    const newFirstName = (
      await page
        .locator('[role="grid"] [role="rowgroup"] [role="row"]')
        .first()
        .locator('[role="gridcell"]')
        .nth(3)
        .innerText()
    )
      .replace(/\s+/g, " ")
      .trim();
    const newSecondName = (
      await page
        .locator('[role="grid"] [role="rowgroup"] [role="row"]')
        .nth(1)
        .locator('[role="gridcell"]')
        .nth(3)
        .innerText()
    )
      .replace(/\s+/g, " ")
      .trim();

    console.log(
      `After drag — row 1: "${newFirstName}", row 2: "${newSecondName}"`,
    );

    expect(
      newFirstName,
      "After dragging row 2 up, the original row 2 should become row 1",
    ).toBe(secondName);
    expect(
      newSecondName,
      "After dragging row 2 up, the original row 1 should become row 2",
    ).toBe(firstName);

    console.log(
      "✅ Facet priority changed successfully by dragging up via drag and drop",
    );
  });
});
