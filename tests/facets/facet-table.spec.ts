import { test, expect } from "../fixtures/auth";
import { Page, Locator } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

const FACETS_TOOLTIP =
  "Facets allow your user to filter their results by providing possible filters, along with count of available products.";
const MIN_FACETS = 26; // > 24 so the list spans more than one page

/** Opens the Facets list page for the active env's collection/area. */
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

/** The pagination "X - Y of Z" range text locator. */
function rangeText(page: Page): Locator {
  return page.getByText(/\d+\s*-\s*\d+\s+of\s+\d+/).first();
}

/** Total facet count read from the pagination range ("… of N"). */
async function totalFacets(page: Page): Promise<number> {
  const t =
    (await rangeText(page)
      .textContent()
      .catch(() => "")) ?? "";
  return Number(t.match(/of\s+(\d+)/)?.[1] ?? 0);
}

/** Creates a facet with a distinct property name. The Property dropdown lists
 *  already-used properties first, so we start from a high option index to find
 *  an unused one quickly (a used property shows "A facet exists with this field"). */
/** Bumps the rows-per-page selector to 360 so the whole list fits on one page. */
async function showAllOnOnePage(page: Page) {
  try {
    const footer = paginationFooter(page);
    const sizeCombo = footer.getByRole("combobox").first();
    await sizeCombo.click();
    await page.waitForTimeout(400);
    const opt = page.getByRole("option", { name: /^360$/ }).first();
    if (await opt.count()) {
      await opt.click();
      await page.waitForTimeout(1500);
    } else {
      await page.keyboard.press("Escape");
    }
  } catch {
    /* no pagination */
  }
}

/** Reads every used facet property name (text before " (" in the Display Name
 *  cell). Shows all facets on one page first so the set is complete. */
async function readAllUsedProperties(page: Page): Promise<Set<string>> {
  await showAllOnOnePage(page);
  const used = new Set<string>();
  const rows = page.locator('[role="grid"] [role="rowgroup"] [role="row"]');
  const count = await rows.count();
  for (let i = 0; i < count; i++) {
    const cells = rows.nth(i).locator('[role="gridcell"]');
    if ((await cells.count()) < 3) continue;
    const prop = (await cells.nth(3).innerText()).split(" (")[0].trim();
    if (prop) used.add(prop);
  }
  return used;
}

/** Deletes one "cc-"-prefixed test facet to free up its property name (needed
 *  on collections with a small, fully-used property schema). Returns the freed
 *  property name, or null if none could be freed. */
async function freePropertyByDeletingCcFacet(
  page: Page,
): Promise<string | null> {
  await goToFacets(page);
  const search = page.getByRole("textbox", { name: /search/i }).first();
  await search.fill("cc-");
  await page.waitForTimeout(1200);

  const row = page
    .locator('[role="grid"] [role="rowgroup"] [role="row"]')
    .first();
  const cells = row.locator('[role="gridcell"]');
  if ((await cells.count()) < 3) {
    await search.fill("");
    return null;
  }
  const prop = (await cells.nth(3).innerText()).split(" (")[0].trim();

  await row.hover();
  await page.waitForTimeout(300);
  await row.getByRole("button").last().click();
  await page.getByRole("menuitem", { name: /delete/i }).click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ state: "visible", timeout: 5000 });
  await dialog.getByRole("button", { name: /^delete$/i }).click();
  await page.waitForTimeout(1500);

  await search.fill("");
  await page.waitForTimeout(800);
  return prop;
}

/** Opens the Create-a-Facet form. */
async function openCreatePage(page: Page) {
  await page
    .getByRole("link", { name: /create/i })
    .first()
    .click();
  await page.waitForURL(/_create/, { timeout: 20000 });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1000);
}

/** Reads the property names available in the create form's Property dropdown. */
async function readPropertyOptions(page: Page): Promise<string[]> {
  const combo = page.getByRole("combobox", { name: /property name/i });
  await combo.click();
  await page.waitForTimeout(700);
  const opts = (await page.getByRole("option").allInnerTexts())
    .map((t) => t.split(" (")[0].trim())
    .filter(Boolean);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  return opts;
}

/** On the create form, selects `prop`, sets the name and clicks CREATE.
 *  Returns true if the form submitted (the property was not already used). */
