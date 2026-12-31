# BrownPOS - Full-Stack POS System

BrownPOS is a full-stack Point of Sale (POS) system built with Spring Boot, React, Tailwind CSS, and MySQL.  
It is designed for small shops and cafes that need practical day-to-day sales, inventory, and cashier workflows.

## Main Features

- JWT login and secure session handling
- Role-based access (`ADMIN`, `CASHIER`)
- Dashboard analytics and sales overview
- Product management
- Category management
- Customer management
- POS checkout
- Split payment
- Manual ABA QR payment (demo mode)
- Receipt printing/reprint
- Sales history and sale details
- Void sale
- Refund sale (partial/full)
- Inventory movements
- Inventory adjustments
- Cash sessions (open/close)
- Cash movements
- Audit logs
- Store settings

## Tech Stack

### Backend
- Spring Boot
- Spring Security
- JWT
- Spring Data JPA
- Lombok
- MySQL
- Maven

### Frontend
- React
- Vite
- Tailwind CSS
- Axios
- React Router

### Database
- MySQL (Laragon-friendly setup)

## Architecture

`React Frontend -> REST API -> Spring Boot Backend -> MySQL Database`

## Folder Structure

```text
backend/      # Spring Boot backend
frontend/     # React frontend
database/     # SQL schema + seed scripts
docs/         # Extra docs and assets (optional)
```

## Database Setup (Laragon)

1. Start Laragon.
2. Start MySQL.
3. Open HeidiSQL or phpMyAdmin.
4. Create database `brown_pos_db` if needed.
5. Import `database/schema.sql`.
6. Import `database/data.sql` (optional seed data).

## Run Backend

```bash
cd backend
mvn clean install
mvn spring-boot:run
```

Backend base URL: `http://localhost:8081`  
API base URL: `http://localhost:8081/api`  
Health endpoint: `http://localhost:8081/api/health`

## Run Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend URL: `http://localhost:5173`

## Default Accounts

Admin:
- Email: `admin@brownpos.com`
- Password: `admin123`

Cashier:
- Email: `cashier@brownpos.com`
- Password: `cashier123`

## Demo Flow

A full live demo script is provided in:
- [`DEMO_FLOW.md`](./DEMO_FLOW.md)

## ABA Payment Status

BrownPOS currently supports Manual ABA QR for deployment. Cashiers enter the ABA reference number and confirm the payment notification before checkout.

ABA PayWay Dynamic QR is implemented as an experimental backend integration, but it is not exposed in the POS UI before deployment because PayWay still returns `403 Wrong Hash` pending ABA support confirmation of the exact QR hash rules.

### Backend-Only Credentials

Never put ABA credentials in React/frontend code.

Use backend environment variables:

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

Notes:
- `ABA_PAYWAY_STRICT_CALLBACK_SIGNATURE=true` is recommended for sandbox and production.
- Set `ABA_PAYWAY_STRICT_CALLBACK_SIGNATURE=false` only for local mock/demo callbacks.
- `ABA_PAYWAY_ALLOW_LEGACY_STATUS_FALLBACK=true` is for sandbox compatibility. Re-check this value for production.
- `ABA_PAYWAY_CALLBACK_URL` should be backend-controlled and is required for strict QR callback handling.
- `ABA_PAYWAY_QR_REQUEST_MODE=official-sample` posts the full official QR sample field set; use `minimal` to compare against the previous request shape.
- `ABA_PAYWAY_QR_NULL_HASH_MODE=empty` hashes posted null optional fields as empty strings; use `skip` to omit nulls from the hash while still posting them.
- Dynamic QR settings are retained for future testing only; the deployed POS UI currently exposes Manual ABA QR.

### Security Warning

- Never commit real ABA keys.
- Never log secrets/private keys.
- Keep `.env` out of source control.

## Testing and Verification

Backend:
```bash
cd backend
mvn -DskipTests clean compile
mvn test
```

Frontend:
```bash
cd frontend
npm run build
```

Recommended checks:
- backend health endpoint returns `UP`
- frontend build passes
- login works for admin/cashier
- POS checkout flow works (cash, split, manual ABA)

## Future Improvements

- Flyway database migrations
- ABA PayWay Dynamic QR after ABA confirms the QR hash rule and matching credentials
- Barcode scanner workflow
- Playwright E2E automation
- Reports module
- Supplier and purchase module
- Docker deployment
