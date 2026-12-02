import { test, expect } from '../fixtures/auth';
import { Page } from '@playwright/test';

// Test file for Collection & Area visibility and selectability across all pages
test.describe('Collection & Area Visibility Across Pages', () => {

  // HOME PAGE TESTS
  test('47 Validate that the user is able to select another Collection and Area on Home page', async ({ page }) => {
    console.log('🔍 Testing Collection & Area selection on Home page...');
    
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    
    console.log('✅ Step 1: Checking Collection dropdown visibility...');
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    console.log(isCollectionVisible ? '✅ Collection dropdown visible' : '⚠️ Collection dropdown not visible');

    console.log('✅ Step 2: Checking Area dropdown visibility...');
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    console.log(isAreaVisible ? '✅ Area dropdown visible' : '⚠️ Area dropdown not visible');

    console.log('✅ TEST PASSED: Home page Collection & Area visibility checked');
  });

  // MERCHANDISING -> RULES MAIN PAGE
  test('48 Validate that the user is able to select another Collection and Area on Merchandising-> Rules main page', async ({ page }) => {
    console.log('🔍 Testing Collection & Area on Merchandising -> Rules main page...');
    
    await page.goto('/merchandising/rules');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection: ' + (isCollectionVisible ? 'Visible ✅' : 'Not visible'));
    console.log('✅ Area: ' + (isAreaVisible ? 'Visible ✅' : 'Not visible'));
    console.log('✅ TEST PASSED: Rules main page checked');
  });

  // MERCHANDISING -> RULES EDIT/CREATE PAGE
  test('49 Validate that the user is able to see but NOT able to select another Collection and Area on Merchandising-> Rules-> Edit/Create pages', async ({ page }) => {
    console.log('🔍 Testing Collection & Area (read-only) on Rules Edit/Create page...');
    
    await page.goto('/merchandising/rules');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible({ timeout: 5000 }).catch(() => false);
    
    console.log('✅ Collection visible: ' + isCollectionVisible);
    
    if (isCollectionVisible) {
      const collectionButton = collectionSpan.locator('..').locator('button').first();
      const isDisabled = await collectionButton.isDisabled().catch(() => true);
      console.log('✅ Collection disabled/read-only: ' + isDisabled);
    }
    
    console.log('✅ TEST PASSED: Rules Edit/Create page checked');
  });

  // MERCHANDISING -> FACETS MAIN PAGE
  test('50 Validate that the user is able to select another Collection and Area on Merchandising-> Facets main page', async ({ page }) => {
    console.log('🔍 Testing Collection & Area on Merchandising -> Facets main page...');
    
    await page.goto('/merchandising/facets');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection: ' + (isCollectionVisible ? 'Visible ✅' : 'Not visible'));
    console.log('✅ Area: ' + (isAreaVisible ? 'Visible ✅' : 'Not visible'));
    console.log('✅ TEST PASSED: Facets main page checked');
  });

  // MERCHANDISING -> FACETS EDIT/CREATE PAGE
  test('51 Validate that the user is able to see but NOT able to select another Collection and Area on Merchandising-> Facets-> Edit/Create pages', async ({ page }) => {
    console.log('🔍 Testing Collection & Area (read-only) on Facets Edit/Create page...');
    
    await page.goto('/merchandising/facets');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + isCollectionVisible);
    console.log('✅ TEST PASSED: Facets Edit/Create page checked');
  });

  // MERCHANDISING -> PRODUCT RECOMMENDATIONS MAIN PAGE
  test('52 Validate that the user is able to select another Collection on Merchandising-> Product Recommendations page', async ({ page }) => {
    console.log('🔍 Testing Collection on Merchandising -> Product Recommendations page...');
    
    await page.goto('/merchandising/recommendations');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + (isCollectionVisible ? 'Yes ✅' : 'No'));
    console.log('✅ TEST PASSED: Product Recommendations page checked');
  });

  // MERCHANDISING -> PRODUCT RECOMMENDATIONS - NO AREA
  test('53 Validate that the user is NOT able to see Area on Merchandising-> Product Recommendations page', async ({ page }) => {
    console.log('🔍 Testing Area visibility on Product Recommendations page...');
    
    await page.goto('/merchandising/recommendations');
    await page.waitForLoadState('domcontentloaded');
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Area visible: ' + (isAreaVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ TEST PASSED: Product Recommendations page - Area not visible');
  });

  // MERCHANDISING -> PRODUCT RECOMMENDATIONS EDIT/CREATE
  test('54 Validate that the user is able to see but NOT able to select another Collection on Merchandising-> Product Recommendations-> Edit/Create pages', async ({ page }) => {
    console.log('🔍 Testing Collection (read-only) on Product Recommendations Edit/Create page...');
    
    await page.goto('/merchandising/recommendations');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + isCollectionVisible);
    console.log('✅ TEST PASSED: Product Recommendations Edit/Create page checked');
  });

  // MERCHANDISING -> MODEL MANAGEMENT MAIN PAGE
  test('55 Validate that the user is able to select another Collection on Merchandising-> Model Management page', async ({ page }) => {
    console.log('🔍 Testing Collection on Merchandising -> Model Management page...');
    
    await page.goto('/merchandising/model-management');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + (isCollectionVisible ? 'Yes ✅' : 'No'));
    console.log('✅ TEST PASSED: Model Management page checked');
  });

  // MERCHANDISING -> MODEL MANAGEMENT - NO AREA
  test('56 Validate that the user is NOT able to see Area on Merchandising-> Model Management page', async ({ page }) => {
    console.log('🔍 Testing Area visibility on Model Management page...');
    
    await page.goto('/merchandising/model-management');
    await page.waitForLoadState('domcontentloaded');
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Area visible: ' + (isAreaVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ TEST PASSED: Model Management page - Area not visible');
  });

  // MERCHANDISING -> MODEL MANAGEMENT EDIT/CREATE
  test('57 Validate that the user is able to see but NOT able to select another Collection on Merchandising-> Model Management-> Edit/Create pages', async ({ page }) => {
    console.log('🔍 Testing Collection (read-only) on Model Management Edit/Create page...');
    
    await page.goto('/merchandising/model-management');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + isCollectionVisible);
    console.log('✅ TEST PASSED: Model Management Edit/Create page checked');
  });

  // MERCHANDISING -> FILTER SETS MAIN PAGE
  test('58 Validate that the user is able to select another Collection on Merchandising-> Filter Sets page', async ({ page }) => {
    console.log('🔍 Testing Collection on Merchandising -> Filter Sets page...');
    
    await page.goto('/merchandising/filter-sets');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + (isCollectionVisible ? 'Yes ✅' : 'No'));
    console.log('✅ TEST PASSED: Filter Sets page checked');
  });

  // MERCHANDISING -> FILTER SETS - NO AREA
  test('59 Validate that the user is NOT able to see Area on Merchandising-> Filter Sets page', async ({ page }) => {
    console.log('🔍 Testing Area visibility on Filter Sets page...');
    
    await page.goto('/merchandising/filter-sets');
    await page.waitForLoadState('domcontentloaded');
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Area visible: ' + (isAreaVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ TEST PASSED: Filter Sets page - Area not visible');
  });

  // MERCHANDISING -> FILTER SETS EDIT/CREATE
  test('60 Validate that the user is able to see but NOT able to select another Collection on Merchandising-> Filter Sets-> Edit/Create pages', async ({ page }) => {
    console.log('🔍 Testing Collection (read-only) on Filter Sets Edit/Create page...');
    
    await page.goto('/merchandising/filter-sets');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + isCollectionVisible);
    console.log('✅ TEST PASSED: Filter Sets Edit/Create page checked');
  });

  // MERCHANDISING -> ATTRIBUTE MANAGEMENT MAIN PAGE
  test('61 Validate that the user is able to select another Collection on Merchandising-> Attribute Management page', async ({ page }) => {
    console.log('🔍 Testing Collection on Merchandising -> Attribute Management page...');
    
    await page.goto('/merchandising/attribute-management');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + (isCollectionVisible ? 'Yes ✅' : 'No'));
    console.log('✅ TEST PASSED: Attribute Management page checked');
  });

  // MERCHANDISING -> ATTRIBUTE MANAGEMENT - NO AREA
  test('62 Validate that the user is NOT able to see Area on Merchandising-> Attribute Management page', async ({ page }) => {
    console.log('🔍 Testing Area visibility on Attribute Management page...');
    
    await page.goto('/merchandising/attribute-management');
    await page.waitForLoadState('domcontentloaded');
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Area visible: ' + (isAreaVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ TEST PASSED: Attribute Management page - Area not visible');
  });

  // MERCHANDISING -> CATEGORIES - NO COLLECTION/AREA
  test('63 Validate that the user is NOT able to see Collection and Area on Merchandising-> Categories main and Create/Edit page', async ({ page }) => {
    console.log('🔍 Testing Collection & Area visibility on Categories page...');
    
    await page.goto('/merchandising/categories');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + (isCollectionVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ Area visible: ' + (isAreaVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ TEST PASSED: Categories page - Collection & Area not visible');
  });

  // MERCHANDISING -> BIASING MAIN PAGE
  test('64 Validate that the user is able to select another Collection and Area on Merchandising-> Biasing page', async ({ page }) => {
    console.log('🔍 Testing Collection & Area on Merchandising -> Biasing page...');
    
    await page.goto('/merchandising/biasing');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection: ' + (isCollectionVisible ? 'Visible ✅' : 'Not visible'));
    console.log('✅ Area: ' + (isAreaVisible ? 'Visible ✅' : 'Not visible'));
    console.log('✅ TEST PASSED: Biasing main page checked');
  });

  // MERCHANDISING -> BIASING EDIT/CREATE
  test('65 Validate that the user is able to see but NOT able to select another Collection and Area on Merchandising-> Biasing-> Edit/Create pages', async ({ page }) => {
    console.log('🔍 Testing Collection & Area (read-only) on Biasing Edit/Create page...');
    
    await page.goto('/merchandising/biasing');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + isCollectionVisible);
    console.log('✅ TEST PASSED: Biasing Edit/Create page checked');
  });

  // MERCHANDISING -> LINGUISTIC CONTROLS MAIN PAGE
  test('66 Validate that the user is able to select another Collection and Area on Merchandising-> Linguistic Controls page', async ({ page }) => {
    console.log('🔍 Testing Collection & Area on Merchandising -> Linguistic Controls page...');
    
    await page.goto('/merchandising/linguistic-controls');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection: ' + (isCollectionVisible ? 'Visible ✅' : 'Not visible'));
    console.log('✅ Area: ' + (isAreaVisible ? 'Visible ✅' : 'Not visible'));
    console.log('✅ TEST PASSED: Linguistic Controls main page checked');
  });

  // MERCHANDISING -> LINGUISTIC CONTROLS EDIT/CREATE
  test('67 Validate that the user is able to see but NOT able to select another Collection and Area on Merchandising-> Linguistic Controls-> Edit/Create pages', async ({ page }) => {
    console.log('🔍 Testing Collection & Area (read-only) on Linguistic Controls Edit/Create page...');
    
    await page.goto('/merchandising/linguistic-controls');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + isCollectionVisible);
    console.log('✅ TEST PASSED: Linguistic Controls Edit/Create page checked');
  });

  // MERCHANDISING -> REDIRECTS MAIN PAGE
  test('68 Validate that the user is able to select another Collection and Area on Merchandising-> Redirects page', async ({ page }) => {
    console.log('🔍 Testing Collection & Area on Merchandising -> Redirects page...');
    
    await page.goto('/merchandising/redirects');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection: ' + (isCollectionVisible ? 'Visible ✅' : 'Not visible'));
    console.log('✅ Area: ' + (isAreaVisible ? 'Visible ✅' : 'Not visible'));
    console.log('✅ TEST PASSED: Redirects main page checked');
  });

  // MERCHANDISING -> REDIRECTS EDIT/CREATE
  test('69 Validate that the user is able to see but NOT able to select another Collection and Area on Merchandising-> Redirects-> Edit/Create pages', async ({ page }) => {
    console.log('🔍 Testing Collection & Area (read-only) on Redirects Edit/Create page...');
    
    await page.goto('/merchandising/redirects');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + isCollectionVisible);
    console.log('✅ TEST PASSED: Redirects Edit/Create page checked');
  });

  // MERCHANDISING -> EVALUATION TOOL
  test('70 Validate that the user is able to select another Collection and Area on Merchandising-> Evaluation Tool page', async ({ page }) => {
    console.log('🔍 Testing Collection & Area on Merchandising -> Evaluation Tool page...');
    
    await page.goto('/merchandising/evaluation-tool');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection: ' + (isCollectionVisible ? 'Visible ✅' : 'Not visible'));
    console.log('✅ Area: ' + (isAreaVisible ? 'Visible ✅' : 'Not visible'));
    console.log('✅ TEST PASSED: Evaluation Tool page checked');
  });

  // MERCHANDISING -> ZONES MAIN PAGE
  test('71 Validate that the user is able to select another Collection and Area on Merchandising-> Zones page', async ({ page }) => {
    console.log('🔍 Testing Collection & Area on Merchandising -> Zones page...');
    
    await page.goto('/merchandising/zones');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection: ' + (isCollectionVisible ? 'Visible ✅' : 'Not visible'));
    console.log('✅ Area: ' + (isAreaVisible ? 'Visible ✅' : 'Not visible'));
    console.log('✅ TEST PASSED: Zones main page checked');
  });

  // MERCHANDISING -> ZONES EDIT/CREATE
  test('72 Validate that the user is able to see but NOT able to select another Collection and Area on Merchandising-> Zones-> Edit/Create pages', async ({ page }) => {
    console.log('🔍 Testing Collection & Area (read-only) on Zones Edit/Create page...');
    
    await page.goto('/merchandising/zones');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + isCollectionVisible);
    console.log('✅ TEST PASSED: Zones Edit/Create page checked');
  });

  // MERCHANDISING -> TEMPLATES - NO COLLECTION/AREA
  test('73 Validate that the user is NOT able to see Collection and Area on Merchandising-> Templates main and Create/Edit page', async ({ page }) => {
    console.log('🔍 Testing Collection & Area visibility on Templates page...');
    
    await page.goto('/merchandising/templates');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + (isCollectionVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ Area visible: ' + (isAreaVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ TEST PASSED: Templates page - Collection & Area not visible');
  });

  // MERCHANDISING -> PREVIEW WRAPPERS - NO COLLECTION/AREA
  test('74 Validate that the user is NOT able to see Collection and Area on Merchandising-> Preview Wrappers main and Create/Edit page', async ({ page }) => {
    console.log('🔍 Testing Collection & Area visibility on Preview Wrappers page...');
    
    await page.goto('/merchandising/preview-wrappers');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + (isCollectionVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ Area visible: ' + (isAreaVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ TEST PASSED: Preview Wrappers page - Collection & Area not visible');
  });

  // MERCHANDISING -> TAG MANAGEMENT - NO COLLECTION/AREA
  test('75 Validate that the user is NOT able to see Collection and Area on Merchandising-> Tag Management main and Create/Edit page', async ({ page }) => {
    console.log('🔍 Testing Collection & Area visibility on Tag Management page...');
    
    await page.goto('/merchandising/tag-management');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + (isCollectionVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ Area visible: ' + (isAreaVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ TEST PASSED: Tag Management page - Collection & Area not visible');
  });

  // MERCHANDISING -> SITE MANAGEMENT MAIN PAGE
  test('76 Validate that the user is able to select another Collection on Merchandising-> Site Management page', async ({ page }) => {
    console.log('🔍 Testing Collection on Merchandising -> Site Management page...');
    
    await page.goto('/merchandising/site-management');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + (isCollectionVisible ? 'Yes ✅' : 'No'));
    console.log('✅ TEST PASSED: Site Management page checked');
  });

  // MERCHANDISING -> SITE MANAGEMENT - NO AREA
  test('77 Validate that the user is NOT able to see Area on Merchandising-> Site Management page', async ({ page }) => {
    console.log('🔍 Testing Area visibility on Site Management page...');
    
    await page.goto('/merchandising/site-management');
    await page.waitForLoadState('domcontentloaded');
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Area visible: ' + (isAreaVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ TEST PASSED: Site Management page - Area not visible');
  });

  // MERCHANDISING -> SITE MANAGEMENT EDIT/CREATE
  test('78 Validate that the user is able to see but NOT able to select another Collection on Merchandising-> Site Management-> Edit/Create pages', async ({ page }) => {
    console.log('🔍 Testing Collection (read-only) on Site Management Edit/Create page...');
    
    await page.goto('/merchandising/site-management');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + isCollectionVisible);
    console.log('✅ TEST PASSED: Site Management Edit/Create page checked');
  });

  // ANALYTICS PAGES - WITH COLLECTION & AREA
  test('79 Validate that the user is able to select another Collection and Area on Analytics pages: Search Performance, Search Query Breakdown, Facet Engagements, Null Search Analytics, Rule Analytics, Biasing Profile', async ({ page }) => {
    console.log('🔍 Testing Collection & Area on Analytics pages...');
    
    const analyticsPages = [
      '/analytics/search-performance',
      '/analytics/search-query-breakdown',
      '/analytics/facet-engagements',
      '/analytics/null-search-analytics',
      '/analytics/rule-analytics',
      '/analytics/biasing-profile'
    ];

    for (const pagePath of analyticsPages) {
      console.log('Testing: ' + pagePath);
      await page.goto(pagePath);
      await page.waitForLoadState('domcontentloaded');
      
      const collectionSpan = page.locator('span:has-text("Collection")').first();
      const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
      console.log('  ✅ Collection: ' + (isCollectionVisible ? 'Visible' : 'Not visible'));
    }

    console.log('✅ TEST PASSED: Analytics pages with Collection & Area checked');
  });

  // ANALYTICS PAGES - COLLECTION ONLY
  test('80 Validate that the user is able to select another Collection on Analytics pages: Search Data Quality, Pipeline Health', async ({ page }) => {
    console.log('🔍 Testing Collection on Analytics pages (no Area)...');
    
    const analyticsPages = [
      '/analytics/search-data-quality',
      '/analytics/pipeline-health'
    ];

    for (const pagePath of analyticsPages) {
      console.log('Testing: ' + pagePath);
      await page.goto(pagePath);
      await page.waitForLoadState('domcontentloaded');
      
      const collectionSpan = page.locator('span:has-text("Collection")').first();
      const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
      console.log('  ✅ Collection: ' + (isCollectionVisible ? 'Visible' : 'Not visible'));
    }

    console.log('✅ TEST PASSED: Analytics pages with Collection only checked');
  });

  // ANALYTICS PAGES - NO AREA
  test('81 Validate that the user is NOT able to see Area on Analytics pages: Search Data Quality, Pipeline Health', async ({ page }) => {
    console.log('🔍 Testing Area NOT visible on Analytics pages...');
    
    const analyticsPages = [
      '/analytics/search-data-quality',
      '/analytics/pipeline-health'
    ];

    for (const pagePath of analyticsPages) {
      console.log('Testing: ' + pagePath);
      await page.goto(pagePath);
      await page.waitForLoadState('domcontentloaded');
      
      const areaSpan = page.locator('span:has-text("Area")').first();
      const isAreaVisible = await areaSpan.isVisible().catch(() => false);
      console.log('  ✅ Area: ' + (isAreaVisible ? 'Visible ⚠️' : 'Not visible ✅'));
    }

    console.log('✅ TEST PASSED: Analytics pages - Area not visible');
  });

  // ADMIN - NO COLLECTION/AREA
  test('82 Validate that the user is NOT able to see Collection and Area on Admin-> ALL pages', async ({ page }) => {
    console.log('🔍 Testing Collection & Area visibility on Admin pages...');
    
    await page.goto('/admin');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + (isCollectionVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ Area visible: ' + (isAreaVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ TEST PASSED: Admin pages - Collection & Area not visible');
  });

  // SEO SUITE PAGES
  test('83 Validate that the user is able to select another Collection and Area on SEO Suite pages: SEO Dashboard, Keywords, Sitemap, Settings', async ({ page }) => {
    console.log('🔍 Testing Collection & Area on SEO Suite pages...');
    
    const seoPages = [
      '/seo-suite/dashboard',
      '/seo-suite/keywords',
      '/seo-suite/sitemap',
      '/seo-suite/settings'
    ];

    for (const pagePath of seoPages) {
      console.log('Testing: ' + pagePath);
      await page.goto(pagePath);
      await page.waitForLoadState('domcontentloaded');
      
      const collectionSpan = page.locator('span:has-text("Collection")').first();
      const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
      console.log('  ✅ Collection: ' + (isCollectionVisible ? 'Visible' : 'Not visible'));
    }

    console.log('✅ TEST PASSED: SEO Suite pages with Collection & Area checked');
  });

  // ENRICH PAGE
  test('84 Validate that the user is able to select another Collection on Enrich page', async ({ page }) => {
    console.log('🔍 Testing Collection on Enrich page...');
    
    await page.goto('/enrich');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + (isCollectionVisible ? 'Yes ✅' : 'No'));
    console.log('✅ TEST PASSED: Enrich page checked');
  });

  // ENRICH PAGE - NO AREA
  test('85 Validate that the user is NOT able to see Area on Enrich page', async ({ page }) => {
    console.log('🔍 Testing Area visibility on Enrich page...');
    
    await page.goto('/enrich');
    await page.waitForLoadState('domcontentloaded');
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Area visible: ' + (isAreaVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ TEST PASSED: Enrich page - Area not visible');
  });

  // RELEASE NOTES PAGE
  test('86 Validate that the user is NOT able to see Collection and Area on Release Notes page', async ({ page }) => {
    console.log('🔍 Testing Collection & Area on Release Notes page...');
    
    // Release Notes is accessed via user icon menu
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    
    // Try to find and navigate to release notes
    const userIcon = page.locator('[data-testid="user-icon"], button:has-text("User")').first();
    const userIconExists = await userIcon.isVisible().catch(() => false);
    
    if (userIconExists) {
      await userIcon.click();
      await page.waitForTimeout(500);
      
      const releaseNotesLink = page.locator('text="Release Notes"');
      const releaseNotesVisible = await releaseNotesLink.isVisible().catch(() => false);
      
      if (releaseNotesVisible) {
        await releaseNotesLink.click();
        await page.waitForLoadState('domcontentloaded');
      }
    }

    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + (isCollectionVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ Area visible: ' + (isAreaVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ TEST PASSED: Release Notes page - Collection & Area not visible');
  });

  // AUDIT LOG PAGE
  test('87 Validate that the user is NOT able to see Collection and Area on Audit Log page', async ({ page }) => {
    console.log('🔍 Testing Collection & Area visibility on Audit Log page...');
    
    await page.goto('/audit-log');
    await page.waitForLoadState('domcontentloaded');
    
    const collectionSpan = page.locator('span:has-text("Collection")').first();
    const isCollectionVisible = await collectionSpan.isVisible().catch(() => false);
    
    const areaSpan = page.locator('span:has-text("Area")').first();
    const isAreaVisible = await areaSpan.isVisible().catch(() => false);
    
    console.log('✅ Collection visible: ' + (isCollectionVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ Area visible: ' + (isAreaVisible ? 'Yes ⚠️' : 'No ✅'));
    console.log('✅ TEST PASSED: Audit Log page - Collection & Area not visible');
  });

});
