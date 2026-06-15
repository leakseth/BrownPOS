import { chromium } from 'playwright-core';

const baseUrl = 'http://localhost:5173';
const browserPathCandidates = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
];

const report = {
  startedAt: new Date().toISOString(),
  checks: [],
  consoleErrors: [],
  requestFailures: [],
  responseErrors: []
};

function addCheck(name, pass, details = '') {
  report.checks.push({ name, pass, details });
}

function pickBrowserPath() {
  for (const p of browserPathCandidates) {
    try {
      const fs = require('node:fs');
      if (fs.existsSync(p)) return p;
    } catch {
      // ignore
    }
  }
  return null;
}

async function expectVisible(page, selector, name, timeout = 10000) {
  try {
    await page.locator(selector).first().waitFor({ state: 'visible', timeout });
    addCheck(name, true, selector);
    return true;
  } catch (error) {
    addCheck(name, false, error?.message || String(error));
    return false;
  }
}

async function login(page, { email, password, role }) {
  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded' });
  await expectVisible(page, 'text=Sign in', `${role} login page loads`);

  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole('button', { name: /login|signing in/i }).click();

  const dashboardLoaded = await expectVisible(page, 'text=Dashboard', `${role} redirects to dashboard`, 15000);

  const token = await page.evaluate(() => localStorage.getItem('brownpos_token'));
  addCheck(`${role} JWT token stored`, Boolean(token), token ? 'token exists' : 'token missing');

  return dashboardLoaded;
}

function wirePageMonitoring(page, label) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      const genericFailedResource = /^Failed to load resource: the server responded with a status of (403|404)/.test(text);
      const harmlessFavicon404 = text.includes('favicon.ico') && text.includes('404');
      const expectedCashierDenied =
        label === 'cashier' && text.includes('403') && (text.includes('audit-logs') || text.includes('store-settings'));
      const expectedCashierCurrent404 =
        label === 'cashier' && text.includes('404') && text.includes('cash-sessions/current');
      if (!genericFailedResource && !harmlessFavicon404 && !expectedCashierDenied && !expectedCashierCurrent404) {
        report.consoleErrors.push({ label, text });
      }
    }
  });

  page.on('requestfailed', (request) => {
    const failureText = request.failure()?.errorText || 'unknown request failure';
    if (failureText.includes('ERR_ABORTED')) {
      return;
    }
    report.requestFailures.push({
      label,
      url: request.url(),
      method: request.method(),
      failure: failureText
    });
  });

  page.on('response', async (response) => {
    const status = response.status();
    if (status >= 400) {
      const url = response.url();
      const harmlessFavicon404 = status === 404 && url.includes('favicon.ico');
      if (harmlessFavicon404) {
        return;
      }
      // Expected forbidden checks for cashier direct admin page access.
      const expectedCashierForbidden =
        label === 'cashier' &&
        status === 403 &&
        (url.includes('/api/audit-logs') || url.includes('/api/store-settings'));
      const expectedCashierNoSession =
        label === 'cashier' && status === 404 && url.includes('/api/cash-sessions/current');
      if (!expectedCashierForbidden) {
        if (!expectedCashierNoSession) {
          report.responseErrors.push({ label, url, status });
        }
      }
    }
  });
}

