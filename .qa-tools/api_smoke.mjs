import { randomUUID } from 'node:crypto';

const baseUrl = 'http://localhost:8080/api';
const suffix = randomUUID().slice(0, 8);

const report = {
  startedAt: new Date().toISOString(),
  suffix,
  checks: [],
  artifacts: {},
  errors: []
};

function addCheck(name, pass, details = '') {
  report.checks.push({ name, pass, details });
}

function toMsg(err) {
  if (!err) return 'Unknown error';
  if (typeof err === 'string') return err;
  return err.message || JSON.stringify(err);
}

async function request(path, { method = 'GET', token, body, headers = {} } = {}) {
  const finalHeaders = { ...headers };
  if (token) finalHeaders.Authorization = `Bearer ${token}`;
  if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: finalHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  return { ok: res.ok, status: res.status, data, headers: res.headers };
}

function expect(condition, name, details = '') {
  if (!condition) {
    addCheck(name, false, details);
    throw new Error(`${name} failed: ${details}`);
  }
  addCheck(name, true, details);
}

let adminToken = null;
let cashierToken = null;
let adminUser = null;
let cashierUser = null;
let qaCategory = null;
let qaProduct = null;
let qaCustomerWithEmail = null;
let qaCustomerNoEmail = null;
let currentSession = null;
let saleForVoid = null;
let saleForRefund = null;
let storeSettingsOriginal = null;

