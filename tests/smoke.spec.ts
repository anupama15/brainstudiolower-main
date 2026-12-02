import { test, expect } from './fixtures/auth';

test.describe('Smoke Test', () => {
  test('should authenticate and load the merchandising page successfully', async ({ page }) => {
    console.log('🚀 Starting smoke test...');
    
    // The auth fixture already navigated to /merchandising
    const currentUrl = page.url();
    console.log('✅ Current URL: ' + currentUrl);
    
    // Verify we're on the merchandising page (not login)
    expect(currentUrl).toContain('/merchandising');
    expect(currentUrl).not.toContain('/login');
    
    // Verify correct environment
    const testEnv = process.env.TEST_ENV || 'lower';
    const expectedBaseUrl = testEnv === 'upper' 
      ? 'https://cc.gbiqa.groupbycloud.com'
      : 'https://cc.gbiqa-lo.groupbycloud.com';
    
    expect(currentUrl).toContain(expectedBaseUrl);
    
    console.log(`✅ Smoke test passed! Authenticated in ${testEnv.toUpperCase()} environment`);
    console.log(`✅ Successfully landed on: ${currentUrl}`);
  });
});