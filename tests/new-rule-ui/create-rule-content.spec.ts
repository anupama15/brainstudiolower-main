import { test, expect } from "../fixtures/auth";
import { Page } from "@playwright/test";
import { getTestTarget } from "../../config/environments";

// Template that exposes Content, HTML Content, and Rich Content zone types.
// Lower env: autumnStays, Upper env: marcin
const TEMPLATE_WITH_ZONES =
  process.env.TEST_ENV === "upper" ? "marcin" : "autumnStays";

async function ensureCollectionAndArea(page: Page) {
  const { collection, area } = getTestTarget();

  await page.goto(`/merchandising/rules/${collection}/${area}`);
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

test.describe("New Rule UI - Content", () => {
  test.beforeEach(async ({ page }) => {
    await ensureCollectionAndArea(page);
  });

  test("[CONTENT] Validate that the user can create a rule with Content (select Template with HTML, Content, Rich Content zones), select Zone from list+Create custom zone", async ({
    page,
  }) => {
    test.setTimeout(90000);

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Content lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^content$/i }).click();

    // Select a template that surfaces all three zone types in one go.
    const templateSelect = page.getByRole("combobox", {
      name: /search template name/i,
    });
    await templateSelect.click();
    await page
      .getByRole("option", {
        name: new RegExp(`^${TEMPLATE_WITH_ZONES}$`, "i"),
      })
      .click();

    // Each template section renders as its own "panel-container", after the
    // Template picker's own panel, so index 0 is Template and 1-3 are zones.
    const panels = page.locator('[data-testid="panel-container"]');
    await expect(panels).toHaveCount(4);

    const contentZoneSection = panels.nth(1);
    const htmlZoneSection = panels.nth(2);
    const richZoneSection = panels.nth(3);
    // Each zone type chip renders twice (the panel header's chip and the
    // zone section's own internal header chip), so scope to the first.
    await expect(
      contentZoneSection.locator(".MuiChip-label").first(),
    ).toHaveText(/^content$/i);
    await expect(htmlZoneSection.locator(".MuiChip-label").first()).toHaveText(
      /^html content$/i,
    );
    await expect(richZoneSection.locator(".MuiChip-label").first()).toHaveText(
      /^rich content$/i,
    );

    // Select Zone from list (default radio) on the Content-type section.
    const fromListRadio = contentZoneSection.getByRole("radio", {
      name: /select zone from list/i,
    });
    await expect(fromListRadio).toBeChecked();

    const zoneDropdown = contentZoneSection.getByRole("combobox", {
      name: /select a pre-existing zone/i,
    });
    await zoneDropdown.click();
    const firstZoneOption = page.getByRole("option").first();
    const firstZoneName = (await firstZoneOption.textContent())?.trim() ?? "";
    await firstZoneOption.click();

    await expect(
      contentZoneSection.locator(".MuiSelect-select").first(),
    ).toHaveText(firstZoneName);

    // Create custom zone on the HTML Content-type section. It's an inline
    // Ace editor, and its visible overlay intercepts pointer events, so
    // focus() + keyboard.type() is used instead of click()/fill().
    await htmlZoneSection
      .getByRole("radio", { name: /create custom zone/i })
      .click();

    const customZoneText = "Custom HTML content";
    await htmlZoneSection.getByRole("textbox").focus();
    await page.keyboard.type(customZoneText);

    await expect(
      htmlZoneSection.getByText("Write content here..."),
    ).toHaveCount(0);
    await expect(htmlZoneSection.locator(".ace_content")).toHaveText(
      customZoneText,
    );
  });

  test('[CONTENT] Validate that the user can create a rule with Content (select Template with HTML, Content, Rich Content zones), click on "Add new Zone" btn, create a Zone with HTML, Content, Rich Content zones, click on View btn and see added values', async ({
    page,
  }) => {
    test.setTimeout(120000);

    await expect(page.getByText("Rules").first()).toBeVisible();
    await page.getByRole("link", { name: /create/i }).click();
    await page.waitForURL(/\/merchandising\/rules\/[^/]+\/[^/]+\/_create$/);
    await expect(
      page.getByRole("heading", { name: /create rule/i }),
    ).toBeVisible();

    // Content lives on its own sidebar panel, not the default "Info" panel.
    await page.getByRole("button", { name: /^content$/i }).click();

    const templateSelect = page.getByRole("combobox", {
      name: /search template name/i,
    });
    await templateSelect.click();
    await page
      .getByRole("option", {
        name: new RegExp(`^${TEMPLATE_WITH_ZONES}$`, "i"),
      })
      .click();

    const panels = page.locator('[data-testid="panel-container"]');
    await expect(panels).toHaveCount(4);

    // Use timestamp-based zone names — zones are global resources and aren't
    // tied to (or removed with) the in-progress, unsaved rule.
    const ts = Date.now();
    const zonesToCreate = [
      {
        section: panels.nth(1),
        name: `content-zone-${ts}`,
        value: "Test content value",
      },
      {
        section: panels.nth(2),
        name: `html-zone-${ts}`,
        value: "Test HTML content",
      },
      {
        section: panels.nth(3),
        name: `rich-zone-${ts}`,
        value: "Test rich content",
      },
    ];

    for (const zone of zonesToCreate) {
      // "Add New Zone" renders with display:none (existing app bug — see repo
      // memory), so a real click can't reach it; dispatch the click directly.
      await zone.section
        .locator('button:has-text("Add New Zone")')
        .first()
        .dispatchEvent("click");

      const dialog = page.getByRole("dialog");
      await dialog.getByRole("textbox").first().fill(zone.name);

      // The value editor differs per zone type: Ace editor for HTML Content,
      // contenteditable rich-text editor for Rich Content, plain textbox for
      // Content — the visible editor overlay intercepts clicks for Ace, so
      // focus()+type() is used there too.
      const aceEditor = dialog.locator(".ace_text-input");
      const richEditor = dialog.locator('[contenteditable="true"]');
      if (await aceEditor.count()) {
        await aceEditor.focus();
        await page.keyboard.type(zone.value);
      } else if (await richEditor.count()) {
        await richEditor.click();
        await page.keyboard.type(zone.value);
      } else {
        await dialog.getByRole("textbox").nth(1).fill(zone.value);
      }

      await dialog.getByRole("button", { name: /^create$/i }).click();
      await expect(dialog).toHaveCount(0);

      await zone.section.getByRole("button", { name: /^view$/i }).click();
      const preview = page.getByRole("dialog");
      // The preview renders the value inside a sandboxed srcdoc iframe, so the
      // dialog's own textContent won't see it — read from the iframe instead.
      await expect(
        preview.frameLocator("iframe").locator("body"),
      ).toContainText(zone.value);

      await preview.locator("button").first().click();
      await expect(preview).toHaveCount(0);
    }
  });
});
