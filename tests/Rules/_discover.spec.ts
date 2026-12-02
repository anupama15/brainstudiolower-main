import { test } from "../fixtures/auth";
import { Page } from "@playwright/test";

async function goToRules(page: Page) {
  await page.goto("/merchandising/rules/productsClothing/marcinautomation");
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForLoadState("networkidle");
}

test.skip("discover rule form", async ({ page }) => {
  await goToRules(page);
  await page.click("text=CREATE", { timeout: 10000 });
  await page.waitForSelector('input[name="name"]', { timeout: 10000 });
  await page.waitForTimeout(2000);

  const tabs = await page.getByRole("tab").allTextContents();
  console.log("TABS:", JSON.stringify(tabs));

  // Capture rich details of Tab 0 including roles, aria labels and surrounding labels
  const richInputs = await page.locator("input, textarea").evaluateAll((els) =>
    els.map((e) => {
      const el = e as HTMLInputElement;
      const label = document.querySelector(`label[for="${el.id}"]`);
      return {
        type: el.type,
        name: el.name,
        placeholder: el.placeholder,
        id: el.id,
        role: el.getAttribute("role"),
        ariaLabel: el.getAttribute("aria-label"),
        ariaLabelledBy: el.getAttribute("aria-labelledby"),
        labelText: label?.textContent ?? null,
        closestLabel: el.closest("label")?.textContent?.trim() ?? null,
      };
    }),
  );
  console.log("RICH_INPUTS_TAB0:", JSON.stringify(richInputs, null, 2));

  // Also capture all switch roles on the page
  const switches = await page.getByRole("switch").evaluateAll((els) =>
    els.map((e) => ({
      ariaLabel: e.getAttribute("aria-label"),
      ariaLabelledBy: e.getAttribute("aria-labelledby"),
      id: e.id,
      closestLabel:
        (e as HTMLElement).closest("label")?.textContent?.trim() ?? null,
    })),
  );
  console.log("SWITCHES_TAB0:", JSON.stringify(switches));

  for (let i = 1; i < tabs.length; i++) {
    await page.getByRole("tab").nth(i).click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1000);
    const ti = await page.locator("input, textarea").evaluateAll((els) =>
      els.map((e) => ({
        type: (e as HTMLInputElement).type,
        name: (e as HTMLInputElement).name,
        placeholder: (e as HTMLInputElement).placeholder,
        id: e.id,
        ariaLabel: e.getAttribute("aria-label"),
      })),
    );
    const tb = await page.getByRole("button").allTextContents();
    console.log(
      "TAB_" + tabs[i].trim() + ":",
      JSON.stringify({ inputs: ti, buttons: tb }),
    );
  }
});
