import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

const REDIRECTS_TOOLTIP =
  "Redirect from a search term to a specific page. For example, shipping might redirect to /shipping.html.";

/** Opens the Redirects list page for the env's collection/area. */
async function goToRedirects(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/redirects/${collection}/${area}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(800);

  // If search is pre-filled (persisted from a previous test), click the X button to clear it.
  // Use force:true so Playwright bypasses interactability checks on the icon element.
  const search = searchInput(page);
  const currentVal = await search.inputValue().catch(() => "");
  if (currentVal) {
    await searchClearBtn(page)
      .click({ force: true, timeout: 5000 })
      .catch(() => {});
    await page.waitForTimeout(800);
  }
}

/** The pagination "X - Y of Z" range text locator. */
function rangeText(page: Page): Locator {
  return page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first();
}

/** The "[N] Redirects" counter (e.g. "5 Redirects"). */
function counterText(page: Page): Locator {
  return page.getByText(/^\s*\d+\s+Redirects\s*$/i).first();
}

/** Reads the integer N from the "[N] Redirects" counter. */
async function readCounter(page: Page): Promise<number> {
  const t =
    (await counterText(page)
      .textContent()
      .catch(() => "")) ?? "";
  return Number(t.match(/(\d+)/)?.[1] ?? 0);
}

/** The Search input on the Redirects page. */
function searchInput(page: Page): Locator {
  return page.getByRole("textbox", { name: /search/i }).first();
}

/** The Search "x" (clear) button — the trailing icon inside the search field. */
function searchClearBtn(page: Page): Locator {
  const searchRow = page
    .locator(".MuiInputBase-root")
    .filter({ has: searchInput(page) })
    .first();
  return searchRow.locator(".icon-wrapper-class").last();
}

/** Data rows of the Redirects grid (excludes the header row). */
function redirectRows(page: Page): Locator {
  return page.getByRole("row").filter({ has: page.getByRole("gridcell") });
}

/** Name of the given row (first line only — the cell may also render tag chips). */
async function rowName(row: Locator): Promise<string> {
  const full = (
    (await row.locator('[data-field="name"]').innerText()) ?? ""
  ).trim();
  return full.split("\n")[0].trim();
}

/** Last Modified of the given row. */
async function rowLastModified(row: Locator): Promise<string> {
  return (
    (await row.locator('[data-field="dateModified"]').innerText()) ?? ""
  ).trim();
}

/** The 6-dots drag handle cell of a row (MUI DataGrid row-reorder column). */
function rowDragHandle(row: Locator): Locator {
  return row.locator('[data-field="__reorder__"]').first();
}

/** HTML5 drag from `source` element onto `target` element via dispatchEvent
 *  with a shared DataTransfer. Works for native DnD where Playwright's
 *  `dragTo` (mouse synthetic events) fails to trigger React handlers. */
async function html5Drag(page: Page, source: Locator, target: Locator) {
  await source.evaluate(
    (src, tgt) => {
      if (!tgt) throw new Error("html5Drag: missing target element");
      const dt = new DataTransfer();
      const srcRect = (src as HTMLElement).getBoundingClientRect();
      const tgtRect = (tgt as HTMLElement).getBoundingClientRect();
      const sx = srcRect.left + srcRect.width / 2;
      const sy = srcRect.top + srcRect.height / 2;
      const tx = tgtRect.left + tgtRect.width / 2;
      const ty = tgtRect.top + tgtRect.height / 2;
      const fire = (el: Element, type: string, x: number, y: number) =>
        el.dispatchEvent(
          new DragEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            clientX: x,
            clientY: y,
            dataTransfer: dt,
          }),
        );
      fire(src, "dragstart", sx, sy);
      fire(tgt, "dragenter", tx, ty);
      fire(tgt, "dragover", tx, ty);
      fire(tgt, "drop", tx, ty);
      fire(src, "dragend", tx, ty);
    },
    await target.elementHandle(),
  );
}

