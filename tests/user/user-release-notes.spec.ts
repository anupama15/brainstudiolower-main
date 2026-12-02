import { test, expect } from "../fixtures/auth";

// Known translations of "Release Notes" label across supported languages
const RELEASE_NOTES_LABEL_TRANSLATIONS = [
  "Release Notes", // English
  "Notes de version", // French
  "Versionshinweise", // German
  "Notas de la versión", // Spanish
  "Notas de versão", // Portuguese
  "Note di rilascio", // Italian
  "Release-opmerkingen", // Dutch
  "リリースノート", // Japanese
  "发行说明", // Chinese
];

/** Opens the user menu from /merchandising and returns the Release Notes item locator. */
async function openMenuGetReleaseNotesItem(page: any) {
  await page.goto("/merchandising");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);

  const userIcon = page.locator("header").getByRole("button").last();
  await expect(userIcon).toBeVisible({ timeout: 40000 });
  await userIcon.click();
  await page.waitForTimeout(500);

  for (const label of RELEASE_NOTES_LABEL_TRANSLATIONS) {
    const candidate = page.getByText(label, { exact: true }).first();
    if (await candidate.isVisible({ timeout: 500 }).catch(() => false)) {
      return candidate;
    }
  }
  throw new Error("Release Notes menu item not found in any supported language");
}

test.describe("Release Notes", () => {
  test.setTimeout(90000);

  test("21[CC] Validate that the user is able to click on Release Notes button", async ({
    page,
  }) => {
    const releaseNotesBtn = await openMenuGetReleaseNotesItem(page);
    await expect(releaseNotesBtn).toBeVisible({ timeout: 10000 });
    await releaseNotesBtn.click();
    await page.waitForLoadState("networkidle");
  });

  test("22[CC] Validate that the Release Notes button is fully clickable", async ({
    page,
  }) => {
    const releaseNotesBtn = await openMenuGetReleaseNotesItem(page);
    await expect(releaseNotesBtn).toBeVisible({ timeout: 10000 });
    await expect(releaseNotesBtn).toBeEnabled();

    const box = await releaseNotesBtn.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);
  });

  test("23[CC] Validate that the user is redirected to Release Notes page /release-notes", async ({
    page,
  }) => {
    const releaseNotesBtn = await openMenuGetReleaseNotesItem(page);
    await releaseNotesBtn.click();
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL(/releaseNotes/i, { timeout: 10000 });
  });

  test("24[CC] Validate that Release Notes page includes all required fields", async ({
    page,
  }) => {
    // Tests 21-23 cover reaching the page via the user menu; here we load the
    // page directly so the field validation (incl. lazily-fetched roll-ups) is
    // deterministic.
    await page.goto("/releaseNotes");
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1000);

    // 1. Release Notes header
    await expect(
      page.getByRole("heading", { name: /release notes/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 2. Subtitle text (brand name shown in-app is "Brain Studio")
    await expect(
      page
        .getByText(
          /what's new\?.*see the latest .* feature releases, product improvements and bug fixes/i,
        )
        .first(),
    ).toBeVisible({ timeout: 10000 });

    // 3. Search input with "Search" text inside
    await expect(
      page.getByRole("textbox", { name: /search/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 4. SEARCH button
    await expect(
      page.getByRole("button", { name: /^search$/i }).first(),
    ).toBeVisible({ timeout: 10000 });

    // 5. "Showing [n] results." text
    await expect(
      page.getByText(/showing\s+\d+\s+results/i).first(),
    ).toBeVisible({ timeout: 10000 });

    // 6. Roll-up section(s) (if added) with "Date: [date] | Name: [name]"
    // Each roll-up is rendered as a button whose accessible name contains both Date and Name.
    const rollUp = page
      .getByRole("button", { name: /date:.*name:/i })
      .first();
    if (await rollUp.isVisible({ timeout: 10000 }).catch(() => false)) {
      await expect(rollUp).toBeVisible();
      await expect(rollUp).toHaveAccessibleName(/date:.*name:/i);
      console.log("✅ Roll-up section present with Date/Name");
    } else {
      console.log("ℹ️ No roll-up sections present — skipping Date/Name checks");
    }
  });
});
