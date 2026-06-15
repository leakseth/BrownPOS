# BrownPOS Project Explanation

## 1. What is BrownPOS?

BrownPOS is a full-stack Point of Sale system for cafes and small shops.  
It handles sales, payments, stock updates, receipts, and cashier session tracking in one system.

## 2. Why I Built It

I built BrownPOS to learn and practice full-stack development, especially Java Spring Boot backend development with a real business workflow instead of simple CRUD screens.

## 3. Problem It Solves

Small shops need to manage:
- products
- sales
- payments
- stock
- receipts
- cash sessions
- refunds
- audit logs

BrownPOS combines these workflows so users can run daily operations in one application.

## 4. System Architecture

### Frontend
- React UI with Tailwind CSS
- Axios for API calls
- React Router for page navigation

### Backend
- Spring Boot REST API
- Spring Security with JWT
- Service-layer business logic

### Database
- MySQL (Laragon-friendly local setup)

Flow:
`Frontend -> REST API -> Service Layer -> Repository Layer -> MySQL`

## 5. Main Modules

- Auth: login and role-based access
- Dashboard: sales overview and analytics
- Product management
- Customer management
- POS checkout
- Payment transactions (single/split)
- Manual ABA payment (demo mode)
- Receipt generation and printing
- Sales history
- Refund and void workflows
- Inventory movements and adjustments
- Cash sessions
- Cash movements
- Audit logs
- Store settings

## 6. Backend Architecture Pattern

BrownPOS follows:
`Controller -> Service -> Repository -> Database`

- **Controller**: handles HTTP requests/responses
- **Service**: business rules and validations
- **Repository**: data access with Spring Data JPA
- **Database**: persistent storage in MySQL

## 7. Database Design (Key Tables)

- `users`
- `products`
- `sales`
- `sale_items`
- `payment_transactions`
- `inventory_movements`
- `cash_sessions`
- `cash_movements`
- `refunds`
- `audit_logs`
- `store_settings`

These tables support real POS behavior including stock movement, payment tracking, and traceable audit records.

## 8. Security Design

- JWT-based authentication
- Role-based authorization (`ADMIN`, `CASHIER`)
- Protected APIs with Spring Security
- Sensitive credentials should live in backend environment variables only

Important note:
- frontend must never store payment secret keys

## 9. What I Learned

- Designing REST APIs for real workflows
- Spring Boot service layering
- JWT authentication/authorization
- MySQL entity relationships
- POS business rules (checkout, refund, void, stock/cash effects)
- Transaction-safe backend logic
- Frontend/backend integration and validation

## 10. ABA Payment

### Why ABA payment is useful

- ABA QR is common in Cambodia.
- It makes BrownPOS more realistic for local shops.
- It improves the POS payment workflow.

### Current deployment status

- Manual ABA QR fallback flow remains supported.
- ABA PayWay Dynamic QR is experimental/internal and not exposed in the POS UI before deployment.
- PayWay Dynamic QR is pending ABA support confirmation of the exact QR hash rule because sandbox requests still return `403 Wrong Hash`.
- Canonical request hash builders are implemented per operation.
- Callback signature verification is strict by default.
- Missing/invalid callback signature is rejected before processing.
- `merchant_ref_no` and `tran_id` are tracked and reconciled.
- Backend status normalization prevents unknown values from being treated as `PAID`.
- Manual ABA checkout requires cashier-entered reference and payment confirmation.

### Security explanation

- Never expose API keys in frontend.
- Store keys in backend environment variables only.
- Verify payment state on backend before checkout.
- Keep strict callback signature verification enabled.
- Use Dynamic QR sandbox only for future internal testing.

### Backend environment variables

```text
ABA_PAYWAY_MODE=sandbox
ABA_PAYWAY_MERCHANT_ID=
ABA_PAYWAY_PUBLIC_KEY=
ABA_PAYWAY_RSA_PUBLIC_KEY=
ABA_PAYWAY_RSA_PRIVATE_KEY=
ABA_PAYWAY_API_URL=
ABA_PAYWAY_CALLBACK_URL=
ABA_PAYWAY_RETURN_DEEPLINK=
ABA_PAYWAY_QR_IMAGE_TEMPLATE=template3_color
ABA_PAYWAY_QR_LIFETIME=6
ABA_PAYWAY_QR_REQUEST_MODE=official-sample
ABA_PAYWAY_QR_NULL_HASH_MODE=empty
ABA_PAYWAY_STRICT_CALLBACK_SIGNATURE=true
ABA_PAYWAY_ALLOW_LEGACY_STATUS_FALLBACK=true
```

Warning: never commit real values.

## 11. Future Improvements

- ABA PayWay Dynamic QR after ABA confirms the QR hash rule and matching credentials
- Barcode scanning workflow
- Flyway migration management
- Reporting module
- Dockerized deployment
- Automated E2E tests (Playwright)