/** Priority number from the given row (1st numeric token in the Priority cell). */
async function rowPriority(row: Locator): Promise<string> {
  const t = (await row.locator('[data-field="priority"]').innerText()) ?? "";
  return (t.match(/\d+/)?.[0] ?? "").trim();
}

/** Skips the current test when the active collection/area has no Redirects. */
async function skipIfNoRedirects(page: Page) {
  const hasRows = await redirectRows(page)
    .first()
    .waitFor({ state: "visible", timeout: 10000 })
    .then(() => true)
    .catch(() => false);
  if (!hasRows) {
    test.skip(true, "No redirects exist on the active collection/area");
  }
}

const MIN_REDIRECTS = 26; // > 24 so the list spans more than one page

/** Total redirects count read from the pagination range ("… of N"). */
async function totalRedirects(page: Page): Promise<number> {
  const t =
    (await rangeText(page)
      .textContent()
      .catch(() => "")) ?? "";
  return Number(t.match(/of\s+(\d+)/)?.[1] ?? 0);
}

/** The pagination footer (holds the range, "Page" label and the nav buttons). */
function paginationFooter(page: Page): Locator {
  return page
    .locator("div")
    .filter({ has: page.getByText(/^Page$/, { exact: true }) })
    .filter({ has: page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/) })
    .last();
}

/** The four pagination nav buttons (<<, <, >, >>). */
async function navButtons(page: Page) {
  const footer = paginationFooter(page);
  const btns = footer.getByRole("button");
  const n = await btns.count();
  expect(n).toBeGreaterThanOrEqual(4);
  return {
    first: btns.nth(n - 4),
    prev: btns.nth(n - 3),
    next: btns.nth(n - 2),
    last: btns.nth(n - 1),
  };
}

/** Returns a random lowercase-letters-only string. */
function randAlpha(n: number): string {
  let s = "";
  for (let i = 0; i < n; i++) {
    s += String.fromCharCode(97 + Math.floor(Math.random() * 26));
  }
  return s;
}

