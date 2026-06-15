# BrownPOS API Documentation (Version 2 Contract)

Base URL: `http://localhost:8080/api`

This document defines the **v2 backend API contract**.
It keeps existing MVP APIs and adds professional POS features (split payments, refunds, cash sessions, inventory logs, and pagination/filtering).

## Authentication

Most APIs require JWT token:

`Authorization: Bearer <your_token>`

## Common Response Patterns

### 1) Success (single object)
```json
{
  "id": 1,
  "name": "Example"
}
```

### 2) Success (paginated)
```json
{
  "content": [],
  "page": 0,
  "size": 20,
  "totalElements": 0,
  "totalPages": 0,
  "last": true
}
```

### 3) Error
```json
{
  "timestamp": "2026-05-27T09:10:11",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation error",
  "path": "/api/sales/checkout"
}
```

---

## 1) Auth APIs

### POST `/auth/login`
Login and get JWT token.

Request:
```json
{
  "email": "admin@brownpos.com",
  "password": "admin123"
}
```

Response `200 OK`:
```json
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "user": {
    "id": 1,
    "name": "System Admin",
    "email": "admin@brownpos.com",
    "role": "ADMIN"
  }
}
```

### GET `/auth/me` (Protected)
Get profile of currently logged-in user.

Response `200 OK`:
```json
{
  "id": 1,
  "name": "System Admin",
  "email": "admin@brownpos.com",
  "role": "ADMIN"
}
```

### POST `/auth/register` (ADMIN only)
Create user account.

Request:
```json
{
  "name": "Cashier 2",
  "email": "cashier2@brownpos.com",
  "password": "cashier123",
  "role": "CASHIER"
}
```

Response: `201 Created`

---

## 2) Dashboard APIs

### GET `/dashboard/summary`
MVP summary (kept for compatibility):
- total sales today
- total orders today
- total products
- low stock products
- recent sales

### GET `/dashboard/analytics?from=&to=`
Detailed analytics for v2 dashboards (new):
- gross sales
- net sales
- refund total
- void count
- payment method breakdown
- best-selling products

---

## 3) Category APIs

### GET `/categories`
Get all categories.

### GET `/categories/{id}`
Get category by id.

### POST `/categories` (ADMIN only)
Create category.

### PUT `/categories/{id}` (ADMIN only)
Update category.

### DELETE `/categories/{id}` (ADMIN only)
Delete category.

---

## 4) Product APIs

### GET `/products?page=&size=&keyword=&categoryId=&status=`
Server-side pagination and filtering (v2).

Query params:
- `page` (default: `0`)
- `size` (default: `20`)
- `keyword` (name/SKU search)
- `categoryId`
- `status` (`ACTIVE`, `INACTIVE`)

Response `200 OK`: paginated object.

### GET `/products` (Legacy mode)
If `page` and `size` are omitted, backend may return full list for backward compatibility (deprecated).

### GET `/products/{id}`
Get product by id.

### GET `/products/low-stock?threshold=`
Low-stock products list.

### POST `/products` (ADMIN only)
Create product.

### PUT `/products/{id}` (ADMIN only)
Update product.

### DELETE `/products/{id}` (ADMIN only)
Delete product.

---

## 5) Customer APIs

### GET `/customers?page=&size=&keyword=`
Server-side pagination and filtering (v2).

Query params:
- `page` (default: `0`)
- `size` (default: `20`)
- `keyword` (name/phone/email search)

Response `200 OK`: paginated object.

### GET `/customers` (Legacy mode)
If `page` and `size` are omitted, backend may return full list for backward compatibility (deprecated).

### GET `/customers/{id}`
Get customer by id.

### POST `/customers`
Create customer.

### PUT `/customers/{id}`
Update customer.

### DELETE `/customers/{id}` (ADMIN only)
Delete customer.

---

## 6) Sales APIs

### POST `/sales/checkout`
Create sale transaction safely.

Supports **split payments** (v2) and legacy single payment mode.