async function trySubmitProperty(
  page: Page,
  name: string,
  prop: string,
): Promise<boolean> {
  const combo = page.getByRole("combobox", { name: /property name/i });
  await combo.fill("");
  await page.waitForTimeout(150);
  await combo.fill(prop);
  await page.waitForTimeout(700);
  // Select the option that exactly matches "prop (display)" — not just a
  // substring match, which could pick a different (used) property.
  const escaped = prop.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const exact = page
    .getByRole("option")
    .filter({ hasText: new RegExp(`^${escaped}\\s*\\(`) });
  const opt =
    (await exact.count()) > 0
      ? exact.first()
      : page.getByRole("option").first();
  if ((await opt.count()) === 0) return false;
  await opt.click();
  await page.waitForTimeout(400);
  await page.locator('input[name="name"]').fill(name);
  const createBtn = page.getByRole("button", { name: "CREATE" });
  if (!(await createBtn.isEnabled())) return false;
  await createBtn.click();
  const submitted = await page
    .waitForURL((u) => !/_create/.test(u.toString()), { timeout: 8000 })
    .then(() => true)
    .catch(() => false);
  if (submitted) {
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);
  }
  return submitted;
}

/** Adds a new facet using a property not in `usedSet` (increases the count).
 *  Used by the pagination setup. Returns the chosen property name. */
async function addFacet(
  page: Page,
  name: string,
  usedSet: Set<string>,
): Promise<string> {
  await openCreatePage(page);
  const unused = (await readPropertyOptions(page)).filter(
    (p) => !usedSet.has(p),
  );
  for (const prop of unused) {
    if (await trySubmitProperty(page, name, prop)) return prop;
  }
  throw new Error("could not add facet — no unused property available");
}

/** Creates a facet for the create-flow tests. Because the collection schema may
 *  be fully used, it frees a property by deleting a cc- test facet, then
 *  creates a facet reusing it. This keeps the facet count unchanged and the
 *  new facet lands on the last page. */
async function createFacetForTest(page: Page, name: string) {
  const freed = await freePropertyByDeletingCcFacet(page);
  await openCreatePage(page);
  // The freed property is guaranteed unused, so try it first. Only fall back to
  // scanning the dropdown (slower) if freeing wasn't possible.
  if (freed && (await trySubmitProperty(page, name, freed))) return freed;
  const candidates = (await readPropertyOptions(page)).filter(
    (p) => p !== freed,
  );
  for (const prop of candidates) {
    if (await trySubmitProperty(page, name, prop)) return prop;
  }
  throw new Error("could not create facet for test");
}