/** Opens the Redirect create page. */
async function openCreatePage(page: Page) {
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Creates a single redirect with the given name. Returns the chosen name.
 *  Required fields: Redirect Name, Trigger Terms (≥1 tag), Redirect URL. */
async function createRedirect(page: Page, name: string): Promise<string> {
  await openCreatePage(page);

  // Redirect Name
  await page.locator('input[name="name"]').fill(name);
  await page.waitForTimeout(200);

  // Trigger Terms — the text input that sits between the Trigger type
  // control and the Redirect URL input. Type the term and press Enter to
  // commit it as a tag.
  const allInputs = await page.locator("input").all();
  // Form layout: [name, ?, triggerTerms, url, ...]
  const triggerInput = allInputs[2];
  await triggerInput.click();
  await triggerInput.fill(name);
  await page.waitForTimeout(200);
  await triggerInput.press("Enter");
  await page.waitForTimeout(300);

  // Redirect URL
  await page.locator('input[name="url"]').fill(`/${name}.html`);
  await page.waitForTimeout(200);

  // Submit
  const createBtn = page.getByRole("button", { name: /^create$/i }).first();
  await createBtn.click();
  await page.waitForURL((u) => !/_create/.test(u.toString()), {
    timeout: 20000,
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1500);
  return name;
}

/** Seeds the collection/area with > MIN_REDIRECTS redirects so pagination is
 *  exercised. Runs in test.beforeAll. */
async function ensureMinRedirects(page: Page) {
  await goToRedirects(page);
  let total = await totalRedirects(page);
  let guard = 0;
  while (total < MIN_REDIRECTS) {
    await createRedirect(page, `ccrdsetup${randAlpha(8)}`);
    total = await totalRedirects(page);
    if (++guard > MIN_REDIRECTS + 5) break;
  }
}

test.describe("Redirects Table", () => {
  test.setTimeout(120000);

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(600000);
    const testEnv = process.env.TEST_ENV || "lower";
    const baseURL =
      testEnv === "upper"
        ? "https://cc.gbiqa.groupbycloud.com"
        : "https://cc.gbiqa-lo.groupbycloud.com";
    const authFile =
      testEnv === "upper"
        ? "./playwright/.auth/auth-upper.json"
        : "./playwright/.auth/auth-lower.json";
    const context = await browser.newContext({
      storageState: authFile,
      baseURL,
    });
    const page = await context.newPage();
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await ensureMinRedirects(page);
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
    await goToRedirects(page);
  });

  test("1.Validate that the user is able to see the list of fields on MERCHANDISING -> Redirects page", async ({
    page,
  }) => {
    // 2. Redirects header
    await expect(
      page.getByText("Redirects", { exact: true }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 1. "i" info button with the Redirects tooltip
    const infoIcon = page
      .locator(`[aria-label="${REDIRECTS_TOOLTIP}"]`)
      .first();
    await expect(infoIcon).toBeVisible({ timeout: 10000 });
    await infoIcon.hover();
    await expect(page.getByRole("tooltip")).toContainText(REDIRECTS_TOOLTIP, {
      timeout: 5000,
    });

    // 3. CREATE button
    await expect(
      page.getByRole("link", { name: /create/i }).first(),
    ).toBeVisible();

    // 4. ALL (n) tab
    await expect(
      page.getByRole("tab", { name: /all\s*\(\d+\)/i }),
    ).toBeVisible();

    // 5. Search line + "[N] Redirects" counter (e.g. "5 Redirects")
    // The counter is hidden below a wide breakpoint
    await page.setViewportSize({ width: 1920, height: 1080 });
    await expect(
      page.getByRole("textbox", { name: /search/i }).first(),
    ).toBeVisible();
    await expect(page.getByText(/\d+\s+Redirects/i).first()).toBeVisible({
      timeout: 10000,
    });

    // 6. Only my redirects checkbox
    await expect(
      page.getByRole("checkbox", { name: /only my redirects/i }),
    ).toBeVisible();

    // 7. Recently updated checkbox
    await expect(
      page.getByRole("checkbox", { name: /recently updated/i }),
    ).toBeVisible();

    // 8. FILTERS button
    await expect(
      page.getByRole("button", { name: /^filters$/i }),
    ).toBeVisible();

    // 9. Table with columns:
    //    checkbox | Priority | Name | Trigger | Redirect URL | Global |
    //    Last Modified | Copyable
    const grid = page.getByRole("grid").first();
    await expect(grid).toBeVisible();
    await expect(
      grid.getByRole("checkbox", { name: /select all rows/i }),
    ).toBeVisible();
    for (const col of [
      /^priority$/i,
      /^name$/i,
      /^trigger$/i,
      /^redirect url$/i,
      /^global$/i,
      /^last modified$/i,
      /^copyable$/i,
    ]) {
      await expect(grid.getByRole("columnheader", { name: col })).toBeVisible();
    }

    // 10. Pagination
    await expect(rangeText(page)).toBeVisible({ timeout: 10000 });
  });

  test("2.Validate that the user can start Search by redirect Name or/and Last Modified (from 1st symbol) and get valid results", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    const firstRow = redirectRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    const name = await rowName(firstRow);
    const lastMod = await rowLastModified(firstRow);
    expect(name.length).toBeGreaterThan(0);
    expect(lastMod.length).toBeGreaterThan(0);

    const dataRows = () => redirectRows(page);

    // Search by the 1st symbol of Name → results stay visible
    const search = searchInput(page);
    await search.fill(name[0]);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(300);
    await expect(dataRows().first()).toBeVisible({ timeout: 10000 });
    expect(await dataRows().count()).toBeGreaterThan(0);

    // Search by the full Name → every visible row matches it
    await search.fill(name);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(300);
    const rowsByName = dataRows();
    await expect(rowsByName.first()).toBeVisible({ timeout: 10000 });
    const nameCount = await rowsByName.count();
    expect(
      nameCount,
      `No rows found when searching for "${name}"`,
    ).toBeGreaterThan(0);
    for (let i = 0; i < nameCount; i++) {
      expect((await rowName(rowsByName.nth(i))).toLowerCase()).toContain(
        name.toLowerCase(),
      );
    }

    // Clear, then search by the 1st symbol of Last Modified
    await search.fill("");
    await page.waitForLoadState("networkidle").catch(() => {});
    await search.fill(lastMod[0]);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(300);
    await expect(dataRows().first()).toBeVisible({ timeout: 10000 });
    expect(await dataRows().count()).toBeGreaterThan(0);
  });

  test('4.Validate that the user can click on "X" btn to clear added search query in Search line', async ({
    page,
  }) => {
    const search = searchInput(page);
    await search.fill("a");
    await page.waitForTimeout(800);

    // Clear "x" appears, click it → input becomes empty
    const clearBtn = searchClearBtn(page);
    await expect(clearBtn).toBeVisible({ timeout: 5000 });
    await clearBtn.click();
    await page.waitForTimeout(500);

    await expect(search).toHaveValue("", { timeout: 5000 });
  });

  test('5.Validate that the user is NOT able to see "X" btn in Search line when the field is empty', async ({
    page,
  }) => {
    const search = searchInput(page);
    await expect(search).toHaveValue("");

    // The Search row contains exactly one icon when the field is empty (the
    // magnifier). The clear "x" is only rendered while the field has content.
    const searchRow = page
      .locator(".MuiInputBase-root")
      .filter({ has: search })
      .first();
    const iconCountEmpty = await searchRow
      .locator(".icon-wrapper-class")
      .count();
    expect(iconCountEmpty).toBeLessThanOrEqual(1);

    // Type something → a second icon (the "x") shows up
    await search.fill("a");
    await page.waitForTimeout(500);
    const iconCountFilled = await searchRow
      .locator(".icon-wrapper-class")
      .count();
    expect(iconCountFilled).toBeGreaterThan(iconCountEmpty);
  });

  test("6.Validate that [number_of_redirects_on_the_page] Redirects counter changes according to the number of Redirects on the page", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    // Initial counter — total redirects in the active collection/area
    const initial = await readCounter(page);
    expect(initial).toBeGreaterThan(0);

    // Filter the list down by typing the first row's Name
    const firstRow = redirectRows(page).first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    const name = await rowName(firstRow);

    const search = searchInput(page);
    await search.fill(name);
    await page.waitForTimeout(1200);

    // Counter must drop and match the number of currently visible rows
    const filtered = await readCounter(page);
    expect(filtered).toBeLessThanOrEqual(initial);
    expect(filtered).toBe(await redirectRows(page).count());

    // Clear → counter goes back to the initial total
    await search.fill("");
    await page.waitForTimeout(1200);
    expect(await readCounter(page)).toBe(initial);
  });

  test("7.Validate that the Pagination works correctly for Merchandising-> Redirects page", async ({
    page,
  }) => {
    // Setup (beforeAll) guarantees > 24 redirects so the list spans more than one page
    const total = await totalRedirects(page);
    expect(total).toBeGreaterThan(24);

    // Initial range: "1 - N"
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // Click ">" — range no longer starts at "1 -"
    let nav = await navButtons(page);
    await nav.next.click();
    await page.waitForTimeout(1200);
    await expect(rangeText(page)).not.toHaveText(/^\s*1\s*-/, {
      timeout: 10000,
    });

    // Click "<" — back to "1 -"
    nav = await navButtons(page);
    await nav.prev.click();
    await page.waitForTimeout(1200);
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });

    // Click ">>" — range ends at the total (Y == N in "X - Y of N")
    nav = await navButtons(page);
    await nav.last.click();
    await page.waitForTimeout(1200);
    const lastRange = (await rangeText(page).textContent()) ?? "";
    const m = lastRange.match(/\d+\s*-\s*(\d+)\s+of\s+(\d+)/);
    expect(m, `unexpected range text: ${lastRange}`).not.toBeNull();
    expect(Number(m![1])).toBe(Number(m![2]));
    // ">" and ">>" disabled on the last page
    nav = await navButtons(page);
    await expect(nav.last).toBeDisabled({ timeout: 5000 });
    await expect(nav.next).toBeDisabled({ timeout: 5000 });

    // Click "<<" — back to first page ("1 -")
    nav = await navButtons(page);
    await nav.first.click();
    await page.waitForTimeout(1200);
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });
    nav = await navButtons(page);
    await expect(nav.first).toBeDisabled({ timeout: 5000 });
    await expect(nav.prev).toBeDisabled({ timeout: 5000 });
  });

  test("7.1.Validate that the user can create a Redirect and he will be redirected to the page where Redirect is located (e.g. 2nd)", async ({
    page,
  }) => {
    test.setTimeout(240000);
    // The list spans more than one page (setup guarantees > 24 redirects)
    expect(await totalRedirects(page)).toBeGreaterThan(24);

    const name = `ccrdredir${randAlpha(8)}`;
    await createRedirect(page, name);

    // After creation the user lands on the page that contains the new redirect
    await expect(
      redirectRows(page).filter({ hasText: name }).first(),
    ).toBeVisible({ timeout: 15000 });

    // ...and that is NOT the first page (range no longer starts at "1 -")
    const t = (await rangeText(page).textContent()) ?? "";
    expect(t).not.toMatch(/^\s*1\s*-\s*\d+\s+of/);
  });

  test("7.2.Validate that the user can create a Redirect and use << / < / > / >> buttons to reach and stay on the page where the new Redirect is located", async ({
    page,
  }) => {
    test.setTimeout(240000);
    expect(await totalRedirects(page)).toBeGreaterThan(24);

    const name = `ccrdnav${randAlpha(8)}`;
    await createRedirect(page, name);

    // Creation lands on the page with the new redirect
    await expect(
      redirectRows(page).filter({ hasText: name }).first(),
    ).toBeVisible({ timeout: 15000 });

    // Go to the first page via "<<": the new redirect is no longer shown
    let nav = await navButtons(page);
    await nav.first.click();
    await page.waitForTimeout(1200);
    await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });
    await expect(redirectRows(page).filter({ hasText: name })).toHaveCount(0);

    // Go to the last page via ">>": the new redirect is shown again and we stay there
    nav = await navButtons(page);
    await nav.last.click();
    await page.waitForTimeout(1200);
    await expect(
      redirectRows(page).filter({ hasText: name }).first(),
    ).toBeVisible({ timeout: 10000 });
    // Staying on the selected (last) page — ">>" / ">" are disabled
    nav = await navButtons(page);
    await expect(nav.last).toBeDisabled({ timeout: 5000 });
    await expect(nav.next).toBeDisabled({ timeout: 5000 });
  });

  test("8.Validate that the user is able to see 6 dots at the left of each and every Redirect line", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    const rows = redirectRows(page);
    const count = await rows.count();
    expect(count).toBeGreaterThan(0);

    for (let i = 0; i < count; i++) {
      const row = rows.nth(i);
      await row.scrollIntoViewIfNeeded();
      await row.hover();
      const handle = rowDragHandle(row);
      await expect(handle).toBeVisible({ timeout: 5000 });
    }
  });

  test("9.Validate that the user is able to change the priority of the Redirect by moving Redirect line down", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    expect(await redirectRows(page).count()).toBeGreaterThanOrEqual(2);

    const firstRow = redirectRows(page).nth(0);
    const secondRow = redirectRows(page).nth(1);
    const firstName = await rowName(firstRow);
    const secondName = await rowName(secondRow);

    // Drag the 6-dot handle on row 1 down past row 2 using mouse events
    const dragHandle = rowDragHandle(firstRow);
    await expect(dragHandle).toBeVisible({ timeout: 5000 });

    const handleBox = await dragHandle.boundingBox();
    const targetBox = await secondRow.boundingBox();
    expect(
      handleBox,
      "Drag handle bounding box should be available",
    ).not.toBeNull();
    expect(
      targetBox,
      "Target row bounding box should be available",
    ).not.toBeNull();

    const sourceX = handleBox!.x + handleBox!.width / 2;
    const sourceY = handleBox!.y + handleBox!.height / 2;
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
    await page.waitForTimeout(1500);

    // Rows have swapped
    const newFirstRow = redirectRows(page).nth(0);
    const newSecondRow = redirectRows(page).nth(1);
    expect(await rowName(newFirstRow)).toBe(secondName);
    expect(await rowName(newSecondRow)).toBe(firstName);
  });

  test("10.Validate that the user is able to change the priority of the Redirect by moving rule line up", async ({
    page,
  }) => {
    await skipIfNoRedirects(page);
    expect(await redirectRows(page).count()).toBeGreaterThanOrEqual(2);

    const firstRow = redirectRows(page).nth(0);
    const secondRow = redirectRows(page).nth(1);
    const firstName = await rowName(firstRow);
    const secondName = await rowName(secondRow);

    // Drag the 6-dot handle on row 2 up past row 1 using mouse events
    const dragHandle = rowDragHandle(secondRow);
    await expect(dragHandle).toBeVisible({ timeout: 5000 });

    const handleBox = await dragHandle.boundingBox();
    const targetBox = await firstRow.boundingBox();
    expect(
      handleBox,
      "Drag handle bounding box should be available",
    ).not.toBeNull();
    expect(
      targetBox,
      "Target row bounding box should be available",
    ).not.toBeNull();

    const sourceX = handleBox!.x + handleBox!.width / 2;
    const sourceY = handleBox!.y + handleBox!.height / 2;
    const targetX = targetBox!.x + targetBox!.width / 2;
    const targetY = targetBox!.y + targetBox!.height * 0.15;

    await page.mouse.move(sourceX, sourceY);
    await page.mouse.down();
    await page.waitForTimeout(400);
    await page.mouse.move(sourceX, sourceY - 8, { steps: 5 });
    await page.mouse.move(targetX, targetY, { steps: 20 });
    await page.waitForTimeout(400);
    await page.mouse.up();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    // Rows have swapped
    const newFirstRow = redirectRows(page).nth(0);
    const newSecondRow = redirectRows(page).nth(1);
    expect(await rowName(newFirstRow)).toBe(secondName);
    expect(await rowName(newSecondRow)).toBe(firstName);
  });

  test("131.Validate that the user is able to click on redirect Name to edit the Redirect", async ({
    page,
  }) => {
    // If no redirects are visible, create one first
    const noData = await page
      .getByText(/no data available/i)
      .isVisible()
      .catch(() => false);
    if (noData) {
      await createRedirect(page, `ccrdsetup${randAlpha(8)}`);
      await goToRedirects(page);
    }

    const rows = redirectRows(page);
    await rows.first().waitFor({ state: "visible", timeout: 10000 });

    // Hover the row to activate interactive state, then click the redirect name.
    // The first line of the Name cell is always the redirect name (even in rows with trigger tags).
    // getByText with exact:true finds exactly that inner element, not the outer wrapper or tag chips.
    const row = rows.first();
    await row.hover();
    await page.waitForTimeout(300);
    const nameCell = row.locator('[data-field="name"]');
    const nameText = (await nameCell.innerText()).split("\n")[0].trim();
    await nameCell.getByText(nameText, { exact: true }).click();

    // Should navigate to the edit page
    await page.waitForURL(/[?&]id=/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(page).toHaveURL(/[?&]id=/);
  });

  test('132.Validate that the user is able to click on "..." -> Edit to edit the Redirect', async ({
    page,
  }) => {
    await skipIfNoRedirects(page);

    // Hover over the first row to reveal the "..." button
    const firstRow = redirectRows(page).first();
    await firstRow.waitFor({ state: "visible", timeout: 10000 });
    await firstRow.hover();
    await page.waitForTimeout(300);

    const dotsButton = firstRow.getByRole("button", { name: "More options" });
    await dotsButton.waitFor({ state: "visible", timeout: 5000 });
    await dotsButton.click();

    // Click Edit in the menu
    const editItem = page.getByRole("menuitem", { name: /^edit$/i });
    await editItem.waitFor({ state: "visible", timeout: 5000 });
    await editItem.click();

    // Should navigate to the edit page
    await page.waitForURL(/[?&]id=/, { timeout: 15000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(page).toHaveURL(/[?&]id=/);
  });
});
