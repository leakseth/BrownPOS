import { useEffect, useMemo, useState } from "react";
import { Plus, Search, ShoppingCart, Trash2 } from "lucide-react";
import { productApi } from "../api/productApi";
import { categoryApi } from "../api/categoryApi";
import { customerApi } from "../api/customerApi";
import { abaPaymentApi } from "../api/abaPaymentApi";
import { saleApi } from "../api/saleApi";
import { cashSessionApi } from "../api/cashSessionApi";
import { storeSettingApi } from "../api/storeSettingApi";
import Button from "../components/Button";
import EmptyState from "../components/EmptyState";
import ErrorMessage from "../components/ErrorMessage";
import FilterCard from "../components/FilterCard";
import Input from "../components/Input";
import Loading from "../components/Loading";
import PageHeader from "../components/PageHeader";
import Select from "../components/Select";
import StatusBadge from "../components/StatusBadge";
import Receipt from "../components/Receipt";
import { formatCurrency } from "../utils/format";
import { getErrorMessage } from "../utils/error";
import { formatPaymentMethod, formatPaymentStatus } from "../utils/formatters";
import { normalizePageResponse } from "../utils/pageResponse";

const PRODUCT_PAGE_SIZE = 18;
const CUSTOMER_PAGE_SIZE = 20;

const paymentMethodOptions = [
  { value: "CASH", label: "Cash" },
  { value: "CARD", label: "Card" },
  { value: "ABA_QR_MANUAL", label: "ABA QR Manual" },
  { value: "E_WALLET", label: "E-Wallet" },
  { value: "OTHER", label: "Other" }
];

const ABA_PAYWAY_SANDBOX_UI_ENABLED = false;
const SANDBOX_POLLING_INTERVAL_MS = 4000;

function isAbaManualMethod(method) {
  return method === "ABA_QR_MANUAL";
}

function isAbaSandboxMethod(method) {
  return method === "ABA_PAYWAY_SANDBOX";
}

function toBackendPaymentMethod(method) {
  if (isAbaManualMethod(method) || isAbaSandboxMethod(method)) {
    return "ABA_QR";
  }
  return method;
}

function toCents(value) {
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) {
    return 0;
  }
  return Math.round(numberValue * 100);
}

function fromCents(cents) {
  return cents / 100;
}

function sanitizeAbaError(error, fallbackMessage) {
  const technicalPattern =
    /(exception|stack trace|traceback|sql|jdbc|constraint|syntax error|internal server error|axioserror|java\.|org\.)/i;
  const isTechnical = (message) => technicalPattern.test(String(message || ""));

  const backendMessage = String(error?.response?.data?.message || "").trim();
  if (backendMessage && !isTechnical(backendMessage)) {
    return backendMessage;
  }

  const rawMessage = String(getErrorMessage(error, fallbackMessage) || "").trim();
  const normalized = rawMessage.toLowerCase();
  if (!rawMessage) {
    return fallbackMessage;
  }
  if (normalized === "unexpected server error" || normalized === "unexpected server error.") {
    return fallbackMessage;
  }
  if (isTechnical(rawMessage)) {
    return fallbackMessage;
  }
  return rawMessage;
}

function newPaymentLine() {
  return {
    id: Date.now() + Math.random(),
    method: "CASH",
    amount: "",
    referenceNumber: "",
    confirmed: false,
    sandboxTransactionId: "",
    sandboxStatus: "",
    sandboxQrText: "",
    sandboxQrImageUrl: "",
    sandboxMessage: "",
    sandboxExpiresAt: "",
    sandboxLastCheckedAt: "",
    generatingQr: false,
    checkingStatus: false
  };
}

function resetSandboxFields(line) {
  return {
    ...line,
    sandboxTransactionId: "",
    sandboxStatus: "",
    sandboxQrText: "",
    sandboxQrImageUrl: "",
    sandboxMessage: "",
    sandboxExpiresAt: "",
    sandboxLastCheckedAt: "",
    generatingQr: false,
    checkingStatus: false
  };
}