try {
  const health = await request('/health');
  expect(health.status === 200 && String(health.data?.status || '').toUpperCase() === 'UP', 'Backend health endpoint', `status=${health.status}`);

  const cors = await request('/health', {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'GET'
    }
  });
  const allowOrigin = cors.headers.get('access-control-allow-origin');
  expect(cors.status === 200 || cors.status === 204, 'CORS preflight responds', `status=${cors.status}`);
  expect(allowOrigin === 'http://localhost:5173', 'CORS allows frontend origin', `allow-origin=${allowOrigin}`);

  const loginAdmin = await request('/auth/login', {
    method: 'POST',
    body: { email: 'admin@brownpos.com', password: 'admin123' }
  });
  expect(loginAdmin.status === 200 && loginAdmin.data?.token, 'Admin login', `status=${loginAdmin.status}`);
  adminToken = loginAdmin.data.token;
  adminUser = loginAdmin.data.user;

  const meAdmin = await request('/auth/me', { token: adminToken });
  expect(meAdmin.status === 200 && meAdmin.data?.role === 'ADMIN', 'Admin /auth/me', `status=${meAdmin.status}`);

  const loginCashier = await request('/auth/login', {
    method: 'POST',
    body: { email: 'cashier@brownpos.com', password: 'cashier123' }
  });
  expect(loginCashier.status === 200 && loginCashier.data?.token, 'Cashier login', `status=${loginCashier.status}`);
  cashierToken = loginCashier.data.token;
  cashierUser = loginCashier.data.user;

  const meCashier = await request('/auth/me', { token: cashierToken });
  expect(meCashier.status === 200 && meCashier.data?.role === 'CASHIER', 'Cashier /auth/me', `status=${meCashier.status}`);

  const dashboardSummary = await request('/dashboard/summary', { token: adminToken });
  expect(dashboardSummary.status === 200, 'Dashboard summary API', `status=${dashboardSummary.status}`);

  const dashboardAnalytics = await request('/dashboard/analytics', { token: adminToken });
  expect(dashboardAnalytics.status === 200, 'Dashboard analytics API', `status=${dashboardAnalytics.status}`);

  const createCategory = await request('/categories', {
    method: 'POST',
    token: adminToken,
    body: {
      name: `QA Category ${suffix}`,
      description: 'QA automation category',
      status: 'ACTIVE'
    }
  });
  expect(createCategory.status === 201 || createCategory.status === 200, 'Create category', `status=${createCategory.status}`);
  qaCategory = createCategory.data;

  const updateCategory = await request(`/categories/${qaCategory.id}`, {
    method: 'PUT',
    token: adminToken,
    body: {
      name: `QA Category ${suffix} Updated`,
      description: 'QA automation category updated',
      status: 'INACTIVE'
    }
  });
  expect(updateCategory.status === 200, 'Update category', `status=${updateCategory.status}`);

  const createProduct = await request('/products', {
    method: 'POST',
    token: adminToken,
    body: {
      name: `QA Product ${suffix}`,
      categoryId: qaCategory.id,
      price: 10,
      costPrice: 5,
      stockQuantity: 20,
      reorderLevel: 10,
      sku: `QA-${suffix}`,
      status: 'ACTIVE'
    }
  });
  expect(createProduct.status === 201 || createProduct.status === 200, 'Create product', `status=${createProduct.status}`);
  qaProduct = createProduct.data;

  const updateProduct = await request(`/products/${qaProduct.id}`, {
    method: 'PUT',
    token: adminToken,
    body: {
      name: `QA Product ${suffix} Updated`,
      categoryId: qaCategory.id,
      price: 12,
      costPrice: 6,
      stockQuantity: 20,
      reorderLevel: 9,
      sku: `QA-${suffix}`,
      status: 'ACTIVE'
    }
  });
  expect(updateProduct.status === 200, 'Update product', `status=${updateProduct.status}`);

  const productSearch = await request(`/products?page=0&size=20&keyword=QA-${suffix}`, { token: adminToken });
  const productSearchContent = Array.isArray(productSearch.data) ? productSearch.data : productSearch.data?.content || [];
  expect(productSearch.status === 200 && productSearchContent.some((p) => p.id === qaProduct.id), 'Search product', `status=${productSearch.status}`);

  const productFilterCategory = await request(`/products?page=0&size=20&categoryId=${qaCategory.id}`, { token: adminToken });
  expect(productFilterCategory.status === 200, 'Filter product by category', `status=${productFilterCategory.status}`);

  const productFilterStatus = await request('/products?page=0&size=20&status=ACTIVE', { token: adminToken });
  expect(productFilterStatus.status === 200, 'Filter product by status', `status=${productFilterStatus.status}`);

  const lowStock = await request('/products/low-stock?threshold=25', { token: adminToken });
  const lowStockList = Array.isArray(lowStock.data) ? lowStock.data : lowStock.data?.content || [];
  expect(lowStock.status === 200 && lowStockList.some((p) => p.id === qaProduct.id), 'Low stock endpoint', `status=${lowStock.status}`);

  const createCustomerWithEmail = await request('/customers', {
    method: 'POST',
    token: adminToken,
    body: {
      name: `QA Customer Email ${suffix}`,
      phone: '012345678',
      email: `qa.${suffix}@example.com`,
      address: 'QA Address',
      active: true
    }
  });
  expect(createCustomerWithEmail.status === 201 || createCustomerWithEmail.status === 200, 'Create customer with email', `status=${createCustomerWithEmail.status}`);
  qaCustomerWithEmail = createCustomerWithEmail.data;

  const createCustomerNoEmail = await request('/customers', {
    method: 'POST',
    token: adminToken,
    body: {
      name: `QA Customer No Email ${suffix}`,
      phone: '098765432',
      email: null,
      address: 'QA Address 2',
      active: true
    }
  });
  expect(createCustomerNoEmail.status === 201 || createCustomerNoEmail.status === 200, 'Create customer without email', `status=${createCustomerNoEmail.status}`);
  qaCustomerNoEmail = createCustomerNoEmail.data;
  expect(qaCustomerNoEmail.email == null, 'Customer email null handling', `email=${qaCustomerNoEmail.email}`);

  const updateCustomer = await request(`/customers/${qaCustomerNoEmail.id}`, {
    method: 'PUT',
    token: adminToken,
    body: {
      name: `QA Customer No Email ${suffix} Updated`,
      phone: '011111111',
      email: null,
      address: 'QA Address Updated',
      active: true
    }
  });
  expect(updateCustomer.status === 200, 'Update customer', `status=${updateCustomer.status}`);

  const searchCustomer = await request(`/customers?page=0&size=20&keyword=${suffix}`, { token: adminToken });
  const customerSearchContent = Array.isArray(searchCustomer.data) ? searchCustomer.data : searchCustomer.data?.content || [];
  expect(searchCustomer.status === 200 && customerSearchContent.some((c) => c.id === qaCustomerWithEmail.id), 'Search customer', `status=${searchCustomer.status}`);

  const currentSessionRes = await request('/cash-sessions/current', { token: adminToken });
  if (currentSessionRes.status === 200 && currentSessionRes.data?.id) {
    currentSession = currentSessionRes.data;
    addCheck('Current cash session already open', true, `sessionId=${currentSession.id}`);
  } else {
    const openSession = await request('/cash-sessions/open', {
      method: 'POST',
      token: adminToken,
      body: { openingAmount: 100, openingNote: `QA open ${suffix}` }
    });
    expect(openSession.status === 200, 'Open cash session', `status=${openSession.status}`);
    currentSession = openSession.data;
  }

  const openAgain = await request('/cash-sessions/open', {
    method: 'POST',
    token: adminToken,
    body: { openingAmount: 50, openingNote: `QA duplicate open ${suffix}` }
  });
  expect(openAgain.status >= 400, 'Prevent opening second cash session', `status=${openAgain.status}`);

  const sessionsHistory = await request('/cash-sessions?page=0&size=20', { token: adminToken });
  const sessionsContent = Array.isArray(sessionsHistory.data) ? sessionsHistory.data : sessionsHistory.data?.content || [];
  expect(sessionsHistory.status === 200 && sessionsContent.length >= 1, 'Cash sessions history', `status=${sessionsHistory.status}`);

  const cashIn = await request('/cash-movements', {
    method: 'POST',
    token: adminToken,
    body: {
      cashSessionId: currentSession.id,
      movementType: 'CASH_IN',
      amount: 15,
      description: `QA cash in ${suffix}`
    }
  });
  expect(cashIn.status === 201 || cashIn.status === 200, 'Create CASH_IN movement', `status=${cashIn.status}`);

  const cashOut = await request('/cash-movements', {
    method: 'POST',
    token: adminToken,
    body: {
      cashSessionId: currentSession.id,
      movementType: 'CASH_OUT',
      amount: 5,
      description: `QA cash out ${suffix}`
    }
  });
  expect(cashOut.status === 201 || cashOut.status === 200, 'Create CASH_OUT movement', `status=${cashOut.status}`);

  const internalTypeAttempt = await request('/cash-movements', {
    method: 'POST',
    token: adminToken,
    body: {
      cashSessionId: currentSession.id,
      movementType: 'OPENING_FLOAT',
      amount: 1,
      description: `QA invalid type ${suffix}`
    }
  });
  expect(internalTypeAttempt.status >= 400, 'Reject internal cash movement type', `status=${internalTypeAttempt.status}`);

  const cashMovementsList = await request('/cash-movements?page=0&size=20&type=CASH_IN', { token: adminToken });
  expect(cashMovementsList.status === 200, 'Cash movements list/filter', `status=${cashMovementsList.status}`);

  const checkoutVoidRes = await request('/sales/checkout', {
    method: 'POST',
    token: adminToken,
    body: {
      customerId: qaCustomerWithEmail.id,
      cashSessionId: currentSession.id,
      items: [{ productId: qaProduct.id, quantity: 1 }],
      taxRate: 0,
      discount: 0,
      payments: [
        {
          paymentMethod: 'CASH',
          amount: 12,
          receivedAmount: 20,
          changeAmount: 8,
          note: `QA cash payment ${suffix}`
        }
      ]
    }
  });
  expect(checkoutVoidRes.status === 201 || checkoutVoidRes.status === 200, 'Checkout sale (cash)', `status=${checkoutVoidRes.status}`);
  saleForVoid = checkoutVoidRes.data;

  const checkoutRefundRes = await request('/sales/checkout', {
    method: 'POST',
    token: adminToken,
    body: {
      customerId: qaCustomerWithEmail.id,
      cashSessionId: currentSession.id,
      items: [{ productId: qaProduct.id, quantity: 2 }],
      taxRate: 0,
      discount: 0,
      payments: [
        {
          paymentMethod: 'ABA_QR',
          amount: 14,
          receivedAmount: null,
          changeAmount: 0,
          transactionReference: `QA-ABA-${suffix}`,
          note: 'QA split 1'
        },
        {
          paymentMethod: 'CASH',
          amount: 10,
          receivedAmount: 10,
          changeAmount: 0,
          note: 'QA split 2'
        }
      ]
    }
  });
  expect(checkoutRefundRes.status === 201 || checkoutRefundRes.status === 200, 'Checkout sale (split payment)', `status=${checkoutRefundRes.status}`);
  saleForRefund = checkoutRefundRes.data;

  expect(Array.isArray(saleForRefund.paymentTransactions) && saleForRefund.paymentTransactions.length >= 2, 'Split payment transactions in checkout response', 'paymentTransactions present');

  const salesList = await request('/sales?page=0&size=20', { token: adminToken });
  const salesContent = Array.isArray(salesList.data) ? salesList.data : salesList.data?.content || [];
  expect(salesList.status === 200 && salesContent.length >= 1, 'Sales history list', `status=${salesList.status}`);

  const salesFilterPayment = await request('/sales?page=0&size=20&paymentMethod=CASH', { token: adminToken });
  expect(salesFilterPayment.status === 200, 'Sales filter payment method', `status=${salesFilterPayment.status}`);

  const salesFilterStatus = await request('/sales?page=0&size=20&status=COMPLETED', { token: adminToken });
  expect(salesFilterStatus.status === 200, 'Sales filter status', `status=${salesFilterStatus.status}`);

  const saleDetail = await request(`/sales/${saleForRefund.id}`, { token: adminToken });
  expect(saleDetail.status === 200 && Array.isArray(saleDetail.data?.paymentTransactions), 'Sale details with paymentTransactions', `status=${saleDetail.status}`);

  const voidWithoutReason = await request(`/sales/${saleForVoid.id}/void`, {
    method: 'POST',
    token: adminToken,
    body: { reason: '', returnStock: true }
  });
  expect(voidWithoutReason.status >= 400, 'Void validation (reason required)', `status=${voidWithoutReason.status}`);

  const voidWithReason = await request(`/sales/${saleForVoid.id}/void`, {
    method: 'POST',
    token: adminToken,
    body: { reason: `QA void ${suffix}`, returnStock: true }
  });
  expect(voidWithReason.status === 200 && String(voidWithReason.data?.status || '').toUpperCase() === 'VOIDED', 'Void sale success', `status=${voidWithReason.status}`);

  const refundWithoutReason = await request(`/sales/${saleForRefund.id}/refund`, {
    method: 'POST',
    token: adminToken,
    body: { reason: '', items: [] }
  });
  expect(refundWithoutReason.status >= 400, 'Refund validation (reason/items required)', `status=${refundWithoutReason.status}`);

  const saleBeforeRefund = await request(`/sales/${saleForRefund.id}`, { token: adminToken });
  const firstSaleItem = saleBeforeRefund.data?.items?.[0];
  expect(Boolean(firstSaleItem?.id), 'Sale item exists for refund test', `saleId=${saleForRefund.id}`);

  const refundPartial = await request(`/sales/${saleForRefund.id}/refund`, {
    method: 'POST',
    token: adminToken,
    body: {
      reason: `QA partial refund ${suffix}`,
      items: [{ saleItemId: firstSaleItem.id, quantity: 1, returnToStock: true }]
    }
  });
  expect(refundPartial.status === 200, 'Partial refund success', `status=${refundPartial.status}`);

  const saleAfterPartial = await request(`/sales/${saleForRefund.id}`, { token: adminToken });
  const saleStatusAfterPartial = String(saleAfterPartial.data?.status || '').toUpperCase();
  expect(['PARTIALLY_REFUNDED', 'REFUNDED'].includes(saleStatusAfterPartial), 'Sale status after partial refund', `status=${saleStatusAfterPartial}`);

  const refundableItemAfterPartial = saleAfterPartial.data?.items?.find((x) => x.id === firstSaleItem.id);
  const remainingQty = Math.max(Number(refundableItemAfterPartial?.quantity || 0) - Number(refundableItemAfterPartial?.refundedQuantity || 0), 0);
  if (remainingQty > 0) {
    const refundFinal = await request(`/sales/${saleForRefund.id}/refund`, {
      method: 'POST',
      token: adminToken,
      body: {
        reason: `QA final refund ${suffix}`,
        items: [{ saleItemId: firstSaleItem.id, quantity: remainingQty, returnToStock: true }]
      }
    });
    expect(refundFinal.status === 200, 'Final refund success', `status=${refundFinal.status}`);
  }

  const saleAfterFull = await request(`/sales/${saleForRefund.id}`, { token: adminToken });
  expect(['REFUNDED', 'PARTIALLY_REFUNDED'].includes(String(saleAfterFull.data?.status || '').toUpperCase()), 'Sale status after refunds', `status=${saleAfterFull.data?.status}`);

  const productBeforeAdj = await request(`/products/${qaProduct.id}`, { token: adminToken });
  const stockBeforeAdj = Number(productBeforeAdj.data?.stockQuantity || 0);

  const inventoryAdjustment = await request('/inventory/adjustments', {
    method: 'POST',
    token: adminToken,
    body: {
      productId: qaProduct.id,
      adjustmentType: 'IN',
      quantity: 3,
      reason: `QA inventory adjustment ${suffix}`
    }
  });
  expect(inventoryAdjustment.status === 200, 'Inventory adjustment success', `status=${inventoryAdjustment.status}`);

  const productAfterAdj = await request(`/products/${qaProduct.id}`, { token: adminToken });
  const stockAfterAdj = Number(productAfterAdj.data?.stockQuantity || 0);
  expect(stockAfterAdj >= stockBeforeAdj + 3, 'Inventory stock updated after adjustment', `before=${stockBeforeAdj}, after=${stockAfterAdj}`);

  const inventoryMovements = await request(`/inventory/movements?page=0&size=20&productId=${qaProduct.id}`, { token: adminToken });
  const movementContent = Array.isArray(inventoryMovements.data) ? inventoryMovements.data : inventoryMovements.data?.content || [];
  expect(inventoryMovements.status === 200 && movementContent.length >= 1, 'Inventory movements list/filter', `status=${inventoryMovements.status}`);

  const auditLogs = await request('/audit-logs?page=0&size=20', { token: adminToken });
  const auditContent = Array.isArray(auditLogs.data) ? auditLogs.data : auditLogs.data?.content || [];
  expect(auditLogs.status === 200 && auditContent.length >= 1, 'Audit logs list', `status=${auditLogs.status}`);

  const auditFilterAction = await request('/audit-logs?page=0&size=20&action=SALE_CREATE', { token: adminToken });
  expect(auditFilterAction.status === 200, 'Audit logs action filter', `status=${auditFilterAction.status}`);

  const auditFilterEntity = await request('/audit-logs?page=0&size=20&entityType=SALE', { token: adminToken });
  expect(auditFilterEntity.status === 200, 'Audit logs entity filter', `status=${auditFilterEntity.status}`);

  const settingsGet = await request('/store-settings', { token: adminToken });
  expect(settingsGet.status === 200, 'Store settings load', `status=${settingsGet.status}`);
  storeSettingsOriginal = settingsGet.data;

  const settingsUpdatePayload = {
    shopName: `${settingsGet.data?.shopName || 'BrownPOS'} QA ${suffix}`,
    phone: settingsGet.data?.phone || null,
    address: settingsGet.data?.address || null,
    taxRate: Number(settingsGet.data?.taxRate || 0),
    receiptFooterMessage: `${settingsGet.data?.receiptFooterMessage || 'Thank you'} QA`,
    currency: settingsGet.data?.currency || 'USD',
    logoUrl: settingsGet.data?.logoUrl || null
  };
  const settingsUpdate = await request('/store-settings', {
    method: 'PUT',
    token: adminToken,
    body: settingsUpdatePayload
  });
  expect(settingsUpdate.status === 200, 'Store settings save', `status=${settingsUpdate.status}`);

  const settingsReload = await request('/store-settings', { token: adminToken });
  expect(settingsReload.status === 200 && settingsReload.data?.shopName === settingsUpdatePayload.shopName, 'Store settings persist after reload', `status=${settingsReload.status}`);

  const cashierAuditForbidden = await request('/audit-logs?page=0&size=20', { token: cashierToken });
  expect(cashierAuditForbidden.status === 403, 'Cashier blocked from audit logs API', `status=${cashierAuditForbidden.status}`);

  const cashierSettingsForbidden = await request('/store-settings', { token: cashierToken });
  expect(cashierSettingsForbidden.status === 403, 'Cashier blocked from store settings API', `status=${cashierSettingsForbidden.status}`);

  const cashierSales = await request('/sales?page=0&size=20', { token: cashierToken });
  expect(cashierSales.status === 200, 'Cashier sales list access', `status=${cashierSales.status}`);

  const cashierCashSessions = await request('/cash-sessions?page=0&size=20', { token: cashierToken });
  expect(cashierCashSessions.status === 200, 'Cashier cash sessions access', `status=${cashierCashSessions.status}`);

  report.artifacts = {
    adminUser,
    cashierUser,
    qaCategoryId: qaCategory?.id,
    qaProductId: qaProduct?.id,
    qaCustomerWithEmailId: qaCustomerWithEmail?.id,
    qaCustomerNoEmailId: qaCustomerNoEmail?.id,
    currentSessionId: currentSession?.id,
    saleForVoidId: saleForVoid?.id,
    saleForRefundId: saleForRefund?.id
  };
} catch (error) {
  report.errors.push(toMsg(error));
}