#### Request (v2 split payment)
```json
{
  "customerId": 1,
  "cashSessionId": 3,
  "items": [
    { "productId": 1, "quantity": 2 },
    { "productId": 2, "quantity": 1 }
  ],
  "taxRate": 7,
  "discount": 1.5,
  "note": "Customer used voucher",
  "payments": [
    {
      "paymentMethod": "CASH",
      "amount": 5.00,
      "receivedAmount": 10.00,
      "changeAmount": 5.00,
      "transactionReference": null,
      "note": "Cash part"
    },
    {
      "paymentMethod": "ABA_QR",
      "amount": 8.40,
      "receivedAmount": null,
      "changeAmount": 0.00,
      "transactionReference": "ABA-20260527-XYZ",
      "note": "QR transfer"
    }
  ]
}
```

#### Legacy request (still accepted)
```json
{
  "customerId": 1,
  "items": [
    { "productId": 1, "quantity": 2 }
  ],
  "taxRate": 7,
  "discount": 0,
  "paymentMethod": "CASH"
}
```

Response: `201 Created`

#### Current manual ABA payment (demo mode)

Manual ABA QR payment is supported for demo and learning without real ABA API credentials.

Checkout payment line example:
```json
{
  "paymentMethod": "ABA_QR",
  "amount": 10.00,
  "provider": "ABA",
  "referenceNumber": "ABA-DEMO-0001",
  "paymentStatus": "PAID",
  "confirmed": true
}
```

Validation rules:
- `ABA_QR` requires `referenceNumber`
- `ABA_QR` requires `confirmed = true`
- `provider` defaults to `ABA` if missing
- `paymentStatus` becomes `PAID` after confirmation

#### ABA PayWay Sandbox payment line (experimental/internal)

ABA PayWay Dynamic QR is not exposed in the POS UI for deployment while `403 Wrong Hash` is pending ABA support confirmation. The backend fields below are retained for future internal testing.

```json
{
  "paymentMethod": "ABA_QR",
  "amount": 10.00,
  "provider": "ABA",
  "referenceNumber": "SALE-20260529-000001",
  "externalTransactionId": "ABA-TRX-123456789",
  "paymentStatus": "PAID",
  "confirmed": true
}
```

Sandbox checkout behavior:
- frontend does not expose this flow in the deployed POS UI
- internal testing can generate QR via backend endpoint
- internal testing can poll backend status endpoint
- `referenceNumber` should keep local merchant reference (`merchant_ref_no`)
- `externalTransactionId` should keep ABA transaction ID (`tran_id`)
- backend verifies payment status before accepting checkout as `PAID`
- checkout rejects pending sandbox transactions with clear error

### GET `/sales?page=&size=&from=&to=&cashierId=&paymentMethod=&status=`
Server-side pagination and filtering (v2).

Query params:
- `page` (default: `0`)
- `size` (default: `20`)
- `from` (ISO date-time)
- `to` (ISO date-time)
- `cashierId`
- `paymentMethod`
- `status` (`COMPLETED`, `VOIDED`, `PARTIALLY_REFUNDED`, `REFUNDED`)

Response `200 OK`: paginated object.

### GET `/sales` (Legacy mode)
If `page` and `size` are omitted, backend may return full list for backward compatibility (deprecated).

### GET `/sales/{id}`
Get sale details including sale items and payment transactions.

### POST `/sales/{id}/void`
Void a sale.

Request:
```json
{
  "reason": "Cashier entered wrong quantity",
  "returnStock": true
}
```

Response:
- updates sale status to `VOIDED`
- creates audit log
- creates inventory movement (if stock returned)

### POST `/sales/{id}/refund`
Create refund (partial or full).

Request:
```json
{
  "reason": "Customer returned damaged item",
  "items": [
    {
      "saleItemId": 21,
      "quantity": 1,
      "returnToStock": true
    }
  ]
}
```

Response:
- creates `refunds` and `refund_items`
- updates sale status to `PARTIALLY_REFUNDED` or `REFUNDED`
- creates inventory movement for returned stock
- creates audit log

---

## 7) Inventory APIs

### GET `/inventory/movements?page=&size=&productId=&type=&from=&to=`
Paginated stock movement logs.

