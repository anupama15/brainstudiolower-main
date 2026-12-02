import { chromium, FullConfig } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

const baseURL =
  process.env.TEST_ENV === 'upper'
    ? 'https://cc.gbiqa.groupbycloud.com'
    : 'https://cc.gbiqa-lo.groupbycloud.com';

const authFile =
  process.env.TEST_ENV === 'upper'
    ? './playwright/.auth/auth-upper.json'
    : './playwright/.auth/auth-lower.json';

async function authenticate() {
  console.log(`🔐 Starting authentication for ${process.env.TEST_ENV?.toUpperCase()} environment...`);
  console.log(`📍 Base URL: ${baseURL}`);

  const browser = await chromium.launch();
  const context = await browser.createBrowserContext();
  const page = await context.newPage();

  try {
    console.log('📍 Navigating to login page...');
    await page.goto(`${baseURL}/login`, { waitUntil: 'networkidle' });

    console.log('🔤 Entering credentials...');
    await page.fill('input[name="email"]', process.env.TEST_EMAIL || '');
    await page.fill('input[name="password"]', process.env.TEST_PASSWORD || '');

    console.log('🔘 Clicking LOGIN...');
    await page.click('button:has-text("LOGIN")');
    await page.waitForTimeout(1000);

    // Handle password confirmation if needed
    const passwordInputs = await page.locator('input[type="password"]').count();
    if (passwordInputs > 0) {
      console.log('🔐 Entering password confirmation...');
      await page.fill('input[type="password"]', process.env.TEST_PASSWORD || '');
      await page.click('button:has-text("Continue")');
    }

    console.log('⏳ Waiting for OAuth redirect...');
    await page.waitForURL(`${baseURL}/**`, { timeout: 30000 });

    console.log('✅ Successfully logged in');

    // Save auth state
    await context.storageState({ path: authFile });
    console.log(`💾 Authentication state saved to: ${authFile}`);
  } catch (error) {
    console.error('❌ Authentication failed:', error);
    throw error;
  } finally {
    await browser.close();
  }
}

authenticate().catch((error) => {
  console.error('Authentication setup failed:', error);
  process.exit(1);
});