async function checkRoute(page, route, headingText) {
  await page.goto(`${baseUrl}${route}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(700);
  const ok = await expectVisible(page, `text=${headingText}`, `Route ${route} renders ${headingText}`, 12000);
  return ok;
}

async function hasSidebarItem(page, text) {
  const count = await page.locator('aside').getByText(text, { exact: false }).count();
  return count > 0;
}

const adminRoutes = [
  ['/dashboard', 'Dashboard'],
  ['/products', 'Products'],
  ['/categories', 'Categories'],
  ['/customers', 'Customers'],
  ['/pos', 'POS Checkout'],
  ['/sales', 'Sales History'],
  ['/inventory', 'Inventory Movements'],
  ['/cash-sessions', 'Cash Sessions'],
  ['/cash-movements', 'Cash Movements'],
  ['/audit-logs', 'Audit Logs'],
  ['/store-settings', 'Store Settings']
];

const internalCashTypeLabels = [
  'OPENING_FLOAT',
  'CLOSING_FLOAT',
  'SALE_CASH_IN',
  'REFUND_CASH_OUT',
  'MANUAL_IN',
  'MANUAL_OUT',
  'SYSTEM_CORRECTION'
];

let browser;

try {
  const fs = await import('node:fs');
  const picked = browserPathCandidates.find((p) => fs.existsSync(p));
  if (!picked) {
    throw new Error('No local Chromium/Chrome/Edge executable found for Playwright core.');
  }

  browser = await chromium.launch({
    executablePath: picked,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });

  // ADMIN flow
  const adminContext = await browser.newContext();
  const adminPage = await adminContext.newPage();
  wirePageMonitoring(adminPage, 'admin');

  const adminLogged = await login(adminPage, {
    email: 'admin@brownpos.com',
    password: 'admin123',
    role: 'ADMIN'
  });

  if (adminLogged) {
    const adminOnlyItems = ['Audit Logs', 'Store Settings', 'Users/Register'];
    for (const label of adminOnlyItems) {
      const exists = await hasSidebarItem(adminPage, label);
      addCheck(`Admin sidebar shows ${label}`, exists, exists ? 'visible' : 'missing');
    }

    for (const [route, heading] of adminRoutes) {
      await checkRoute(adminPage, route, heading);
    }

    await adminPage.goto(`${baseUrl}/pos`, { waitUntil: 'domcontentloaded' });
    await adminPage.waitForTimeout(800);
    const hasPosPaymentSection = (await adminPage.locator('text=Split Payment').count()) > 0;
    addCheck('POS page renders split payment section', hasPosPaymentSection, hasPosPaymentSection ? 'visible' : 'not found');

    await adminPage.goto(`${baseUrl}/cash-movements`, { waitUntil: 'domcontentloaded' });
    const pageText = await adminPage.locator('main').innerText();
    const foundRawInternal = internalCashTypeLabels.filter((x) => pageText.includes(x));
    addCheck(
      'Cash movements UI hides raw internal enum names',
      foundRawInternal.length === 0,
      foundRawInternal.length === 0 ? 'no raw enums shown' : `found: ${foundRawInternal.join(', ')}`
    );

    await adminPage.goto(`${baseUrl}/sales`, { waitUntil: 'domcontentloaded' });
    await adminPage.waitForTimeout(800);
    const hasSalesTable = (await adminPage.locator('th:has-text(\"Order #\")').count()) > 0;
    addCheck('Sales page renders sales table', hasSalesTable, hasSalesTable ? 'table visible' : 'table missing');
  }

  await adminContext.close();

  // CASHIER flow
  const cashierContext = await browser.newContext();
  const cashierPage = await cashierContext.newPage();
  wirePageMonitoring(cashierPage, 'cashier');

  const cashierLogged = await login(cashierPage, {
    email: 'cashier@brownpos.com',
    password: 'cashier123',
    role: 'CASHIER'
  });

  if (cashierLogged) {
    const hiddenItems = ['Audit Logs', 'Store Settings', 'Users/Register'];
    for (const label of hiddenItems) {
      const exists = await hasSidebarItem(cashierPage, label);
      addCheck(`Cashier sidebar hides ${label}`, !exists, exists ? 'unexpectedly visible' : 'hidden');
    }

    await cashierPage.goto(`${baseUrl}/audit-logs`, { waitUntil: 'domcontentloaded' });
    await cashierPage.waitForTimeout(1200);
    const auditDenied = (await cashierPage.locator('text=Access denied').count()) > 0 || (await cashierPage.locator('text=Only ADMIN').count()) > 0;
    addCheck('Cashier direct /audit-logs access denied', auditDenied, auditDenied ? 'denied message shown' : 'no denied message');

    await cashierPage.goto(`${baseUrl}/store-settings`, { waitUntil: 'domcontentloaded' });
    await cashierPage.waitForTimeout(1200);
    const settingsDenied = (await cashierPage.locator('text=Access denied').count()) > 0 || (await cashierPage.locator('text=Only ADMIN').count()) > 0;
    addCheck('Cashier direct /store-settings access denied', settingsDenied, settingsDenied ? 'denied message shown' : 'no denied message');

    await checkRoute(cashierPage, '/cash-sessions', 'Cash Sessions');
    await checkRoute(cashierPage, '/cash-movements', 'Cash Movements');
  }

  await cashierContext.close();
} catch (error) {
  addCheck('UI smoke script execution', false, error?.message || String(error));
} finally {
  if (browser) {
    await browser.close();
  }
}

addCheck('No major browser console errors', report.consoleErrors.length === 0, `errors=${report.consoleErrors.length}`);
addCheck('No unexpected failed requests', report.requestFailures.length === 0, `failedRequests=${report.requestFailures.length}`);
addCheck('No unexpected HTTP >=400 responses', report.responseErrors.length === 0, `responseErrors=${report.responseErrors.length}`);

report.passed = report.checks.filter((x) => x.pass).length;
report.failed = report.checks.filter((x) => !x.pass).length;
report.finishedAt = new Date().toISOString();

console.log(JSON.stringify(report, null, 2));
if (report.failed > 0) {
  process.exit(1);
}