Query params:
- `page` (default: `0`)
- `size` (default: `20`)
- `productId`
- `type` (`SALE`, `REFUND`, `VOID_RESTORE`, `ADJUSTMENT`, `PURCHASE`, etc.)
- `from` (ISO date-time)
- `to` (ISO date-time)

### POST `/inventory/adjustments` (ADMIN only)
Manual stock adjustment endpoint (v2).

---

## 8) Cash Session APIs

### POST `/cash-sessions/open`
Open cashier session.

Request:
```json
{
  "openingAmount": 100.00,
  "openingNote": "Start of morning shift"
}
```

### POST `/cash-sessions/{id}/close`
Close cashier session and calculate differences.

Request:
```json
{
  "closingAmount": 870.50,
  "closingNote": "Drawer balanced"
}
```

### GET `/cash-sessions/current`
Current open session for logged-in cashier.

### GET `/cash-sessions?page=&size=&cashierId=&status=&from=&to=`
List sessions with filtering.

---

## 9) Cash Movement APIs

### GET `/cash-movements?page=&size=&cashSessionId=&type=&from=&to=`
List drawer cash movement records.

### POST `/cash-movements`
Create manual cash in/out record (ADMIN or MANAGER role if introduced).

Allowed manual `movementType` values:
- `CASH_IN`
- `CASH_OUT`
- `REFUND`
- `ADJUSTMENT`

Internal movement types (for example `OPENING_FLOAT`, `SALE_CASH_IN`) are system-managed and are rejected from this endpoint.

---

## 10) Audit Log APIs

### GET `/audit-logs?page=&size=&userId=&action=&entityType=&from=&to=` (ADMIN only)
List audit logs with filters.

Examples of logged actions:
- Login success
- Product create/update/delete
- Sale checkout
- Sale void
- Refund create
- Cash session open/close
- Stock adjustment

---

## 11) Store Settings APIs

### GET `/store-settings` (ADMIN only)
Get all settings.

### PUT `/store-settings` (ADMIN only)
Update multiple settings at once (full settings form use case).

Example request:
```json
{
  "shopName": "BrownPOS Cafe",
  "phone": "012345678",
  "address": "Street 2004",
  "taxRate": 7.0,
  "receiptFooterMessage": "Thank you for your purchase!",
  "currency": "USD",
  "logoUrl": "https://example.com/logo.png"
}
```

### PUT `/store-settings/{key}` (ADMIN only)
Update one setting value by key.

Validation:
- `key` must not be blank
- `settingValue` must not be null
- unknown key returns clean `400 Bad Request`

Example request:
```json
{
  "settingValue": "BrownPOS HQ Branch"
}
```

Example keys:
- `STORE_NAME`
- `STORE_PHONE`
- `STORE_ADDRESS`
- `DEFAULT_TAX_RATE`
- `RECEIPT_FOOTER_MESSAGE`
- `CURRENCY_CODE`
- `LOGO_URL`

---

## 12) ABA PayWay Sandbox Integration

Sandbox endpoints are experimental/internal backend integrations retained for future testing. They are not exposed in the deployed POS UI while ABA PayWay Dynamic QR is pending hash rule confirmation from ABA support.

If credentials are missing, these endpoints return:

`ABA PayWay sandbox credentials are not configured.`

### POST `/api/payments/aba/create-qr`

Create a sandbox QR payment session.
`callbackUrl` is required unless backend `ABA_PAYWAY_CALLBACK_URL` is configured.

Request:
```json
{
  "saleDraftId": null,
  "orderNumber": "SALE-20260529-000001",
  "merchantRefNo": "SALE-20260529-000001",
  "amount": 10.00,
  "currency": "USD",
  "description": "BrownPOS Sale",
  "customerName": "Walk-in Customer",
  "callbackUrl": "https://example.com/callback",
  "returnDeeplink": "abamobilebank://...",
  "customFields": "{\"channel\":\"pos\"}",
  "payout": null,
  "qrImageTemplate": "template3_color"
}
```