function POSPage() {
  const [products, setProducts] = useState([]);
  const [productPage, setProductPage] = useState(0);
  const [hasMoreProducts, setHasMoreProducts] = useState(true);

  const [categories, setCategories] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [productKeyword, setProductKeyword] = useState("");

  const [customers, setCustomers] = useState([]);
  const [customerKeyword, setCustomerKeyword] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");

  const [cart, setCart] = useState([]);
  const [taxRate, setTaxRate] = useState("0");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [payments, setPayments] = useState([newPaymentLine()]);

  const [currentSession, setCurrentSession] = useState(null);
  const [cashSessionRequired, setCashSessionRequired] = useState(false);
  const [cashSessionNotice, setCashSessionNotice] = useState("");

  const [storeSettings, setStoreSettings] = useState(null);

  const [loading, setLoading] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [receiptSale, setReceiptSale] = useState(null);

  const categoryOptions = useMemo(
    () =>
      categories.map((category) => ({
        value: String(category.id),
        label: category.name
      })),
    [categories]
  );

  useEffect(() => {
    initializePage();
  }, []);

  useEffect(() => {
    const pendingSandboxLineIds = payments
      .filter(
        (line) =>
          isAbaSandboxMethod(line.method) &&
          line.sandboxTransactionId &&
          String(line.sandboxStatus || "").toUpperCase() === "PENDING"
      )
      .map((line) => line.id);

    if (!pendingSandboxLineIds.length) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      pendingSandboxLineIds.forEach((lineId) => {
        refreshAbaSandboxStatus(lineId, { silent: true });
      });
    }, SANDBOX_POLLING_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [payments]);

  const initializePage = async () => {
    setLoading(true);
    setErrorMessage("");

    try {
      await Promise.all([
        loadCategories(),
        loadStoreSettings(),
        loadCurrentCashSession(),
        fetchProducts({ reset: true }),
        fetchCustomers("")
      ]);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to initialize POS page."));
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    const response = await categoryApi.getAll();
    setCategories(response.data || []);
  };

  const loadStoreSettings = async () => {
    try {
      const response = await storeSettingApi.getSettings();
      const settings = response.data || null;
      setStoreSettings(settings);

      if (settings?.taxRate != null) {
        setTaxRate(String(settings.taxRate));
      }
    } catch {
      // Store settings can be ADMIN-only. Keep POS working with defaults.
      setStoreSettings(null);
    }
  };

  const loadCurrentCashSession = async () => {
    try {
      const response = await cashSessionApi.getCurrent();
      setCurrentSession(response.data);
      setCashSessionNotice("");
    } catch (error) {
      setCurrentSession(null);
      if (error?.response?.status === 404 || error?.response?.status === 400) {
        setCashSessionNotice("No open cash session. Please open a cash session before checkout.");
      } else {
        setCashSessionNotice("Unable to check current cash session. You may still proceed if backend allows.");
      }
    }
  };

  const fetchProducts = async ({ reset = false, keywordOverride, categoryOverride } = {}) => {
    const targetPage = reset ? 0 : productPage + 1;
    setLoadingProducts(true);

    try {
      const keywordValue = keywordOverride ?? productKeyword;
      const categoryValue = categoryOverride ?? categoryFilter;

      const response = await productApi.getProducts({
        page: targetPage,
        size: PRODUCT_PAGE_SIZE,
        keyword: keywordValue.trim() || undefined,
        categoryId: categoryValue || undefined,
        status: "ACTIVE"
      });

      const normalized = normalizePageResponse(response.data, targetPage, PRODUCT_PAGE_SIZE);
      setProductPage(normalized.page);
      setHasMoreProducts(!normalized.last);
      setProducts((prev) => (reset ? normalized.content : [...prev, ...normalized.content]));
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to load products."));
    } finally {
      setLoadingProducts(false);
    }
  };

  const fetchCustomers = async (keyword) => {
    setLoadingCustomers(true);
    try {
      const response = await customerApi.getCustomers({
        page: 0,
        size: CUSTOMER_PAGE_SIZE,
        keyword: keyword?.trim() || undefined
      });
      const normalized = normalizePageResponse(response.data, 0, CUSTOMER_PAGE_SIZE);
      setCustomers(normalized.content || []);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to load customers."));
    } finally {
      setLoadingCustomers(false);
    }
  };

  const filteredCartSubtotalCents = useMemo(() => {
    return cart.reduce((sum, item) => sum + toCents(item.price) * item.quantity, 0);
  }, [cart]);

  const taxCents = useMemo(() => {
    const taxRateNumber = Number(taxRate || 0);
    if (!Number.isFinite(taxRateNumber) || taxRateNumber < 0) {
      return 0;
    }
    return Math.round((filteredCartSubtotalCents * taxRateNumber) / 100);
  }, [filteredCartSubtotalCents, taxRate]);

  const discountCents = useMemo(() => {
    const cents = toCents(discountAmount);
    return cents < 0 ? 0 : cents;
  }, [discountAmount]);

  const totalCents = useMemo(() => {
    const gross = filteredCartSubtotalCents + taxCents - discountCents;
    return gross > 0 ? gross : 0;
  }, [filteredCartSubtotalCents, taxCents, discountCents]);

  const totalPaidCents = useMemo(() => {
    return payments.reduce((sum, payment) => sum + toCents(payment.amount), 0);
  }, [payments]);

  const cashPaidCents = useMemo(() => {
    return payments
      .filter((payment) => payment.method === "CASH")
      .reduce((sum, payment) => sum + toCents(payment.amount), 0);
  }, [payments]);

  const nonCashPaidCents = useMemo(() => {
    return payments
      .filter((payment) => payment.method !== "CASH")
      .reduce((sum, payment) => sum + toCents(payment.amount), 0);
  }, [payments]);

  const remainingCents = Math.max(totalCents - totalPaidCents, 0);
  const changeCents = Math.max(totalPaidCents - totalCents, 0);

  const addProductToCart = (product) => {
    setErrorMessage("");
    if (product.stockQuantity <= 0) {
      setErrorMessage(`${product.name} is out of stock.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (!existing) {
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            sku: product.sku,
            price: Number(product.price),
            quantity: 1,
            stockQuantity: product.stockQuantity,
            reorderLevel: product.reorderLevel ?? 5
          }
        ];
      }

      if (existing.quantity + 1 > existing.stockQuantity) {
        setErrorMessage(`Quantity cannot exceed stock for ${product.name}.`);
        return prev;
      }

      return prev.map((item) =>
        item.productId === product.id ? { ...item, quantity: item.quantity + 1 } : item
      );
    });
  };

  const updateCartQuantity = (productId, delta) => {
    setErrorMessage("");
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) {
            return item;
          }

          const nextQty = item.quantity + delta;
          if (nextQty <= 0) {
            return null;
          }
          if (nextQty > item.stockQuantity) {
            setErrorMessage(`Quantity cannot exceed stock for ${item.name}.`);
            return item;
          }
          return { ...item, quantity: nextQty };
        })
        .filter(Boolean)
    );
  };

  const removeCartItem = (productId) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const clearCart = () => {
    setCart([]);
  };

  const addPaymentLine = () => {
    setPayments((prev) => [...prev, newPaymentLine()]);
  };

  const updatePaymentLineState = (lineId, updater) => {
    setPayments((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) {
          return line;
        }
        return typeof updater === "function" ? updater(line) : { ...line, ...updater };
      })
    );
  };

  const updatePaymentLine = (lineId, field, value) => {
    setPayments((prev) =>
      prev.map((line) => {
        if (line.id !== lineId) {
          return line;
        }

        if (field === "method") {
          const nextMethod = value;
          let nextLine = { ...line, method: nextMethod, amount: line.amount };

          if (isAbaManualMethod(nextMethod)) {
            nextLine = resetSandboxFields(nextLine);
            nextLine.confirmed = Boolean(line.confirmed);
            nextLine.referenceNumber = String(line.referenceNumber || "").trim();
          } else if (isAbaSandboxMethod(nextMethod)) {
            nextLine.referenceNumber = "";
            nextLine.confirmed = false;
            nextLine = resetSandboxFields(nextLine);
          } else {
            nextLine.referenceNumber = "";
            nextLine.confirmed = true;
            nextLine = resetSandboxFields(nextLine);
          }

          return nextLine;
        }

        return { ...line, [field]: value };
      })
    );
    setPaymentError("");
  };

  const removePaymentLine = (lineId) => {
    setPayments((prev) => {
      if (prev.length === 1) {
        return prev;
      }
      return prev.filter((line) => line.id !== lineId);
    });
    setPaymentError("");
  };

  const createAbaSandboxQr = async (lineId) => {
    const targetLine = payments.find((line) => line.id === lineId);
    if (!targetLine) {
      return;
    }

    const amount = fromCents(toCents(targetLine.amount));
    if (amount <= 0) {
      setPaymentError("Please enter a valid payment amount before generating ABA QR.");
      return;
    }

    updatePaymentLineState(lineId, (line) => ({
      ...line,
      generatingQr: true,
      sandboxMessage: "",
      checkingStatus: false
    }));

    try {
      const timestampPart = String(Date.now()).slice(-10);
      const linePart = String(lineId).replace(/\D/g, "").slice(-4).padStart(4, "0");
      const payload = {
        saleDraftId: null,
        orderNumber: `BPOS${timestampPart}${linePart}`,
        amount,
        currency: currencyCode,
        description: "BrownPOS Sale",
        customerName: selectedCustomerId ? "Existing Customer" : "Walk-in Customer"
      };
      const response = await abaPaymentApi.createAbaQr(payload);
      const data = response?.data || {};
      const resolvedMerchantRefNo = String(data.merchantRefNo || "").trim();
      const status = String(data.paymentStatus || "PENDING").toUpperCase();
      updatePaymentLineState(lineId, (line) => ({
        ...line,
        generatingQr: false,
        sandboxTransactionId: data.transactionId || "",
        sandboxStatus: status,
        sandboxQrText: data.qrText || "",
        sandboxQrImageUrl: data.qrImageUrl || "",
        sandboxExpiresAt: data.expiresAt || "",
        sandboxMessage: data.message || "",
        sandboxLastCheckedAt: "",
        confirmed: status === "PAID",
        referenceNumber: resolvedMerchantRefNo || line.referenceNumber || ""
      }));
    } catch (error) {
      updatePaymentLineState(lineId, (line) => ({
        ...line,
        generatingQr: false,
        sandboxMessage: sanitizeAbaError(error, "Failed to generate ABA QR.")
      }));
    }
  };

  const refreshAbaSandboxStatus = async (lineId, { silent = false } = {}) => {
    const targetLine = payments.find((line) => line.id === lineId);
    if (!targetLine || !targetLine.sandboxTransactionId) {
      return;
    }

    if (targetLine.checkingStatus) {
      return;
    }

    updatePaymentLineState(lineId, (line) => ({
      ...line,
      checkingStatus: true,
      sandboxMessage: silent ? line.sandboxMessage : ""
    }));

    try {
      const response = await abaPaymentApi.getAbaPaymentStatus(targetLine.sandboxTransactionId);
      const data = response?.data || {};
      const status = String(data.paymentStatus || "").toUpperCase();
      const isPaid = status === "PAID" || data.paid === true;
      const resolvedMerchantRefNo = String(data.merchantRefNo || "").trim();

      updatePaymentLineState(lineId, (line) => ({
        ...line,
        checkingStatus: false,
        sandboxStatus: status || line.sandboxStatus || "PENDING",
        sandboxMessage: data.message || line.sandboxMessage || "",
        sandboxLastCheckedAt: new Date().toISOString(),
        confirmed: isPaid,
        referenceNumber: resolvedMerchantRefNo || line.referenceNumber || ""
      }));
    } catch (error) {
      updatePaymentLineState(lineId, (line) => ({
        ...line,
        checkingStatus: false,
        sandboxMessage: sanitizeAbaError(error, "Failed to check ABA payment status.")
      }));
      if (!silent) {
        setPaymentError(sanitizeAbaError(error, "Failed to check ABA payment status."));
      }
    }
  };

  const validateCheckout = () => {
    if (cart.length === 0) {
      return "Add at least one product to the cart before checkout.";
    }

    if (cashSessionRequired && !currentSession) {
      return "No open cash session. Please open a cash session before checkout.";
    }

    for (const item of cart) {
      if (item.quantity > item.stockQuantity) {
        return `Item "${item.name}" exceeds available stock.`;
      }
    }

    if (payments.length === 0) {
      return "Add at least one payment line.";
    }

    for (const payment of payments) {
      if (!payment.method) {
        return "Select a payment method for every payment line.";
      }
      if (toCents(payment.amount) <= 0) {
        return "Each payment amount must be greater than zero.";
      }
      if (isAbaManualMethod(payment.method)) {
        if (!String(payment.referenceNumber || "").trim() || !payment.confirmed) {
          return "For ABA Manual lines, enter a reference number and confirm payment received.";
        }
      }
      if (isAbaSandboxMethod(payment.method)) {
        if (!String(payment.sandboxTransactionId || "").trim()) {
          return "Generate ABA PayWay sandbox QR before checkout.";
        }
        if (String(payment.sandboxStatus || "").toUpperCase() !== "PAID" || !payment.confirmed) {
          return "ABA PayWay sandbox payment must be PAID before checkout.";
        }
      }
    }

    if (totalPaidCents < totalCents) {
      return "Total paid is less than total amount.";
    }

    if (nonCashPaidCents > totalCents) {
      return "Invalid non-cash overpayment. Non-cash payments cannot exceed sale total.";
    }

    if (totalPaidCents > totalCents && cashPaidCents <= 0) {
      return "Overpayment is allowed only when CASH is included.";
    }

    return "";
  };

  const checkoutValidationMessage = checkoutLoading ? "Checkout is being processed. Please wait..." : validateCheckout();
  const checkoutDisabled = checkoutLoading || Boolean(checkoutValidationMessage);

  const checkout = async () => {
    setErrorMessage("");
    setPaymentError("");

    const validationError = validateCheckout();
    if (validationError) {
      setPaymentError(validationError);
      return;
    }

    const payload = {
      customerId: selectedCustomerId ? Number(selectedCustomerId) : null,
      cashSessionId: currentSession?.id || null,
      items: cart.map((item) => ({
        productId: item.productId,
        quantity: item.quantity
      })),
      taxRate: Number(taxRate || 0),
      discount: fromCents(discountCents),
      payments: payments.map((payment) => ({
        paymentMethod: toBackendPaymentMethod(payment.method),
        amount: fromCents(toCents(payment.amount)),
        provider: isAbaManualMethod(payment.method) || isAbaSandboxMethod(payment.method) ? "ABA" : undefined,
        referenceNumber:
          isAbaManualMethod(payment.method)
            ? String(payment.referenceNumber || "").trim()
            : isAbaSandboxMethod(payment.method)
              ? String(payment.referenceNumber || payment.sandboxTransactionId || "").trim()
              : undefined,
        transactionReference:
          isAbaManualMethod(payment.method)
            ? String(payment.referenceNumber || "").trim()
            : isAbaSandboxMethod(payment.method)
              ? String(payment.referenceNumber || payment.sandboxTransactionId || "").trim()
              : undefined,
        externalTransactionId: isAbaSandboxMethod(payment.method) ? String(payment.sandboxTransactionId || "").trim() : undefined,
        qrText: isAbaSandboxMethod(payment.method) ? String(payment.sandboxQrText || "") : undefined,
        expiresAt: isAbaSandboxMethod(payment.method) && payment.sandboxExpiresAt ? payment.sandboxExpiresAt : undefined,
        paymentStatus:
          isAbaManualMethod(payment.method) || isAbaSandboxMethod(payment.method)
            ? (String(payment.sandboxStatus || "").toUpperCase() === "PAID" || isAbaManualMethod(payment.method) ? "PAID" : "PENDING")
            : "PAID",
        confirmed:
          isAbaManualMethod(payment.method) || isAbaSandboxMethod(payment.method)
            ? Boolean(payment.confirmed)
            : true
      }))
    };

    setCheckoutLoading(true);
    try {
      const response = await saleApi.checkout(payload);
      setReceiptSale(response.data);
      clearCart();
      setPayments([newPaymentLine()]);
      setSelectedCustomerId("");
      setCustomerKeyword("");
      await Promise.all([fetchProducts({ reset: true }), fetchCustomers(""), loadCurrentCashSession()]);
    } catch (error) {
      const message = sanitizeAbaError(error, "Checkout failed.");
      setPaymentError(message);
      if (message.toLowerCase().includes("no open cash session")) {
        setCashSessionRequired(true);
        setCashSessionNotice("No open cash session. Please open a cash session before checkout.");
      }
    } finally {
      setCheckoutLoading(false);
    }
  };

  const currencyCode = storeSettings?.currency || "USD";

  if (loading) {
    return <Loading text="Loading POS checkout page..." />;
  }

  return (
    <section className="space-y-5">
      <PageHeader
        title="POS Checkout"
        subtitle="Process sales with split payments, including manual ABA QR confirmation."
      />

      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <div className="space-y-4">
          <FilterCard title="Product Filters">
          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <Input
              className="md:flex-1"
              label="Product Search"
              value={productKeyword}
              onChange={(event) => setProductKeyword(event.target.value)}
              placeholder="Search name or SKU..."
            />
            <Select
              className="md:w-56"
              label="Category"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value)}
              options={categoryOptions}
              placeholder="All categories"
            />
            <div className="flex gap-2">
              <Button
                onClick={() => fetchProducts({ reset: true })}
                disabled={loadingProducts}
                className="whitespace-nowrap"
              >
                <Search className="mr-1 h-4 w-4" />
                Search
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setProductKeyword("");
                  setCategoryFilter("");
                  fetchProducts({ reset: true, keywordOverride: "", categoryOverride: "" });
                }}
              >
                Reset
              </Button>
            </div>
          </div>
          </FilterCard>

          <ErrorMessage message={errorMessage} />

          <div className="rounded-xl border border-brownpos-100 bg-white p-4 shadow-soft">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-ink">Products</h2>
              <p className="text-xs text-slate-500">Only ACTIVE products are shown.</p>
            </div>
            <p className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
              {products.length} loaded
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => {
              const stock = Number(product.stockQuantity || 0);
              const reorderLevel = Number(product.reorderLevel ?? 5);
              const lowStock = stock > 0 && stock <= reorderLevel;

              return (
                <div
                  key={product.id}
                  className="rounded-lg border border-slate-200 p-3 transition hover:border-brownpos-300 hover:bg-brownpos-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-800">{product.name}</p>
                      <p className="text-xs text-slate-500">{product.sku}</p>
                    </div>
                    {lowStock && <StatusBadge value="LOW_STOCK" />}
                  </div>

                  <p className="mt-2 text-sm font-medium text-brownpos-700">
                    {formatCurrency(product.price, currencyCode)}
                  </p>
                  <p className="text-xs text-slate-500">Stock: {stock}</p>

                  <Button
                    className="mt-3 w-full"
                    disabled={stock <= 0}
                    onClick={() => addProductToCart(product)}
                  >
                    <Plus className="mr-1 h-4 w-4" />
                    {stock <= 0 ? "Out of Stock" : "Add"}
                  </Button>
                </div>
              );
            })}
          </div>

          {!products.length && !loadingProducts && (
            <EmptyState
              className="mt-4"
              title="No products found"
              description="Try a different keyword or reset category filters."
            />
          )}

          <div className="mt-4 flex justify-center">
            {hasMoreProducts && (
              <Button variant="secondary" onClick={() => fetchProducts({ reset: false })} disabled={loadingProducts}>
                {loadingProducts ? "Loading..." : "Load More"}
              </Button>
            )}
          </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-brownpos-100 bg-white p-4 shadow-soft">
          <div className="mb-2">
            <h2 className="text-lg font-semibold text-ink">Cart Summary</h2>
            <p className="text-xs text-slate-500">Review quantities, tax, and discount before payment.</p>
          </div>

          <div className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.productId} className="rounded-lg border border-slate-200 p-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-800">{item.name}</p>
                    <p className="text-xs text-slate-500">{formatCurrency(item.price, currencyCode)}</p>
                  </div>
                  <button
                    onClick={() => removeCartItem(item.productId)}
                    className="rounded-md p-1 text-red-600 transition hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => updateCartQuantity(item.productId, -1)}>
                    -
                  </Button>
                  <span className="text-sm font-medium">{item.quantity}</span>
                  <Button size="sm" variant="secondary" onClick={() => updateCartQuantity(item.productId, 1)}>
                    +
                  </Button>
                  <span className="ml-auto text-sm font-semibold text-slate-700">
                    {formatCurrency(item.quantity * Number(item.price), currencyCode)}
                  </span>
                </div>
              </div>
            ))}
            {!cart.length && (
              <EmptyState title="Cart is empty" description="Add products from the left panel to start checkout." />
            )}
          </div>

          <div className="mt-3 flex justify-end">
            <Button variant="secondary" size="sm" onClick={clearCart} disabled={!cart.length}>
              Clear Cart
            </Button>
          </div>

          <div className="mt-4 space-y-3 rounded-lg bg-slate-50 p-3">
            <div className="flex justify-between text-sm">
              <span>Subtotal</span>
              <span>{formatCurrency(fromCents(filteredCartSubtotalCents), currencyCode)}</span>
            </div>
            <Input
              label="Discount Amount"
              type="number"
              min="0"
              step="0.01"
              value={discountAmount}
              onChange={(event) => setDiscountAmount(event.target.value)}
            />
            <Input
              label="Tax Rate (%)"
              type="number"
              min="0"
              step="0.01"
              value={taxRate}
              onChange={(event) => setTaxRate(event.target.value)}
            />
            <div className="flex justify-between text-sm">
              <span>Tax</span>
              <span>{formatCurrency(fromCents(taxCents), currencyCode)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Discount</span>
              <span>{formatCurrency(fromCents(discountCents), currencyCode)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-semibold text-ink">
              <span>Total</span>
              <span>{formatCurrency(fromCents(totalCents), currencyCode)}</span>
            </div>
          </div>
          </div>

          <div className="rounded-xl border border-brownpos-100 bg-white p-4 shadow-soft">
          <div className="mb-2">
            <h3 className="text-base font-semibold text-ink">Customer & Cash Session</h3>
            <p className="text-xs text-slate-500">Attach a customer and confirm the active cash session.</p>
          </div>

          <div className="mt-3 grid gap-3">
            <Input
              label="Search Customer"
              value={customerKeyword}
              onChange={(event) => setCustomerKeyword(event.target.value)}
              placeholder="Name, phone, email"
            />
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => fetchCustomers(customerKeyword)} disabled={loadingCustomers}>
                Search Customer
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setCustomerKeyword("");
                  fetchCustomers("");
                }}
              >
                Reset
              </Button>
            </div>
            <Select
              label="Customer"
              value={selectedCustomerId}
              onChange={(event) => setSelectedCustomerId(event.target.value)}
              options={customers.map((customer) => ({
                value: String(customer.id),
                label: `${customer.name}${customer.phone ? ` (${customer.phone})` : ""}`
              }))}
              placeholder="Walk-in Customer"
            />
            <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-600">
              {currentSession ? (
                <>
                  <p className="font-semibold text-slate-700">Open Cash Session</p>
                  <p>Session: {currentSession.sessionNumber}</p>
                  <p>Cashier: {currentSession.cashierName}</p>
                </>
              ) : (
                <p className="text-amber-700">{cashSessionNotice || "No open cash session detected."}</p>
              )}
            </div>
          </div>
          </div>

          <div className="rounded-xl border border-brownpos-100 bg-white p-4 shadow-soft">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-base font-semibold text-ink">Split Payment</h3>
            <Button variant="secondary" size="sm" onClick={addPaymentLine}>
              Add Payment Line
            </Button>
          </div>
          <p className="mb-3 text-xs text-slate-500">
            Tip: You can combine methods (for example, Cash + ABA). Checkout is enabled only when all payment rules are satisfied.
          </p>

          <div className="space-y-2">
            {payments.map((line) => (
              <div key={line.id} className="space-y-2 rounded-md border border-slate-200 p-2">
                <div className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
                  <Select
                    label="Method"
                    value={line.method}
                    onChange={(event) => updatePaymentLine(line.id, "method", event.target.value)}
                    options={paymentMethodOptions}
                    placeholder="Select method"
                  />
                  <Input
                    label="Amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.amount}
                    onChange={(event) => updatePaymentLine(line.id, "amount", event.target.value)}
                  />
                  <div className="flex items-end">
                    <Button
                      variant="danger"
                      size="sm"
                      className="w-full"
                      disabled={payments.length === 1}
                      onClick={() => removePaymentLine(line.id)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>

                {isAbaManualMethod(line.method) && (
                  <div className="grid gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 md:grid-cols-2">
                    <p className="md:col-span-2 text-xs font-semibold uppercase tracking-wide text-amber-800">
                      ABA Manual Confirmation
                    </p>
                    <Input
                      label="ABA Reference Number"
                      value={line.referenceNumber || ""}
                      onChange={(event) => updatePaymentLine(line.id, "referenceNumber", event.target.value)}
                      placeholder="Example: ABA123456789"
                    />
                    <label className="flex items-end rounded-md border border-brownpos-100 bg-brownpos-50 px-3 py-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={Boolean(line.confirmed)}
                        onChange={(event) => updatePaymentLine(line.id, "confirmed", event.target.checked)}
                        className="mr-2 mt-0.5 h-4 w-4 rounded border-slate-300 text-brownpos-600 focus:ring-brownpos-400"
                      />
                      I confirm ABA payment was received
                    </label>
                    <p className="md:col-span-2 text-xs text-slate-500">
                      Check ABA notification before confirming payment.
                    </p>
                    <p className="md:col-span-2 text-xs text-slate-500">
                      Manual mode records the reference and confirmation only.
                    </p>
                  </div>
                )}

                {ABA_PAYWAY_SANDBOX_UI_ENABLED && isAbaSandboxMethod(line.method) && (
                  <div className="space-y-2 rounded-md border border-brownpos-100 bg-brownpos-50 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-brownpos-700">
                      ABA PayWay Sandbox QR
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => createAbaSandboxQr(line.id)}
                        disabled={line.generatingQr || toCents(line.amount) <= 0}
                      >
                        {line.generatingQr ? "Generating QR..." : "Generate ABA QR"}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => refreshAbaSandboxStatus(line.id)}
                        disabled={!line.sandboxTransactionId || line.checkingStatus}
                      >
                        {line.checkingStatus ? "Checking..." : "Check Status"}
                      </Button>
                    </div>

                    <div className="grid gap-1 text-xs text-slate-700">
                      <p>
                        <span className="font-semibold">Transaction ID:</span> {line.sandboxTransactionId || "-"}
                      </p>
                      <p>
                        <span className="font-semibold">Status:</span>{" "}
                        <StatusBadge
                          value={line.sandboxStatus || "PENDING"}
                          label={formatPaymentStatus(line.sandboxStatus || "PENDING")}
                          size="sm"
                        />
                      </p>
                      <p>
                        <span className="font-semibold">Local Reference:</span> {line.referenceNumber || "-"}
                      </p>
                      <p>
                        <span className="font-semibold">Last Checked:</span>{" "}
                        {line.sandboxLastCheckedAt ? new Date(line.sandboxLastCheckedAt).toLocaleString() : "-"}
                      </p>
                      {line.sandboxExpiresAt && (
                        <p>
                          <span className="font-semibold">Expires At:</span> {new Date(line.sandboxExpiresAt).toLocaleString()}
                        </p>
                      )}
                    </div>

                    {line.sandboxQrText && (
                      <div className="rounded-md border border-slate-200 bg-white p-2">
                        <p className="mb-1 text-xs font-semibold text-slate-700">QR Text</p>
                        <p className="break-all text-xs text-slate-600">{line.sandboxQrText}</p>
                      </div>
                    )}

                    {line.sandboxMessage && (
                      <p className="text-xs text-slate-600">{line.sandboxMessage}</p>
                    )}

                    <p className="text-xs text-slate-500">
                      Payment is verified by the backend before checkout. Sandbox checkout is enabled only after status becomes PAID.
                    </p>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="mt-3 space-y-1 rounded-md bg-slate-50 p-3 text-sm">
            <p className="flex justify-between">
              <span>Total Paid</span>
              <span>{formatCurrency(fromCents(totalPaidCents), currencyCode)}</span>
            </p>
            <p className="flex justify-between">
              <span>Remaining</span>
              <span>{formatCurrency(fromCents(remainingCents), currencyCode)}</span>
            </p>
            <p className="flex justify-between">
              <span>Change</span>
              <span>{formatCurrency(fromCents(changeCents), currencyCode)}</span>
            </p>
            <p className="flex justify-between text-xs text-slate-500">
              <span>Methods</span>
              <span>{payments.map((line) => formatPaymentMethod(line.method)).join(", ")}</span>
            </p>
          </div>

          <ErrorMessage message={paymentError} className="mt-3" />
          {checkoutValidationMessage && (
            <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {checkoutValidationMessage}
            </p>
          )}

          <Button
            className="mt-3 w-full"
            onClick={checkout}
            disabled={checkoutDisabled}
          >
            <ShoppingCart className="mr-1 h-4 w-4" />
            {checkoutLoading ? "Processing Checkout..." : "Complete Checkout"}
          </Button>
          </div>
        </div>
      </div>

      {receiptSale && (
        <Receipt sale={receiptSale} storeSettings={storeSettings} onClose={() => setReceiptSale(null)} />
      )}
    </section>
  );
}

export default POSPage;
