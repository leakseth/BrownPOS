# BrownPOS Demo Flow

## 1. Demo Preparation

1. Start Laragon and make sure MySQL is running.
2. Start backend:
   - `cd backend`
   - `mvn spring-boot:run`
3. Start frontend:
   - `cd frontend`
   - `npm run dev`
4. Verify health endpoint: `http://localhost:8080/api/health`
5. Open frontend: `http://localhost:5173`
6. Login as Admin:
   - `admin@brownpos.com`
   - `admin123`

## 2. Presentation Script (Step-by-Step)

1. Login
2. Show Dashboard (live sales, recent sales, payment channels)
3. Show Categories module
4. Show Products module
5. Show Customers module
6. Open Cash Session
7. Go to POS Checkout
8. Add products to cart
9. Select customer (or keep walk-in)
10. Checkout with CASH
11. Print receipt
12. Create another checkout using ABA QR (manual)
13. Enter ABA reference number
14. Confirm "ABA payment received"
15. Print ABA receipt
16. Open Sales History
17. Open Sale Details
18. Demonstrate Void Sale
19. Demonstrate Refund Sale
20. Open Inventory Movements
21. Open Cash Movements
22. Open Audit Logs
23. Open Store Settings and update values

## 3. Demo ABA Payment

1. Go to POS Checkout.
2. Add products to cart.
3. Select payment method `ABA QR Manual`.
4. Enter demo ABA reference number, for example `ABA-DEMO-0001`.
5. Check `I confirm ABA payment was received`.
6. Complete checkout.
7. Show receipt and point out provider/reference/status.
8. Explain ABA PayWay Dynamic QR is a future improvement pending ABA support confirmation of the QR hash rule.

Speaking note:

"BrownPOS currently supports Manual ABA QR for deployment. Cashiers record the ABA reference number and confirm the received payment notification before checkout. ABA PayWay Dynamic QR remains a future improvement pending ABA hash rule confirmation."

## 4. What to Say During Presentation

- "BrownPOS is a full-stack POS application, not only CRUD pages."
- "It includes practical cashier workflows: checkout, split payment, manual ABA QR, receipt printing, refund, and void."
- "Inventory changes are tracked in movement logs, and cash handling is tracked by cash sessions and cash movements."
- "Audit logs give admin visibility for accountability."
- "Role-based access separates admin controls from cashier operations."

## 5. Common Demo Errors and Quick Fixes

### Backend not running
- Symptom: login fails or network errors
- Fix: run backend and re-check `http://localhost:8080/api/health`

### MySQL not started
- Symptom: backend startup fails
- Fix: start MySQL in Laragon and restart backend

### CORS error
- Symptom: browser blocks API calls
- Fix: verify frontend URL is `http://localhost:5173` and backend CORS config is enabled for this origin

### Invalid login
- Symptom: 401 Unauthorized
- Fix: use seeded credentials exactly (admin/cashier)

### Cash session not open
- Symptom: checkout blocked
- Fix: open a cash session in Cash Sessions page first

### Product out of stock
- Symptom: cannot add/increase item in cart
- Fix: adjust stock in Inventory Adjustments or choose in-stock products

### Frontend cannot connect to backend
- Symptom: request failed / connection refused
- Fix:
  1. confirm backend on port `8080`
  2. confirm frontend API base URL is `http://localhost:8080/api`
  3. restart both services