try {
  if (storeSettingsOriginal && adminToken) {
    await request('/store-settings', {
      method: 'PUT',
      token: adminToken,
      body: {
        shopName: storeSettingsOriginal.shopName || 'BrownPOS',
        phone: storeSettingsOriginal.phone || null,
        address: storeSettingsOriginal.address || null,
        taxRate: Number(storeSettingsOriginal.taxRate || 0),
        receiptFooterMessage: storeSettingsOriginal.receiptFooterMessage || null,
        currency: storeSettingsOriginal.currency || 'USD',
        logoUrl: storeSettingsOriginal.logoUrl || null
      }
    });
    addCheck('Restore store settings after test', true);
  }
} catch (restoreError) {
  addCheck('Restore store settings after test', false, toMsg(restoreError));
}

try {
  if (qaCustomerWithEmail?.id && adminToken) {
    await request(`/customers/${qaCustomerWithEmail.id}`, { method: 'DELETE', token: adminToken });
  }
  if (qaCustomerNoEmail?.id && adminToken) {
    await request(`/customers/${qaCustomerNoEmail.id}`, { method: 'DELETE', token: adminToken });
  }
  if (qaProduct?.id && adminToken) {
    await request(`/products/${qaProduct.id}`, { method: 'DELETE', token: adminToken });
  }
  if (qaCategory?.id && adminToken) {
    await request(`/categories/${qaCategory.id}`, { method: 'DELETE', token: adminToken });
  }
  addCheck('Cleanup QA records', true);
} catch (cleanupError) {
  addCheck('Cleanup QA records', false, toMsg(cleanupError));
}

report.passed = report.checks.filter((x) => x.pass).length;
report.failed = report.checks.filter((x) => !x.pass).length;
report.finishedAt = new Date().toISOString();

console.log(JSON.stringify(report, null, 2));
if (report.failed > 0 || report.errors.length > 0) {
  process.exit(1);
}