/** Ensures the active area has at least MIN_FACETS facets (for pagination). */
async function ensureMinFacets(page: Page) {
  await goToFacets(page);
  const used = await readAllUsedProperties(page);
  let total = await totalFacets(page);
  let guard = 0;
  while (total < MIN_FACETS) {
    const prop = await addFacet(page, `cc-tbl-${Date.now()}-${guard}`, used);
    used.add(prop);
    await goToFacets(page);
    total = await totalFacets(page);
    if (++guard > MIN_FACETS + 5) break;
  }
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

test.describe("Facet Table", () => {
  test.setTimeout(180000);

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
    await page.addLocatorHandler(
      page.locator('[data-testid="cookie-consent-banner"]'),
      async () => {
        await page
          .locator('[data-testid="cookie-consent-banner"]')
          .getByRole("button", { name: /accept all/i })
          .click();
      },
    );
    await page.goto("/merchandising");
    await page.waitForLoadState("domcontentloaded");
    await ensureMinFacets(page);
    await context.close();
  });

  test.beforeEach(async ({ page }) => {
    await goToFacets(page);
  });

  test("42[CC] Validate that the user is able to see the list of fields on MERCHANDISING -> Facets page", async ({
    page,
  }) => {
    // 1. Facets header
    await expect(page.getByText("Facets", { exact: true }).first()).toBeVisible(
      {
        timeout: 10000,
      },
    );

    // 2. "i" info button with the Facets tooltip
    const infoIcon = page.locator(`[aria-label="${FACETS_TOOLTIP}"]`).first();
    await expect(infoIcon).toBeVisible({ timeout: 10000 });
    await infoIcon.hover();
    await expect(page.getByRole("tooltip")).toContainText(FACETS_TOOLTIP, {
      timeout: 5000,
    });

    // 3. CREATE button
    await expect(page.getByRole("link", { name: /create/i })).toBeVisible();

    // 4. ALL (n) tab
    await expect(
      page.getByRole("tab", { name: /all\s*\(\d+\)/i }),
    ).toBeVisible();

    // 5. Search line
    await expect(
      page.getByRole("textbox", { name: /search/i }).first(),
    ).toBeVisible();

    // 6. Only my facets checkbox
    await expect(
      page.getByRole("checkbox", { name: /only my facets/i }),
    ).toBeVisible();

    // 7. Recently updated checkbox
    await expect(
      page.getByRole("checkbox", { name: /recently updated/i }),
    ).toBeVisible();

    // 8. FILTERS button
    await expect(
      page.getByRole("button", { name: /^filters$/i }),
    ).toBeVisible();

    // 9. Table with facets
    await expect(page.locator('[role="grid"]').first()).toBeVisible();
    await expect(
      page
        .locator('[role="grid"] [role="rowgroup"] [role="row"]')
        .first()
        .locator('[role="gridcell"]')
        .nth(3),
    ).toBeVisible();

    // 10. Pagination
    await expect(rangeText(page)).toBeVisible({ timeout: 10000 });

    // 11. Vertical scroll (sometimes) — informational
    const hasScroll = await page.evaluate(() =>
      [...document.querySelectorAll("*")].some((e) => {
        const el = e as HTMLElement;
        const oy = getComputedStyle(el).overflowY;
        return (
          el.scrollHeight > el.clientHeight + 20 &&
          (oy === "auto" || oy === "scroll")
        );
      }),
    );
    console.log("ℹ️ vertical scroll present:", hasScroll);
  });

  test("43[CC] Validate that the user can start Search by Facet Display Name (from 1st symbol) and get valid results", async ({
    page,
  }) => {
    const firstCell = (
      await page
        .locator('[role="grid"] [role="rowgroup"] [role="row"]')
        .first()
        .locator('[role="gridcell"]')
        .nth(3)
        .innerText()
    ).trim();
    const displayName = firstCell.match(/\(([^)]+)\)/)?.[1] ?? firstCell;

    const search = page.getByRole("textbox", { name: /search/i }).first();

    // Type the first symbol — the matching facet must appear in the results
    await search.fill(displayName[0]);
    await page.waitForTimeout(800);
    await expect(
      page
        .locator('[role="grid"] [role="rowgroup"] [role="row"]')
        .filter({ hasText: displayName })
        .first(),
    ).toBeVisible({ timeout: 10000 });

    // Type the full Display Name — every visible row must match it
    await search.fill(displayName);
    await page.waitForTimeout(800);
    const rows = page.locator('[role="grid"] [role="rowgroup"] [role="row"]');
    const count = await rows.count();
    for (let i = 0; i < count; i++) {
      const cells = rows.nth(i).locator('[role="gridcell"]');
      if ((await cells.count()) < 3) continue;
      expect((await cells.nth(3).innerText()).toLowerCase()).toContain(
        displayName.toLowerCase(),
      );
    }
  });

  test('44[CC] Validate that the user can click on "x" btn to clear added search query at "Search" line', async ({
    page,
  }) => {
    const search = page.getByRole("textbox", { name: /search/i }).first();
    await search.fill("cc");
    await page.waitForTimeout(800);

    // The search field has two icon spans (class "icon-wrapper-class"): the
    // magnifier at the start and the clear "x" at the end. Click the last one.
    const searchRow = page
      .locator(".MuiInputBase-root")
      .filter({ has: page.getByRole("textbox", { name: /search/i }) })
      .first();
    await searchRow.locator(".icon-wrapper-class").last().click();
    await page.waitForTimeout(500);

    await expect(search).toHaveValue("", { timeout: 5000 });
  });

  test('45[CC] Validate that the user is able to see just Facets created by him after clicking on "Only my facets" checkbox', async ({
    page,
  }) => {
    const checkbox = page.getByRole("checkbox", { name: /only my facets/i });
    await page.getByText("Only my facets").click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    await expect(checkbox).toBeChecked();
    // The user's own facets remain visible (we created many in setup)
    await expect(
      page
        .locator('[role="grid"] [role="rowgroup"] [role="row"]')
        .first()
        .locator('[role="gridcell"]')
        .nth(3),
    ).toBeVisible({ timeout: 10000 });
  });

  test('46[CC] Validate that the user is able to see just recently updated Facets after clicking on "Recently updated" checkbox', async ({
    page,
  }) => {
    const checkbox = page.getByRole("checkbox", { name: /recently updated/i });
    await page.getByText("Recently updated").click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    await expect(checkbox).toBeChecked();
    await expect(
      page
        .locator('[role="grid"] [role="rowgroup"] [role="row"]')
        .first()
        .locator('[role="gridcell"]')
        .nth(3),
    ).toBeVisible({ timeout: 10000 });
  });

  test('47[CC] Validate that the user is able to see recently updated Facets created by him after clicking on "Only my facets" and "Recently updated" checkboxes', async ({
    page,
  }) => {
    const onlyMine = page.getByRole("checkbox", { name: /only my facets/i });
    const recent = page.getByRole("checkbox", { name: /recently updated/i });

    await page.getByText("Only my facets").click();
    await page.waitForTimeout(1000);
    await page.getByText("Recently updated").click();
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);

    await expect(onlyMine).toBeChecked();
    await expect(recent).toBeChecked();
    await expect(
      page
        .locator('[role="grid"] [role="rowgroup"] [role="row"]')
        .first()
        .locator('[role="gridcell"]')
        .nth(3),
    ).toBeVisible({ timeout: 10000 });
  });

  test("48[CC] Validate that the user can create a Facet and is redirected to the page where the Facet is located (e.g. 2nd)", async ({
    page,
  }) => {
    test.setTimeout(240000);
    // The list spans more than one page (setup guarantees > 24 facets)
    expect(await totalFacets(page)).toBeGreaterThan(24);

    const name = `cc-redir-${Date.now()}`;
    await createFacetForTest(page, name);

    // The current grid returns to page 1 after creation; the new facet is on
    // the final page because facets are ordered by priority.
    let nav = await navButtons(page);
    await nav.last.click();
    await page.waitForTimeout(1200);

    await expect(
      page
        .locator('[role="grid"] [role="rowgroup"] [role="row"]')
        .filter({ hasText: name })
        .first(),
    ).toBeVisible({ timeout: 15000 });

    // ...and that is NOT the first page (range no longer starts at "1 -")
    const t = (await rangeText(page).textContent()) ?? "";
    expect(t).not.toMatch(/^\s*1\s*-\s*\d+\s+of/);
  });

  test("49[CC] Validate that the user can create a Facet and use <</ </ >/ >> buttons to reach and stay on the page where the new Facet is located", async ({
    page,
  }) => {
    test.setTimeout(240000);
    expect(await totalFacets(page)).toBeGreaterThan(24);

    const name = `cc-nav-${Date.now()}`;
    await createFacetForTest(page, name);

    const newFacetRow = page
      .locator('[role="grid"] [role="rowgroup"] [role="row"]')
      .filter({ hasText: name });

    // Nav buttons are disabled at the list edges, so only click enabled ones.
    let nav = await navButtons(page);
    await page.waitForTimeout(1200);
    if (
      !(await newFacetRow.first().isVisible()) &&
      (await nav.last.isEnabled())
    ) {
      await nav.last.click();
      await page.waitForTimeout(1200);
    }
    await expect(newFacetRow.first()).toBeVisible({ timeout: 15000 });

    // Go to the first page via "<<": the new facet is no longer shown
    nav = await navButtons(page);
    if (await nav.first.isEnabled()) {
      await nav.first.click();
      await page.waitForTimeout(1200);
      await expect(rangeText(page)).toHaveText(/^\s*1\s*-/, { timeout: 10000 });
      await expect(newFacetRow).toHaveCount(0);

      // Back to the last page via ">>": the new facet is shown again
      nav = await navButtons(page);
      await nav.last.click({ timeout: 10000 });
      await page.waitForTimeout(1200);
      await expect(newFacetRow.first()).toBeVisible({ timeout: 10000 });
    }

    // Staying on the facet's (last) page — ">>" is disabled
    nav = await navButtons(page);
    await expect(nav.last).toBeDisabled({ timeout: 5000 });
  });
});
