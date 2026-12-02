import { test, expect } from "../fixtures/auth";
import { getTestTarget } from "../../config/environments";

const APP_PAGES = [
  // Home
  { name: "Home", url: "/" },

  // Merchandising
  { name: "Merchandising", url: "/merchandising" },

  // Build Campaigns
  { name: "Merchandising → Rules", url: "/merchandising/rules" },
  { name: "Merchandising → Facets", url: "/merchandising/facets" },
  {
    name: "Merchandising → Product Recommendations",
    url: "/merchandising/recommendations",
  },
  {
    name: "Merchandising → Model Management",
    url: "/merchandising/model-management",
  },
  { name: "Merchandising → Filter Sets", url: "/merchandising/filter-sets" },

  // Manage Product Catalog
  {
    name: "Merchandising → Attribute Management",
    url: "/merchandising/attribute-management",
  },
  { name: "Merchandising → Categories", url: "/merchandising/categories" },

  // Tune the Engine
  {
    name: "Merchandising → Biasing Strategy",
    url: "/merchandising/biasing-strategy",
  },
  {
    name: "Merchandising → Linguistic Controls",
    url: "/merchandising/linguistic-controls",
  },
  { name: "Merchandising → Redirects", url: "/merchandising/redirects" },
  {
    name: "Merchandising → Evaluation Tool",
    url: "/merchandising/evaluation-tool",
  },

  // Create Content
  { name: "Merchandising → Zones", url: "/merchandising/zones" },
  { name: "Merchandising → Templates", url: "/merchandising/templates" },
  {
    name: "Merchandising → Preview Wrappers",
    url: "/merchandising/preview-wrappers",
  },

  // Configure Platform
  {
    name: "Merchandising → Tag Management",
    url: "/merchandising/tag-management",
  },
  {
    name: "Merchandising → Site Management",
    url: `/merchandising/sites/${getTestTarget().collection}`,
  },

  // Analytics
  {
    name: "Analytics → Search Performance",
    url: "/analytics/search-performance",
  },
  {
    name: "Analytics → Search Query Breakdown",
    url: "/analytics/search-query-breakdown",
  },
  {
    name: "Analytics → Facet Engagements",
    url: "/analytics/facet-engagements",
  },
  {
    name: "Analytics → Null Search Analytics",
    url: "/analytics/null-search-analytics",
  },
  { name: "Analytics → Rule Analytics", url: "/analytics/rule-analytics" },
  { name: "Analytics → Biasing Profile", url: "/analytics/biasing-profile" },
  {
    name: "Analytics → Search Data Quality",
    url: "/analytics/search-data-quality",
  },
  { name: "Analytics → Pipeline Health", url: "/analytics/pipeline-health" },

  // Admin
  { name: "Admin", url: "/admin" },

  // SEO Suite
  { name: "SEO Suite → Dashboard", url: "/seo-suite/dashboard" },
  { name: "SEO Suite → Keywords", url: "/seo-suite/keywords" },
  { name: "SEO Suite → Sitemap", url: "/seo-suite/sitemap" },
  { name: "SEO Suite → Settings", url: "/seo-suite/settings" },

  // Enrich
  { name: "Enrich", url: "/enrich" },
];

test.describe("User Icon", () => {
  test.setTimeout(180000); // 26 pages need more than the default 45s

  test("1[CC] Validate that the user is able to see USER icon on ALL pages", async ({
    page,
  }) => {
    for (const { name, url } of APP_PAGES) {
      console.log(`🔍 Checking USER icon on: ${name} (${url})`);

      await page.goto(url);
      await page.waitForLoadState("domcontentloaded");
      await page.waitForTimeout(500); // allow JS to render the header

      // Step 1: The USER icon is in the top right corner of the header
      const userIcon = page.locator("header").getByRole("button").last();
      await expect(userIcon).toBeVisible({ timeout: 10000 });
      console.log(`  ✅ USER icon visible on ${name}`);

      // Step 2: Click the icon and verify the popup with Language item appears
      await userIcon.click();
      const languageItem = page.getByText("Language").first();
      await expect(languageItem).toBeVisible({ timeout: 5000 });
      console.log(`  ✅ Language item visible in popup on ${name}`);

      // Step 3: Close the popup before navigating to the next page
      await page.keyboard.press("Escape");
      await page.waitForTimeout(300);
    }
  });

  test("2[CC] Validate that the user is able to click on USER icon", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    const userIcon = page.locator("header").getByRole("button").last();
    await expect(userIcon).toBeVisible({ timeout: 10000 });

    // Click the icon — if the popup appears, the click succeeded
    await userIcon.click();
    const popup = page.getByText("Language").first();
    await expect(popup).toBeVisible({ timeout: 5000 });
    console.log("✅ USER icon is clickable");

    await page.keyboard.press("Escape");
  });

  test("3[CC] Validate that the USER window appears after clicking on USER icon", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    const userIcon = page.locator("header").getByRole("button").last();
    await expect(userIcon).toBeVisible({ timeout: 10000 });
    await userIcon.click();

    // The popup/window should appear — scope to visible menu containing Language
    const popup = page
      .locator('[role="menu"]')
      .filter({ hasText: /language/i })
      .first();
    await expect(popup).toBeVisible({ timeout: 5000 });
    console.log("✅ USER window appears after clicking the icon");

    await page.keyboard.press("Escape");
  });

  test("4[CC] Validate that the USER window contains Language, Audit Log, Release Notes and Log Out", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    const userIcon = page.locator("header").getByRole("button").last();
    await expect(userIcon).toBeVisible({ timeout: 10000 });
    await userIcon.click();

    // 1. Language button (shows current language, e.g. English)
    const languageItem = page.getByText("Language").first();
    await expect(languageItem).toBeVisible({ timeout: 5000 });
    console.log("✅ Language item visible");

    // 2. Audit Log button
    const auditLog = page.getByText("Audit Log").first();
    await expect(auditLog).toBeVisible({ timeout: 5000 });
    console.log("✅ Audit Log item visible");

    // 3. Release Notes button
    const releaseNotes = page.getByText("Release Notes").first();
    await expect(releaseNotes).toBeVisible({ timeout: 5000 });
    console.log("✅ Release Notes item visible");

    // 4. Log Out button
    const logOut = page.getByText("Log Out").first();
    await expect(logOut).toBeVisible({ timeout: 5000 });
    console.log("✅ Log Out item visible");

    await page.keyboard.press("Escape");
  });

  test("5[CC] Validate that the user is able to close USER window by clicking outside it", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    const userIcon = page.locator("header").getByRole("button").last();
    await expect(userIcon).toBeVisible({ timeout: 10000 });
    await userIcon.click();

    // Confirm the popup is open
    const languageItem = page.getByText("Language").first();
    await expect(languageItem).toBeVisible({ timeout: 5000 });
    console.log("✅ USER window is open");

    // Click somewhere outside the popup (top-left corner of the page body)
    await page.mouse.click(10, 10);
    await page.waitForTimeout(500);

    // The popup should now be closed
    await expect(languageItem).not.toBeVisible({ timeout: 5000 });
    console.log("✅ USER window closed after clicking outside");
  });
});
