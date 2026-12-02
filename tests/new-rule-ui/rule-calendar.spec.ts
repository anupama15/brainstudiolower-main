import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

// Query-param flag provider has top priority and persists in sessionStorage.
const CALENDAR_FLAG_QUERY = "?enableCampaignCalendar=1";

async function goToRulesWithCalendarFlag(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(
    `/merchandising/rules/${collection}/${area}${CALENDAR_FLAG_QUERY}`,
  );
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.reload();
  await page.waitForLoadState("networkidle").catch(() => {});

  if ((await page.content()).includes(area)) {
    return;
  }

  const areaDropdown = page
    .locator(
      '[data-testid="area-select"], [aria-label*="area" i], [aria-label*="Area" i]',
    )
    .first();
  await areaDropdown.click();
  await page.locator('input[placeholder="Search"]').last().fill(area);
  await page.getByRole("option", { name: new RegExp(area, "i") }).click();
  await page
    .locator('button:has-text("APPLY"):not([disabled])')
    .first()
    .click();
  await page.waitForLoadState("networkidle").catch(() => {});
}

test.describe("New Rule UI - Rule Calendar", () => {
  test.beforeEach(async ({ page }) => {
    await goToRulesWithCalendarFlag(page);
  });

  test("01 [CALENDAR] Validate that user can see left side bar with MONTHLY SNAP SHOT with 4 count squares: Total rules, Days covered, A/B tests, Conflicts", async ({
    page,
  }) => {
    const workspaceToggle = page.getByRole("group", {
      name: /rules workspace view/i,
    });
    await expect(workspaceToggle).toBeVisible();

    const calendarButton = workspaceToggle.getByRole("button", {
      name: /^calendar$/i,
    });
    await calendarButton.click();
    await expect(calendarButton).toHaveAttribute("aria-pressed", "true");

    await expect(page.getByText(/^monthly snapshot$/i)).toBeVisible();

    const tiles = [
      { testId: "snapshot-total-rules", label: /^total rules$/i },
      { testId: "snapshot-days-covered", label: /^days covered$/i },
      { testId: "snapshot-ab-tests", label: /^a\/b tests$/i },
      { testId: "snapshot-conflicts", label: /^conflicts$/i },
    ];

    for (const { testId, label } of tiles) {
      const value = page.getByTestId(testId);
      await expect(value).toBeVisible();
      await expect(value).toHaveText(/^\d+$/);
      await expect(value.locator("xpath=..").getByText(label)).toBeVisible();
    }
  });

  test("02 [CALENDAR] Validate that user can see proper counted values in MONTHLY SNAP SHOT for each square: Total rules, Days covered, A/B tests, Conflicts", async ({
    page,
  }) => {
    test.setTimeout(90000);

    const rulesResponsePromise = page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        /\/rule$/.test(new URL(res.url()).pathname) &&
        res.ok(),
    );
    const conflictResponses: Promise<unknown>[] = [];
    page.on("response", (res) => {
      if (
        res.request().method() === "POST" &&
        /\/rule\/bulk-conflicts$/.test(new URL(res.url()).pathname) &&
        res.ok()
      ) {
        conflictResponses.push(res.json());
      }
    });

    await page.reload();
    const rules = (await (await rulesResponsePromise).json()) as RawRule[];
    await page.waitForLoadState("networkidle").catch(() => {});

    const conflictedRuleIds: number[] = [];
    for (const body of (await Promise.all(
      conflictResponses,
    )) as BulkConflictsBody[]) {
      for (const { targetRuleId, conflictingRules } of body?.conflicts ?? []) {
        if ((conflictingRules ?? []).flat().length > 0) {
          conflictedRuleIds.push(targetRuleId);
        }
      }
    }

    const calendarButton = page
      .getByRole("group", { name: /rules workspace view/i })
      .getByRole("button", { name: /^calendar$/i });
    await calendarButton.click();
    await expect(calendarButton).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(/^monthly snapshot$/i)).toBeVisible();

    // Computed in the browser so month/day boundaries use the app's timezone.
    const expected = await page.evaluate(
      ({ rules, conflictedRuleIds }) => {
        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const monthEnd = new Date(
          now.getFullYear(),
          now.getMonth() + 1,
          0,
          23,
          59,
          59,
          999,
        );

        const events = rules
          .filter(
            (r) =>
              r.status !== "DRAFT" &&
              r.status !== "ARCHIVED" &&
              r.activeHoursEnabled,
          )
          .map((r) => ({
            id: r.id,
            type: r.type,
            start: r.activeFrom ?? -Infinity,
            end: r.activeTo ?? Infinity,
          }));

        const overlaps = (
          e: { start: number; end: number },
          from: number,
          to: number,
        ) => e.start <= to && e.end >= from;

        const inMonth = events.filter((e) =>
          overlaps(e, monthStart.getTime(), monthEnd.getTime()),
        );

        let daysCovered = 0;
        for (let d = 1; d <= monthEnd.getDate(); d++) {
          const dayStart = new Date(
            now.getFullYear(),
            now.getMonth(),
            d,
          ).getTime();
          const dayEnd = new Date(
            now.getFullYear(),
            now.getMonth(),
            d,
            23,
            59,
            59,
            999,
          ).getTime();
          if (inMonth.some((e) => overlaps(e, dayStart, dayEnd))) {
            daysCovered++;
          }
        }

        const conflicted = new Set(conflictedRuleIds);
        return {
          totalRules: inMonth.length,
          daysCovered,
          abTests: inMonth.filter((e) => e.type === "EXPERIMENT").length,
          conflicts: inMonth.filter((e) => conflicted.has(e.id)).length,
        };
      },
      { rules, conflictedRuleIds },
    );

    await expect(page.getByTestId("snapshot-total-rules")).toHaveText(
      String(expected.totalRules),
    );
    await expect(page.getByTestId("snapshot-days-covered")).toHaveText(
      String(expected.daysCovered),
    );
    await expect(page.getByTestId("snapshot-ab-tests")).toHaveText(
      String(expected.abTests),
    );
    await expect(page.getByTestId("snapshot-conflicts")).toHaveText(
      String(expected.conflicts),
    );
  });

  test("03 [CALENDAR] Validate that user can see left side bar with LEGEND with 4 points: Published, Scheduled, A/B test running, Expired", async ({
    page,
  }) => {
    const calendarButton = page
      .getByRole("group", { name: /rules workspace view/i })
      .getByRole("button", { name: /^calendar$/i });
    await calendarButton.click();
    await expect(calendarButton).toHaveAttribute("aria-pressed", "true");

    const legendTitle = page.getByText(/^legend$/i);
    await expect(legendTitle).toBeVisible();

    // Legend items are siblings of the title; scoping avoids matching status labels elsewhere.
    const legend = legendTitle.locator("xpath=..");
    const expectedLabels = [
      "Published",
      "Scheduled",
      "A/B test running",
      "Expired",
    ];

    for (const label of expectedLabels) {
      await expect(legend.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(legend.locator(":scope > *")).toHaveCount(
      expectedLabels.length + 1,
    );
  });

  test("04 [CALENDAR] Validate that user can see left side bar with FOLDERS with: + button to create a folder, All rules, Folder names (if they were added before), Ungrouped", async ({
    page,
  }) => {
    const foldersResponsePromise = page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        /\/rule\/folders$/.test(new URL(res.url()).pathname) &&
        res.ok(),
    );
    await page.reload();
    const folders = (await (await foldersResponsePromise).json()) as {
      name: string;
    }[];
    await page.waitForLoadState("networkidle").catch(() => {});

    const calendarButton = page
      .getByRole("group", { name: /rules workspace view/i })
      .getByRole("button", { name: /^calendar$/i });
    await calendarButton.click();
    await expect(calendarButton).toHaveAttribute("aria-pressed", "true");

    const foldersSidebar = page
      .getByRole("complementary")
      .filter({ has: page.getByText(/^folders$/i) });
    await expect(foldersSidebar).toBeVisible();

    await expect(
      foldersSidebar.getByRole("button", { name: /^create folder$/i }),
    ).toBeVisible();

    // Item order is: All rules, folders in API order, Ungrouped.
    const items = foldersSidebar.locator("button:not([aria-label])");
    const expectedItems = [
      /^all rules\s*\d+$/i,
      ...folders.map((f) => new RegExp(`^${escapeRegExp(f.name)}\\s*\\d+$`)),
      /^ungrouped\s*\d+$/i,
    ];
    await expect(items).toHaveText(expectedItems);
  });

  test("05 [CALENDAR] Validate that user can click on every Folder to see if any Rule will be visible in selected period", async ({
    page,
  }) => {
    test.setTimeout(120000);

    const rulesResponsePromise = page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        /\/rule$/.test(new URL(res.url()).pathname) &&
        res.ok(),
    );
    const foldersResponsePromise = page.waitForResponse(
      (res) =>
        res.request().method() === "GET" &&
        /\/rule\/folders$/.test(new URL(res.url()).pathname) &&
        res.ok(),
    );
    await page.reload();
    const rules = (await (await rulesResponsePromise).json()) as RawRule[];
    const folders = (await (await foldersResponsePromise).json()) as {
      name: string;
      ruleIds: number[];
    }[];
    await page.waitForLoadState("networkidle").catch(() => {});

    const calendarButton = page
      .getByRole("group", { name: /rules workspace view/i })
      .getByRole("button", { name: /^calendar$/i });
    await calendarButton.click();
    await expect(calendarButton).toHaveAttribute("aria-pressed", "true");

    const foldersSidebar = page
      .getByRole("complementary")
      .filter({ has: page.getByText(/^folders$/i) });
    const items = foldersSidebar.locator("button:not([aria-label])");
    await expect(items).toHaveCount(folders.length + 2);

    const groupedIds = new Set(folders.flatMap((f) => f.ruleIds));
    const selections = [
      { label: "All rules", rules },
      ...folders.map((f) => ({
        label: f.name,
        rules: rules.filter((r) => f.ruleIds.includes(Number(r.id))),
      })),
      {
        label: "Ungrouped",
        rules: rules.filter((r) => !groupedIds.has(Number(r.id))),
      },
    ];

    const emptyStateMessage = page.getByText(
      /^(no campaigns scheduled for this period\.|no rules match your filters\.|no data available)$/i,
    );

    for (const [index, selection] of selections.entries()) {
      await test.step(`Folder: ${selection.label}`, async () => {
        await items.nth(index).click();

        // Grid range is padded to full Mon-Sun weeks; snapshot uses the calendar month only.
        const expected = await page.evaluate((folderRules) => {
          const now = new Date();
          const y = now.getFullYear();
          const m = now.getMonth();
          const monthStart = new Date(y, m, 1);
          const monthEnd = new Date(y, m + 1, 0, 23, 59, 59, 999);
          const gridStart = new Date(monthStart);
          gridStart.setDate(
            gridStart.getDate() - ((gridStart.getDay() + 6) % 7),
          );
          const gridEnd = new Date(monthEnd);
          gridEnd.setDate(gridEnd.getDate() + ((7 - gridEnd.getDay()) % 7));

          const events = folderRules
            .filter(
              (r) =>
                r.status !== "DRAFT" &&
                r.status !== "ARCHIVED" &&
                r.activeHoursEnabled,
            )
            .map((r) => ({
              name: r.name,
              start: r.activeFrom ?? -Infinity,
              end: r.activeTo ?? Infinity,
            }));
          const inRange = (from: Date, to: Date) =>
            events.filter(
              (e) => e.start <= to.getTime() && e.end >= from.getTime(),
            );

          return {
            monthCount: inRange(monthStart, monthEnd).length,
            gridNames: inRange(gridStart, gridEnd).map((e) => e.name),
          };
        }, selection.rules);

        await expect(page.getByTestId("snapshot-total-rules")).toHaveText(
          String(expected.monthCount),
        );

        if (expected.gridNames.length > 0) {
          await expect(emptyStateMessage).toBeHidden();
          const namePattern = new RegExp(
            `^(?:${expected.gridNames.map(escapeRegExp).join("|")})$`,
          );
          const visibleChips = page
            .locator("button[aria-pressed]")
            .filter({ hasText: namePattern })
            .and(page.locator(":visible"));
          await expect(visibleChips.first()).toBeVisible();
        } else {
          await expect(emptyStateMessage).toBeVisible();
        }
      });
    }

    // Folder selection is persisted, so restore the default for other tests.
    await items.first().click();
  });
});

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

interface RawRule {
  id: number;
  name: string;
  type: string;
  status?: string;
  activeHoursEnabled?: boolean;
  activeFrom?: number;
  activeTo?: number;
}

interface BulkConflictsBody {
  conflicts?: { targetRuleId: number; conflictingRules?: unknown[][] }[];
}