Response:
```json
{
  "success": true,
  "mode": "sandbox",
  "message": "Success.",
  "provider": "ABA",
  "transactionId": "ABA-TRX-123456789",
  "merchantRefNo": "SALE-20260529-000001",
  "qrText": "....",
  "qrImageUrl": null,
  "amount": 10.00,
  "currency": "USD",
  "paymentStatus": "PENDING",
  "expiresAt": "2026-05-29T12:00:00"
}
```

### GET `/api/payments/aba/{transactionId}/status`

Check transaction status from sandbox.
`{transactionId}` can be ABA `tran_id` or local `merchant_ref_no` when mapping exists.

Response:
```json
{
  "success": true,
  "mode": "sandbox",
  "provider": "ABA",
  "transactionId": "ABA-TRX-123456789",
  "merchantRefNo": "SALE-20260529-000001",
  "paymentStatus": "PAID",
  "amount": 10.00,
  "currency": "USD",
  "paidAt": "2026-05-29T12:01:00",
  "verifiedAt": "2026-05-29T12:01:03",
  "paid": true
}
```

### POST `/api/payments/aba/callback`

Webhook endpoint for PayWay callback payload.

Notes:
- strict mode (`ABA_PAYWAY_STRICT_CALLBACK_SIGNATURE=true`) requires header `X-PAYWAY-HMAC-SHA512`
- set `ABA_PAYWAY_STRICT_CALLBACK_SIGNATURE=false` only for local mock/demo callback testing
- missing/invalid callback signature is rejected (`401 Unauthorized`)
- callback is processed only after signature verification passes
- callback supports `merchant_ref_no` and `tran_id` reconciliation
- callback payload can update matching payment transaction status by ABA transaction ID or merchant reference
- secrets and keys are never returned in API responses

Security reminders:
- do not put merchant credentials in frontend
- do not commit secrets to repository
- never commit real ABA environment values
- use sandbox credentials first; production requires ABA approval
- backend env vars:
  - `ABA_PAYWAY_MODE`
  - `ABA_PAYWAY_MERCHANT_ID`
  - `ABA_PAYWAY_PUBLIC_KEY`
  - `ABA_PAYWAY_RSA_PUBLIC_KEY`
  - `ABA_PAYWAY_RSA_PRIVATE_KEY`
  - `ABA_PAYWAY_API_URL`
  - `ABA_PAYWAY_CALLBACK_URL`
  - `ABA_PAYWAY_RETURN_DEEPLINK`
  - `ABA_PAYWAY_QR_IMAGE_TEMPLATE`
  - `ABA_PAYWAY_QR_LIFETIME`
  - `ABA_PAYWAY_QR_REQUEST_MODE`
  - `ABA_PAYWAY_QR_NULL_HASH_MODE`
  - `ABA_PAYWAY_STRICT_CALLBACK_SIGNATURE`
  - `ABA_PAYWAY_ALLOW_LEGACY_STATUS_FALLBACK`

Status normalization (backend):
- `"00"`, `"PAID"`, `"SUCCESS"`, `"APPROVED"` => `PAID`
- `"PENDING"`, `"PROCESSING"` => `PENDING`
- `"FAILED"`, `"DECLINED"` => `FAILED`
- `"EXPIRED"` => `EXPIRED`
- `"CANCELLED"` => `CANCELLED`
- unknown values never auto-map to `PAID`

---

## Status/Enum Suggestions

### Sale Status
- `COMPLETED`
- `VOIDED`
- `PARTIALLY_REFUNDED`
- `REFUNDED`

### Refund Status
- `COMPLETED`
- `PARTIAL`
- `CANCELLED`

### Cash Session Status
- `OPEN`
- `CLOSED`

### Payment Transaction Status
- `PENDING`
- `SUCCESS`
- `FAILED`
- `VOIDED`

### Payment Status
- `PAID`
- `PENDING`
- `FAILED`
- `EXPIRED`
- `CANCELLED`

---

## Backward Compatibility Notes

1. Existing endpoint paths remain the same where possible.
2. Existing checkout payload with `paymentMethod` is still accepted.
3. New split payment mode uses `payments[]` and is recommended.
4. Legacy non-paginated list responses may remain temporarily, but paginated responses are the v2 target.
