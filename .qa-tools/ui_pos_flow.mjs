import { chromium } from 'playwright-core';
import fs from 'node:fs';

const baseUrl = 'http://localhost:5173';
const browserPath = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
].find((p) => fs.existsSync(p));

const report = { checks: [], errors: [] };

function add(name, pass, details = '') {
  report.checks.push({ name, pass, details });
}

async function expectVisible(page, selector, name, timeout = 12000) {
  try {
    await page.locator(selector).first().waitFor({ state: 'visible', timeout });
    add(name, true, selector);
    return true;
  } catch (e) {
    add(name, false, e?.message || String(e));
    return false;
  }
}

try {
  if (!browserPath) {
    throw new Error('No browser executable found');
  }

  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded' });
  await page.locator('input[name="email"]').fill('admin@brownpos.com');
  await page.locator('input[name="password"]').fill('admin123');
  await page.getByRole('button', { name: /login/i }).click();
  await expectVisible(page, 'text=Dashboard', 'Login to dashboard');

  // POS cash checkout
  await page.goto(`${baseUrl}/pos`, { waitUntil: 'domcontentloaded' });
  await expectVisible(page, 'text=POS Checkout', 'POS page loads');
  await page.waitForTimeout(1000);

  const addButtons = page.locator('button:has-text("Add")');
  const addCount = await addButtons.count();
  add('POS has add-to-cart buttons', addCount > 0, `count=${addCount}`);
  if (addCount > 0) {
    await addButtons.first().click();
    await page.waitForTimeout(300);

    const splitCard = page.locator('div.rounded-xl').filter({ has: page.locator('h3:has-text("Split Payment")') }).first();
    await splitCard.locator('label:has-text("Amount") input').first().fill('100000');
    await page.getByRole('button', { name: /^Checkout$/ }).click();

    await expectVisible(page, 'text=Receipt', 'Receipt modal opens after checkout', 15000);
    await expectVisible(page, 'text=Order:', 'Receipt shows order number');
    await expectVisible(page, 'text=Payment Methods', 'Receipt shows payment methods');

    const closeBtn = page.getByRole('button', { name: /^Close$/ });
    if (await closeBtn.count()) {
      await closeBtn.click();
    }
  }

  // POS split checkout
  await page.waitForTimeout(500);
  if ((await addButtons.count()) > 0) {
    await addButtons.first().click();
    await page.getByRole('button', { name: /Add Payment Line/i }).click();
    await page.waitForTimeout(400);

    const splitCard = page.locator('div.rounded-xl').filter({ has: page.locator('h3:has-text("Split Payment")') }).first();
    const methodSelects = splitCard.locator('label:has-text("Method") select');
    const amountInputs = splitCard.locator('label:has-text("Amount") input');
    const methodCount = await methodSelects.count();
    const amountCount = await amountInputs.count();
    add('Split payment shows two method lines', methodCount >= 2 && amountCount >= 2, `methods=${methodCount}, amounts=${amountCount}`);

    if (methodCount >= 2 && amountCount >= 2) {
      await methodSelects.nth(0).selectOption('ABA');
      await amountInputs.nth(0).fill('5');
      await amountInputs.nth(1).fill('100000');
      await page.getByRole('button', { name: /^Checkout$/ }).click();

      await expectVisible(page, 'text=Receipt', 'Receipt opens after split checkout', 15000);
      const receiptText = await page.locator('#receipt-print-area').innerText();
      add('Split receipt contains ABA method label', receiptText.includes('ABA') || receiptText.includes('ABA QR'), 'checked receipt text');

      const closeBtn2 = page.getByRole('button', { name: /^Close$/ });
      if (await closeBtn2.count()) {
        await closeBtn2.click();
      }
    }
  }

  // Sales details and modal validation
  await page.goto(`${baseUrl}/sales`, { waitUntil: 'domcontentloaded' });
  await expectVisible(page, 'text=Sales History', 'Sales history page loads');
  await page.waitForTimeout(1200);
  const viewDetails = page.getByRole('link', { name: /View Details/i });
  const detailsCount = await viewDetails.count();
  const emptyState = (await page.locator('text=No sales found').count()) > 0;
  add('Sales history has rows or empty state', detailsCount > 0 || emptyState, `details=${detailsCount}, empty=${emptyState}`);

  if (detailsCount > 0) {
    await viewDetails.first().click();
    await page.waitForURL(/\/sales\//, { timeout: 12000 });
    add('Sale details route opens', true, page.url());

    await expectVisible(page, 'text=Sale Details', 'Sale details page loads');
    await expectVisible(page, 'text=Payment Transactions', 'Sale details payment transactions table');

    // Void modal validation
    const voidBtn = page.getByRole('button', { name: /Void Sale/i });
    if (await voidBtn.count()) {
      await voidBtn.click();
      await expectVisible(page, 'text=Void Sale', 'Void modal opens');
      await page.getByRole('button', { name: /Confirm Void/i }).click();
      await expectVisible(page, 'text=Void reason is required', 'Void modal reason validation');
      await page.getByRole('button', { name: /^Cancel$/ }).first().click();
    } else {
      add('Void button available for selected sale', false, 'not available (possibly already voided/refunded)');
    }

    // Refund modal validation
    const refundBtn = page.getByRole('button', { name: /Refund Sale/i });
    if (await refundBtn.count()) {
      await refundBtn.click();
      await expectVisible(page, 'text=Refund Sale', 'Refund modal opens');
      await page.getByRole('button', { name: /Confirm Refund/i }).click();
      await expectVisible(page, 'text=Refund reason is required', 'Refund modal reason validation');
      await page.getByRole('button', { name: /^Cancel$/ }).first().click();
    } else {
      add('Refund button available for selected sale', false, 'not available (possibly already refunded/voided)');
    }

    const reprint = page.getByRole('button', { name: /Reprint Receipt/i });
    if (await reprint.count()) {
      await reprint.click();
      await expectVisible(page, 'text=Receipt', 'Sale details receipt reprint opens');
      await expectVisible(page, 'button:has-text("Print")', 'Receipt print button visible');
    }
  }

  await browser.close();
} catch (error) {
  report.errors.push(error?.message || String(error));
}

report.passed = report.checks.filter((x) => x.pass).length;
report.failed = report.checks.filter((x) => !x.pass).length;
console.log(JSON.stringify(report, null, 2));
if (report.failed > 0 || report.errors.length > 0) {
  process.exit(1);
}
