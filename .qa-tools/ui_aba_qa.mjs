import { chromium } from "playwright-core";
import fs from "node:fs";

const baseUrl = "http://localhost:5173";
const browserPath = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"
].find((p) => fs.existsSync(p));

const report = { startedAt: new Date().toISOString(), checks: [], errors: [] };

function add(name, pass, details = "") {
  report.checks.push({ name, pass, details });
}

function parseAmount(text) {
  const parsed = Number(String(text || "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

async function expectVisible(page, selector, name, timeout = 15000) {
  try {
    await page.locator(selector).first().waitFor({ state: "visible", timeout });
    add(name, true, selector);
    return true;
  } catch (error) {
    add(name, false, error?.message || String(error));
    return false;
  }
}

async function prepareSingleAbaCheckout(page, referenceNumber) {
  const productCardOrEmpty = page
    .locator("button:has-text(\"Add\"), text=No products found with current filters.")
    .first();
  try {
    await productCardOrEmpty.waitFor({ state: "visible", timeout: 12000 });
  } catch {
    // keep downstream assertions for report clarity
  }

  const addButtons = page.locator("button:has-text(\"Add\")");
  const addCount = await addButtons.count();
  add("POS has products for checkout", addCount > 0, `count=${addCount}`);
  if (addCount === 0) {
    throw new Error("No products available to add.");
  }

  await addButtons.first().click();
  await page.waitForTimeout(300);

  await page.locator("label:has-text(\"Discount Amount\") input").fill("0");
  await page.locator("label:has-text(\"Tax Rate (%)\") input").fill("0");

  const summaryCard = page
    .locator("div.rounded-xl")
    .filter({ has: page.locator("h2:has-text(\"Cart & Payment\")") })
    .first();
  const totalLine = summaryCard.locator("div.flex.justify-between.border-t").first();
  const totalText = await totalLine.locator("span").nth(1).innerText();
  const totalAmount = parseAmount(totalText);
  add("POS total amount parsed", totalAmount > 0, `total=${totalAmount}`);
  if (totalAmount <= 0) {
    throw new Error("Could not parse a positive total amount.");
  }

  const splitCard = page
    .locator("div.rounded-xl")
    .filter({ has: page.locator("h3:has-text(\"Split Payment\")") })
    .first();

  await splitCard.locator("label:has-text(\"Method\") select").first().selectOption("ABA_QR");
  await splitCard.locator("label:has-text(\"Amount\") input").first().fill(totalAmount.toFixed(2));

  const checkoutButton = page.getByRole("button", { name: /^Checkout$/ });
  const disabledBefore = await checkoutButton.isDisabled();
  add("ABA checkout blocked before confirmation/reference", disabledBefore, `disabled=${disabledBefore}`);

  await splitCard.locator("label:has-text(\"ABA Reference Number\") input").first().fill(referenceNumber);
  await splitCard.getByLabel("I confirm ABA payment was received").check();

  const disabledAfter = await checkoutButton.isDisabled();
  add("ABA checkout enabled after confirmation/reference", !disabledAfter, `disabled=${disabledAfter}`);

  await checkoutButton.click();
  await expectVisible(page, "text=Receipt", "Receipt opens after ABA checkout", 20000);

  const receiptText = await page.locator("#receipt-print-area").innerText();
  add("Receipt shows ABA provider", receiptText.includes("Provider: ABA"), "Provider line check");
  add(
    "Receipt shows ABA reference",
    receiptText.includes(`Reference: ${referenceNumber}`),
    "Reference line check"
  );
  add("Receipt shows ABA payment status", receiptText.includes("Status: Paid"), "Status line check");

  const orderMatch = receiptText.match(/Order\s+([A-Z]+-\d{8}-\d+)/);
  const orderNumber = orderMatch?.[1] || "";
  add("Receipt contains order number", Boolean(orderNumber), orderNumber || "not found");

  return { orderNumber, totalAmount };
}

async function verifySaleDetailsForOrder(page, orderNumber, referenceNumber) {
  await page.goto(`${baseUrl}/sales`, { waitUntil: "domcontentloaded" });
  await expectVisible(page, "text=Sales History", "Sales history loads");

  const row = page.locator("table tbody tr").filter({ hasText: orderNumber }).first();
  await row.waitFor({ state: "visible", timeout: 12000 });
  await row.getByRole("link", { name: /View Details/i }).click();

  await page.waitForURL(/\/sales\/\d+/, { timeout: 12000 });
  await expectVisible(page, "text=Sale Details", "Sale details page loads");
  await expectVisible(page, "text=Payment Transactions", "Payment transactions table visible");

  const tableText = await page.locator("table").nth(1).innerText();
  add("Sale details shows ABA provider", tableText.includes("ABA"), "provider cell check");
  add("Sale details shows ABA reference", tableText.includes(referenceNumber), "reference cell check");
  add("Sale details shows paid status", tableText.toLowerCase().includes("paid"), "status cell check");
}

async function runSplitAbaCashCheckout(page, referenceNumber) {
  await page.goto(`${baseUrl}/pos`, { waitUntil: "domcontentloaded" });
  await expectVisible(page, "text=POS Checkout", "POS reloads for split payment");

  const addButtons = page.locator("button:has-text(\"Add\")");
  await addButtons.first().click();
  await page.waitForTimeout(300);

  await page.locator("label:has-text(\"Discount Amount\") input").fill("0");
  await page.locator("label:has-text(\"Tax Rate (%)\") input").fill("0");

  const summaryCard = page
    .locator("div.rounded-xl")
    .filter({ has: page.locator("h2:has-text(\"Cart & Payment\")") })
    .first();
  const totalText = await summaryCard.locator("div.flex.justify-between.border-t span").nth(1).innerText();
  const totalAmount = parseAmount(totalText);
  if (totalAmount <= 0) {
    throw new Error("Could not parse split-payment total amount.");
  }

  const splitCard = page
    .locator("div.rounded-xl")
    .filter({ has: page.locator("h3:has-text(\"Split Payment\")") })
    .first();
  await splitCard.getByRole("button", { name: /Add Payment Line/i }).click();
  await page.waitForTimeout(300);

  const methodSelects = splitCard.locator("label:has-text(\"Method\") select");
  const amountInputs = splitCard.locator("label:has-text(\"Amount\") input");
  const count = await methodSelects.count();
  add("Split payment has two lines", count >= 2, `lines=${count}`);
  if (count < 2) {
    throw new Error("Split payment line did not appear.");
  }

  const abaAmount = totalAmount >= 2 ? Number((totalAmount - 1).toFixed(2)) : Number((totalAmount / 2).toFixed(2));
  const cashAmount = Number((totalAmount - abaAmount).toFixed(2));

  await methodSelects.nth(0).selectOption("ABA_QR");
  await amountInputs.nth(0).fill(abaAmount.toFixed(2));
  await methodSelects.nth(1).selectOption("CASH");
  await amountInputs.nth(1).fill(cashAmount.toFixed(2));

  await splitCard.locator("label:has-text(\"ABA Reference Number\") input").first().fill(referenceNumber);
  await splitCard.getByLabel("I confirm ABA payment was received").check();

  await page.getByRole("button", { name: /^Checkout$/ }).click();
  await expectVisible(page, "text=Receipt", "Receipt opens after split ABA + CASH checkout", 20000);

  const receiptText = await page.locator("#receipt-print-area").innerText();
  add("Split receipt shows ABA QR", receiptText.includes("ABA QR"), "method list check");
  add("Split receipt shows Cash", receiptText.includes("Cash"), "method list check");
}

try {
  if (!browserPath) {
    throw new Error("No browser executable found.");
  }

  const browser = await chromium.launch({ executablePath: browserPath, headless: true, args: ["--no-sandbox"] });
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(`${baseUrl}/login`, { waitUntil: "domcontentloaded" });
  await page.locator("input[name=\"email\"]").fill("admin@brownpos.com");
  await page.locator("input[name=\"password\"]").fill("admin123");
  await page.getByRole("button", { name: /login/i }).click();
  await expectVisible(page, "text=Dashboard", "Admin login works");

  await page.goto(`${baseUrl}/pos`, { waitUntil: "domcontentloaded" });
  await expectVisible(page, "text=POS Checkout", "POS page loads for ABA QA");

  const singleReference = `ABA-UI-${Date.now()}`;
  const single = await prepareSingleAbaCheckout(page, singleReference);
  if (single.orderNumber) {
    const closeButton = page.getByRole("button", { name: /^Close$/ });
    if (await closeButton.count()) {
      await closeButton.first().click();
    }
    await verifySaleDetailsForOrder(page, single.orderNumber, singleReference);
  }

  const splitReference = `ABA-SPLIT-${Date.now()}`;
  await runSplitAbaCashCheckout(page, splitReference);

  await browser.close();
} catch (error) {
  report.errors.push(error?.message || String(error));
}

report.passed = report.checks.filter((x) => x.pass).length;
report.failed = report.checks.filter((x) => !x.pass).length;
report.finishedAt = new Date().toISOString();
console.log(JSON.stringify(report, null, 2));

if (report.failed > 0 || report.errors.length > 0) {
  process.exit(1);
}
