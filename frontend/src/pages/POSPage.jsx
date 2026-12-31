import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, CloudUpload, Monitor, PauseCircle, ShoppingBag, UserRound, Wallet, WifiOff } from "lucide-react";
import { productApi } from "../api/productApi";
import { categoryApi } from "../api/categoryApi";
import { customerApi } from "../api/customerApi";
import { abaPaymentApi } from "../api/abaPaymentApi";
import { heldOrderApi } from "../api/heldOrderApi";
import { modifierApi } from "../api/modifierApi";
import { saleApi } from "../api/saleApi";
import { cashSessionApi } from "../api/cashSessionApi";
import { storeSettingApi } from "../api/storeSettingApi";
import { useAuth } from "../context/AuthContext";
import { useStoreSettings } from "../context/StoreSettingsContext";
import { useToast } from "../context/ToastContext";
import Button from "../components/Button";
import ErrorMessage from "../components/ErrorMessage";
import Loading from "../components/Loading";
import Receipt from "../components/Receipt";
import Select from "../components/Select";
import ProductCatalogPanel from "../components/pos/ProductCatalogPanel";
import CartSummaryPanel from "../components/pos/CartSummaryPanel";
import PaymentPanel from "../components/pos/PaymentPanel";
import AbaQrPaymentModal from "../components/pos/AbaQrPaymentModal";
import HeldOrdersModal from "../components/pos/HeldOrdersModal";
import PendingOfflineOrdersModal from "../components/pos/PendingOfflineOrdersModal";
import ProductCustomizeModal from "../components/pos/ProductCustomizeModal";
import { publishCustomerDisplayState } from "../utils/customerDisplayChannel";
import { generateStoreKhqr, hasRealKhqrConfigured } from "../utils/khqr";
import {
  enqueueOfflineSale,
  getPendingOfflineSales,
  loadOfflineCache,
  removePendingOfflineSale,
  saveOfflineCache
} from "../utils/offlineStore";
import { syncPendingOfflineSales } from "../utils/offlineSync";
import { getErrorMessage } from "../utils/error";
import { formatCurrency, formatKhrEquivalent } from "../utils/format";
import { normalizePageResponse } from "../utils/pageResponse";

const PRODUCT_PAGE_SIZE = 18;
const CUSTOMER_PAGE_SIZE = 20;

const ABA_PAYWAY_SANDBOX_UI_ENABLED =
  String(import.meta.env.VITE_ENABLE_ABA_PAYWAY_QR || "").toLowerCase() === "true";
const SANDBOX_POLLING_INTERVAL_MS = 4000;

const paymentMethodOptions = [
  { value: "CASH", label: "Cash" },
  { value: "CARD", label: "Card" },
  { value: "ABA_QR_MANUAL", label: "ABA QR Manual" },
  ...(ABA_PAYWAY_SANDBOX_UI_ENABLED
    ? [{ value: "ABA_PAYWAY_SANDBOX", label: "ABA PayWay QR" }]
    : []),
  { value: "E_WALLET", label: "E-Wallet" },
  { value: "OTHER", label: "Other" }
];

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

function isNetworkError(error) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return true;
  }
  if (error?.message === "OFFLINE") {
    return true;
  }
  return Boolean(error?.isAxiosError && !error?.response);
}

function buildCartLineKey(productId, modifierOptionIds = []) {
  const sorted = [...(modifierOptionIds || [])]
    .map(Number)
    .filter((id) => Number.isFinite(id))
    .sort((a, b) => a - b);
  return `${Number(productId)}|${sorted.join(",")}`;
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

function newPaymentLine(initialAmount = "") {
  return {
    id: Date.now() + Math.random(),
    method: "CASH",
    amount: initialAmount,
    amountManuallyEdited: false,
    referenceNumber: "",
    confirmed: false,
    sandboxTransactionId: "",
    sandboxMode: "",
    sandboxStatus: "",
    sandboxQrText: "",
    sandboxQrImageUrl: "",
    sandboxMessage: "",
    sandboxExpiresAt: "",
    sandboxLastCheckedAt: "",
    generatingQr: false,
    checkingStatus: false,
    simulatingPaid: false
  };
}

function resetSandboxFields(line) {
  return {
    ...line,
    sandboxTransactionId: "",
    sandboxMode: "",
    sandboxStatus: "",
    sandboxQrText: "",
    sandboxQrImageUrl: "",
    sandboxMessage: "",
    sandboxExpiresAt: "",
    sandboxLastCheckedAt: "",
    generatingQr: false,
    checkingStatus: false,
    simulatingPaid: false
  };
}

function POSPage() {
  const { user } = useAuth();
  const { settings: contextStoreSettings } = useStoreSettings();
  const toast = useToast();

  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );
  const [pendingOfflineSales, setPendingOfflineSales] = useState([]);
  const [showOfflineQueueModal, setShowOfflineQueueModal] = useState(false);
  const [syncingOffline, setSyncingOffline] = useState(false);

  const [products, setProducts] = useState([]);
  const [productPage, setProductPage] = useState(0);
  const [hasMoreProducts, setHasMoreProducts] = useState(true);

  const [categories, setCategories] = useState([]);
  const [modifierGroups, setModifierGroups] = useState([]);
  const [customizingProduct, setCustomizingProduct] = useState(null);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [productKeyword, setProductKeyword] = useState("");

  const [customers, setCustomers] = useState([]);
  const [customerKeyword, setCustomerKeyword] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");

  const [cart, setCart] = useState([]);
  const [orderType, setOrderType] = useState("TAKEAWAY");
  const [tableNumber, setTableNumber] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [taxRate, setTaxRate] = useState("0");
  const [discountType, setDiscountType] = useState("FIXED");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [payments, setPayments] = useState([newPaymentLine()]);
  const [activeAbaModalLineId, setActiveAbaModalLineId] = useState(null);

  const [heldOrders, setHeldOrders] = useState([]);
  const [activeHeldOrder, setActiveHeldOrder] = useState(null);
  const [showHeldModal, setShowHeldModal] = useState(false);
  const [loadingHeldOrders, setLoadingHeldOrders] = useState(false);
  const [holdingOrder, setHoldingOrder] = useState(false);
  const [deletingHeldOrderId, setDeletingHeldOrderId] = useState(null);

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

  const isFirstSearchEffect = useRef(true);
  const cartSectionRef = useRef(null);
  const resolvedStoreSettings = storeSettings || contextStoreSettings;
  const currencyCode = resolvedStoreSettings?.currency || "USD";
  const exchangeRateKhr = resolvedStoreSettings?.exchangeRateKhr || 4100;

  useEffect(() => {
    initializePage();
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      toast.info("Connection restored. Syncing queued offline orders...", "Back Online");
      handleSyncOfflineSales({ silentIfEmpty: true });
    };
    const handleOffline = () => {
      setIsOffline(true);
      toast.info(
        "You are offline. Cash, Card & ABA Manual orders will save locally and sync automatically.",
        "Offline Mode Active"
      );
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Live debounced product search & instant category filter
  useEffect(() => {
    if (isFirstSearchEffect.current) {
      isFirstSearchEffect.current = false;
      return undefined;
    }

    const timer = window.setTimeout(() => {
      fetchProducts({ reset: true, keywordOverride: productKeyword, categoryOverride: categoryFilter });
    }, 220);

    return () => window.clearTimeout(timer);
  }, [productKeyword, categoryFilter]);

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

  const refreshPendingOfflineSales = async () => {
    const list = await getPendingOfflineSales();
    setPendingOfflineSales(list);
    return list;
  };

  const handleSyncOfflineSales = async ({ silentIfEmpty = false } = {}) => {
    if (syncingOffline) {
      return;
    }
    const currentQueue = await getPendingOfflineSales();
    if (!currentQueue.length) {
      setPendingOfflineSales([]);
      if (!silentIfEmpty) {
        toast.info("All offline orders are already synced.");
      }
      return;
    }
    setSyncingOffline(true);
    try {
      const result = await syncPendingOfflineSales();
      setPendingOfflineSales(result.remaining || []);
      if (result.syncedCount > 0) {
        toast.success(
          `Synced ${result.syncedCount} offline ${result.syncedCount === 1 ? "order" : "orders"} to server.`,
          "Offline Sync Complete"
        );
        await Promise.all([
          fetchProducts({ reset: true }),
          loadCurrentCashSession(),
          loadHeldOrders()
        ]);
      }
      if (result.failedCount > 0) {
        toast.error(
          `${result.failedCount} offline order(s) could not sync yet. Open Sync Queue to review.`,
          "Sync Needs Review"
        );
      }
    } finally {
      setSyncingOffline(false);
    }
  };

  const handleDiscardOfflineSale = async (entry) => {
    if (!entry?.localId) {
      return;
    }
    await removePendingOfflineSale(entry.localId);
    await refreshPendingOfflineSales();
    toast.info(`Discarded offline order ${entry.localOrderNumber}.`, "Removed");
  };

  const initializePage = async () => {
    setLoading(true);
    setErrorMessage("");

    try {
      await Promise.all([
        loadCategories(),
        loadModifiers(),
        loadStoreSettings(),
        loadCurrentCashSession(),
        loadHeldOrders(),
        fetchProducts({ reset: true, keywordOverride: "", categoryOverride: "" }),
        fetchCustomers(""),
        refreshPendingOfflineSales()
      ]);

      if (typeof navigator === "undefined" || navigator.onLine) {
        await handleSyncOfflineSales({ silentIfEmpty: true });
      }
    } catch (error) {
      setErrorMessage(getErrorMessage(error, "Failed to initialize POS page."));
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    try {
      const response = await categoryApi.getAll();
      const list = response.data || [];
      setCategories(list);
      saveOfflineCache("categories", list);
    } catch {
      const cached = await loadOfflineCache("categories", []);
      setCategories(Array.isArray(cached) ? cached : []);
    }
  };

  const loadModifiers = async () => {
    try {
      const response = await modifierApi.getAll({ status: "ACTIVE" });
      const list = response.data || [];
      setModifierGroups(list);
      saveOfflineCache("modifiers", list);
    } catch {
      const cached = await loadOfflineCache("modifiers", []);
      setModifierGroups(Array.isArray(cached) ? cached : []);
    }
  };

  const loadStoreSettings = async () => {
    try {
      const response = await storeSettingApi.getSettings();
      const settings = response.data || null;
      setStoreSettings(settings);
      if (settings) {
        saveOfflineCache("store_settings", settings);
      }
      if (settings?.taxRate != null) {
        setTaxRate(String(settings.taxRate));
      }
    } catch {
      const cached = await loadOfflineCache("store_settings", null);
      setStoreSettings(cached);
      if (cached?.taxRate != null) {
        setTaxRate(String(cached.taxRate));
      }
    }
  };

  const loadCurrentCashSession = async () => {
    try {
      const response = await cashSessionApi.getCurrent();
      setCurrentSession(response.data);
      setCashSessionNotice("");
      saveOfflineCache("current_session", response.data);
    } catch (error) {
      if (isNetworkError(error)) {
        const cached = await loadOfflineCache("current_session", null);
        setCurrentSession(cached);
        setCashSessionNotice(cached ? "" : "Offline mode (no cached cash session).");
        return;
      }
      setCurrentSession(null);
      saveOfflineCache("current_session", null);
      if (error?.response?.status === 404 || error?.response?.status === 400) {
        setCashSessionNotice("No open cash session.");
      } else {
        setCashSessionNotice("Unable to verify cash session.");
      }
    }
  };

  const loadHeldOrders = async () => {
    setLoadingHeldOrders(true);
    try {
      const response = await heldOrderApi.getAll();
      setHeldOrders(response.data || []);
    } catch {
      setHeldOrders([]);
    } finally {
      setLoadingHeldOrders(false);
    }
  };

  const filterCachedProducts = (allProducts, keywordValue, categoryValue) => {
    const q = String(keywordValue || "").trim().toLowerCase();
    const catId = categoryValue ? Number(categoryValue) : null;
    return (allProducts || []).filter((product) => {
      if (String(product.status || "ACTIVE").toUpperCase() !== "ACTIVE") {
        return false;
      }
      if (catId && Number(product.categoryId) !== catId) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        String(product.name || "").toLowerCase().includes(q) ||
        String(product.sku || "").toLowerCase().includes(q) ||
        String(product.barcode || "").toLowerCase().includes(q)
      );
    });
  };

  const fetchProducts = async ({ reset = false, keywordOverride, categoryOverride } = {}) => {
    const targetPage = reset ? 0 : productPage + 1;
    setLoadingProducts(true);

    const keywordValue = keywordOverride ?? productKeyword;
    const categoryValue = categoryOverride ?? categoryFilter;

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        throw new Error("OFFLINE");
      }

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
      setIsOffline(false);

      // Refresh full active catalog cache in IndexedDB on unfiltered reset so offline search has every product.
      if (reset && !keywordValue.trim() && !categoryValue) {
        productApi
          .getAll()
          .then((allRes) => {
            if (Array.isArray(allRes.data)) {
              saveOfflineCache("products", allRes.data);
            }
          })
          .catch(() => {
            saveOfflineCache("products", normalized.content);
          });
      }
    } catch (error) {
      if (isNetworkError(error)) {
        setIsOffline(true);
        const cached = await loadOfflineCache("products", []);
        const filtered = filterCachedProducts(cached, keywordValue, categoryValue);
        setProductPage(0);
        setHasMoreProducts(false);
        setProducts(filtered);
      } else {
        setErrorMessage(getErrorMessage(error, "Failed to load products."));
      }
    } finally {
      setLoadingProducts(false);
    }
  };

  const fetchCustomers = async (keyword) => {
    setLoadingCustomers(true);
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        throw new Error("OFFLINE");
      }
      const response = await customerApi.getCustomers({
        page: 0,
        size: CUSTOMER_PAGE_SIZE,
        keyword: keyword?.trim() || undefined
      });
      const normalized = normalizePageResponse(response.data, 0, CUSTOMER_PAGE_SIZE);
      const list = normalized.content || [];
      setCustomers(list);
      if (!keyword?.trim()) {
        saveOfflineCache("customers", list);
      }
    } catch (error) {
      if (isNetworkError(error)) {
        const cached = await loadOfflineCache("customers", []);
        const q = String(keyword || "").trim().toLowerCase();
        setCustomers(
          q
            ? (cached || []).filter(
                (c) =>
                  String(c.name || "").toLowerCase().includes(q) ||
                  String(c.phone || "").toLowerCase().includes(q)
              )
            : cached || []
        );
      } else {
        setErrorMessage(getErrorMessage(error, "Failed to load customers."));
      }
    } finally {
      setLoadingCustomers(false);
    }
  };

  const cartQuantityByProductId = useMemo(() => {
    const map = new Map();
    cart.forEach((item) => {
      map.set(item.productId, (map.get(item.productId) || 0) + item.quantity);
    });
    return map;
  }, [cart]);

  const getModifiersForProduct = (product) => {
    if (!product?.categoryId || !modifierGroups.length) {
      return [];
    }
    const catId = Number(product.categoryId);
    return modifierGroups.filter(
      (group) =>
        String(group.status || "ACTIVE").toUpperCase() === "ACTIVE" &&
        (group.categoryIds || []).some((id) => Number(id) === catId) &&
        (group.options || []).some((opt) => String(opt.status || "ACTIVE").toUpperCase() === "ACTIVE")
    );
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
    if (discountType === "PERCENT") {
      const pct = Number(discountAmount || 0);
      if (!Number.isFinite(pct) || pct <= 0) {
        return 0;
      }
      return Math.round((filteredCartSubtotalCents * pct) / 100);
    }
    const cents = toCents(discountAmount);
    return cents < 0 ? 0 : cents;
  }, [discountType, discountAmount, filteredCartSubtotalCents]);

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

  // Auto-fill Payment #1 amount with the order total unless the cashier manually edited it
  useEffect(() => {
    setPayments((prev) => {
      if (prev.length !== 1) {
        return prev;
      }
      const onlyLine = prev[0];
      if (onlyLine.amountManuallyEdited) {
        return prev;
      }
      const nextAmount = totalCents > 0 ? fromCents(totalCents).toFixed(2) : "";
      if (onlyLine.amount === nextAmount) {
        return prev;
      }
      const updatedLine =
        isAbaSandboxMethod(onlyLine.method) && onlyLine.sandboxTransactionId
          ? { ...resetSandboxFields(onlyLine), confirmed: false, referenceNumber: "", amount: nextAmount }
          : { ...onlyLine, amount: nextAmount };
      return [updatedLine];
    });
  }, [totalCents]);

  const addConfiguredLineToCart = ({
    product,
    quantity = 1,
    itemNote = "",
    modifierOptionIds = [],
    modifiersSummary = "",
    modifiersPriceDelta = 0,
    effectiveUnitPrice
  }) => {
    setErrorMessage("");
    if (product.stockQuantity <= 0) {
      toast.error(`${product.name} is out of stock.`, "Out of Stock");
      return;
    }

    const currentTotalForProduct = cartQuantityByProductId.get(product.id) || 0;
    if (currentTotalForProduct + quantity > product.stockQuantity) {
      toast.error(
        `Quantity cannot exceed available stock (${product.stockQuantity}) for ${product.name}.`,
        "Stock Limit"
      );
      return;
    }

    const lineKey = buildCartLineKey(product.id, modifierOptionIds);
    const unitPrice =
      effectiveUnitPrice != null
        ? Number(effectiveUnitPrice)
        : Number(product.price || 0) + Number(modifiersPriceDelta || 0);

    setCart((prev) => {
      const existing = prev.find((item) => item.lineKey === lineKey);
      if (!existing) {
        return [
          ...prev,
          {
            lineKey,
            productId: product.id,
            name: product.name,
            sku: product.sku,
            basePrice: Number(product.price || 0),
            price: Number(unitPrice.toFixed(2)),
            quantity,
            stockQuantity: product.stockQuantity,
            reorderLevel: product.reorderLevel ?? 5,
            itemNote: itemNote || "",
            modifierOptionIds: modifierOptionIds || [],
            modifiersSummary: modifiersSummary || "",
            modifiersPriceDelta: Number(modifiersPriceDelta || 0)
          }
        ];
      }

      return prev.map((item) =>
        item.lineKey === lineKey
          ? {
              ...item,
              quantity: item.quantity + quantity,
              itemNote: itemNote ? itemNote : item.itemNote
            }
          : item
      );
    });
  };

  const addProductToCart = (product) => {
    setErrorMessage("");
    if (product.stockQuantity <= 0) {
      toast.error(`${product.name} is out of stock.`, "Out of Stock");
      return;
    }

    const assignedGroups = getModifiersForProduct(product);
    if (assignedGroups.length > 0) {
      const currentTotalForProduct = cartQuantityByProductId.get(product.id) || 0;
      if (currentTotalForProduct >= product.stockQuantity) {
        toast.error(
          `Quantity cannot exceed available stock (${product.stockQuantity}) for ${product.name}.`,
          "Stock Limit"
        );
        return;
      }
      setCustomizingProduct(product);
      return;
    }

    addConfiguredLineToCart({ product, quantity: 1 });
  };

  const handleQuickAddMatch = () => {
    const query = productKeyword.trim().toLowerCase();
    if (!query || !products.length) {
      return;
    }
    const exactMatch = products.find(
      (item) =>
        String(item.sku || "").toLowerCase() === query ||
        String(item.barcode || "").toLowerCase() === query
    );
    const target = exactMatch || (products.length === 1 ? products[0] : null);
    if (target) {
      addProductToCart(target);
      toast.info(`Added ${target.name} to cart.`, "Quick Add");
      if (exactMatch) {
        setProductKeyword("");
      }
    }
  };

  const updateCartQuantity = (lineKey, delta) => {
    setErrorMessage("");
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.lineKey !== lineKey) {
            return item;
          }

          const nextQty = item.quantity + delta;
          if (nextQty <= 0) {
            return null;
          }
          const otherLinesForProduct = prev
            .filter((other) => other.productId === item.productId && other.lineKey !== lineKey)
            .reduce((sum, other) => sum + other.quantity, 0);
          if (otherLinesForProduct + nextQty > item.stockQuantity) {
            toast.error(`Quantity cannot exceed stock (${item.stockQuantity}) for ${item.name}.`, "Stock Limit");
            return item;
          }
          return { ...item, quantity: nextQty };
        })
        .filter(Boolean)
    );
  };

  const removeCartItem = (lineKey) => {
    setCart((prev) => prev.filter((item) => item.lineKey !== lineKey));
  };

  const updateCartItemNote = (lineKey, note) => {
    setCart((prev) =>
      prev.map((item) => (item.lineKey === lineKey ? { ...item, itemNote: note } : item))
    );
  };

  const clearCart = () => {
    setCart([]);
    setDiscountType("FIXED");
    setDiscountAmount("0");
    setOrderType("TAKEAWAY");
    setTableNumber("");
    setOrderNote("");
    setActiveHeldOrder(null);
  };

  const holdCurrentOrder = async (customLabel = "") => {
    if (!cart.length || holdingOrder) {
      return;
    }
    setHoldingOrder(true);
    setErrorMessage("");
    try {
      const payload = {
        label: customLabel || undefined,
        orderType,
        tableNumber: orderType === "DINE_IN" && tableNumber.trim() ? tableNumber.trim() : null,
        customerId: selectedCustomerId ? Number(selectedCustomerId) : null,
        taxRate: Number(taxRate || 0),
        discountType,
        discountValue: Number(discountAmount || 0),
        note: orderNote.trim() || null,
        items: cart.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          itemNote: item.itemNote?.trim() || null,
          modifierOptionIds: item.modifierOptionIds?.length ? item.modifierOptionIds : undefined
        }))
      };
      const response = await heldOrderApi.create(payload);
      if (activeHeldOrder?.id) {
        try {
          await heldOrderApi.remove(activeHeldOrder.id);
        } catch {
          // Previous held order may have already been removed.
        }
      }
      clearCart();
      setPayments([newPaymentLine()]);
      setSelectedCustomerId("");
      await loadHeldOrders();
      toast.success(`Parked "${response?.data?.label || "Order"}" for later.`, "Order Held");
    } catch (error) {
      const msg = getErrorMessage(error, "Failed to hold order.");
      setErrorMessage(msg);
      toast.error(msg, "Hold Failed");
    } finally {
      setHoldingOrder(false);
    }
  };

  const resumeHeldOrder = async (heldOrder) => {
    if (!heldOrder) {
      return;
    }
    let catalogProducts = products;
    try {
      const allRes = await productApi.getAll();
      if (Array.isArray(allRes.data) && allRes.data.length > 0) {
        catalogProducts = allRes.data;
      }
    } catch {
      // Fall back to loaded products.
    }
    const productMap = new Map(catalogProducts.map((p) => [Number(p.id), p]));

    const restoredCart = [];
    let skippedCount = 0;
    for (const item of heldOrder.items || []) {
      const liveProduct = productMap.get(Number(item.productId));
      const liveStock = liveProduct ? Number(liveProduct.stockQuantity || 0) : Number(item.quantity || 1);
      if (liveProduct && (liveProduct.status !== "ACTIVE" || liveStock <= 0)) {
        skippedCount += 1;
        continue;
      }
      const modIds = item.modifierOptionIds || [];
      const delta = Number(item.modifiersPriceDelta || 0);
      const base = Number(liveProduct?.price ?? item.price ?? 0);
      restoredCart.push({
        lineKey: buildCartLineKey(item.productId, modIds),
        productId: Number(item.productId),
        name: liveProduct?.name || item.name,
        sku: liveProduct?.sku || item.sku || "",
        basePrice: base,
        price: Number((base + delta).toFixed(2)),
        quantity: Math.min(Number(item.quantity || 1), Math.max(liveStock, 1)),
        stockQuantity: liveStock,
        reorderLevel: liveProduct?.reorderLevel ?? 5,
        itemNote: item.itemNote || "",
        modifierOptionIds: modIds,
        modifiersSummary: item.modifiersSummary || "",
        modifiersPriceDelta: delta
      });
    }

    setCart(restoredCart);
    setOrderType(heldOrder.orderType || "TAKEAWAY");
    setTableNumber(heldOrder.tableNumber || "");
    setOrderNote(heldOrder.note || "");
    setSelectedCustomerId(heldOrder.customerId ? String(heldOrder.customerId) : "");
    setTaxRate(heldOrder.taxRate != null ? String(heldOrder.taxRate) : "0");
    setDiscountType(heldOrder.discountType || "FIXED");
    setDiscountAmount(heldOrder.discountValue != null ? String(heldOrder.discountValue) : "0");
    setActiveHeldOrder({ id: heldOrder.id, label: heldOrder.label });
    setPayments([newPaymentLine()]);
    setPaymentError("");
    setShowHeldModal(false);

    if (skippedCount > 0) {
      toast.info(
        `Resumed "${heldOrder.label}". ${skippedCount} out-of-stock item(s) were skipped.`,
        "Order Resumed"
      );
    } else {
      toast.success(`Resumed "${heldOrder.label}".`, "Order Resumed");
    }
  };

  const deleteHeldOrder = async (heldOrder) => {
    if (!heldOrder?.id || deletingHeldOrderId) {
      return;
    }
    setDeletingHeldOrderId(heldOrder.id);
    try {
      await heldOrderApi.remove(heldOrder.id);
      if (activeHeldOrder?.id === heldOrder.id) {
        setActiveHeldOrder(null);
      }
      await loadHeldOrders();
      toast.info(`Removed held order "${heldOrder.label}".`, "Held Order Removed");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to delete held order."), "Delete Failed");
    } finally {
      setDeletingHeldOrderId(null);
    }
  };

  const addPaymentLine = () => {
    const prefill = remainingCents > 0 ? fromCents(remainingCents).toFixed(2) : "";
    setPayments((prev) => [...prev, newPaymentLine(prefill)]);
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
          const otherPaidCents = prev
            .filter((item) => item.id !== lineId)
            .reduce((sum, item) => sum + toCents(item.amount), 0);
          const neededCents = Math.max(totalCents - otherPaidCents, 0);
          const resolvedAmount =
            toCents(line.amount) <= 0 && neededCents > 0
              ? fromCents(neededCents).toFixed(2)
              : line.amount;

          let nextLine = { ...line, method: nextMethod, amount: resolvedAmount };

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

        if (field === "amount") {
          const isCleared = String(value ?? "").trim() === "";
          const base =
            isAbaSandboxMethod(line.method) && line.sandboxTransactionId
              ? { ...resetSandboxFields(line), confirmed: false, referenceNumber: "" }
              : line;
          return {
            ...base,
            amount: value,
            amountManuallyEdited: !isCleared
          };
        }

        return { ...line, [field]: value };
      })
    );
    setPaymentError("");
  };

  const removePaymentLine = (lineId) => {
    if (activeAbaModalLineId === lineId) {
      setActiveAbaModalLineId(null);
    }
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
        sandboxMode: String(data.mode || "").toLowerCase(),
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
      const message = sanitizeAbaError(error, "Failed to generate ABA QR.");
      updatePaymentLineState(lineId, (line) => ({
        ...line,
        generatingQr: false,
        sandboxMessage: message
      }));
    }
  };

  const openAbaQrModal = (lineId) => {
    const targetLine = payments.find((line) => line.id === lineId);
    if (!targetLine) {
      return;
    }
    setActiveAbaModalLineId(lineId);
    if (!targetLine.sandboxTransactionId && !targetLine.generatingQr && toCents(targetLine.amount) > 0) {
      createAbaSandboxQr(lineId);
    }
  };

  const openManualKhqrModal = (lineId) => {
    const targetLine = payments.find((line) => line.id === lineId);
    if (!targetLine) {
      return;
    }
    const amount = fromCents(toCents(targetLine.amount));
    if (amount <= 0) {
      setPaymentError("Enter a payment amount greater than zero to show KHQR.");
      return;
    }

    try {
      const refCode =
        String(targetLine.referenceNumber || "").trim() ||
        `KHQR-${String(Date.now()).slice(-8)}`;
      const qrText = generateStoreKhqr({
        settings: resolvedStoreSettings,
        amount,
        currency: currencyCode,
        exchangeRateKhr,
        billNumber: refCode
      });
      if (!qrText) {
        setPaymentError("Configure your Bakong ID or ABA QR in Store Settings first.");
        return;
      }

      updatePaymentLineState(lineId, (line) => ({
        ...line,
        sandboxMode: "khqr_manual",
        sandboxStatus: line.confirmed ? "PAID" : "PENDING",
        sandboxQrText: qrText,
        sandboxQrImageUrl: "",
        sandboxExpiresAt: "",
        sandboxTransactionId: refCode,
        referenceNumber: line.referenceNumber || refCode
      }));
      setPaymentError("");
      setActiveAbaModalLineId(lineId);
    } catch (error) {
      setPaymentError(error?.message || "Failed to generate store KHQR.");
    }
  };

  const confirmManualKhqrPayment = (lineId) => {
    updatePaymentLineState(lineId, (line) => ({
      ...line,
      confirmed: true,
      sandboxStatus: "PAID",
      referenceNumber:
        String(line.referenceNumber || "").trim() ||
        String(line.sandboxTransactionId || "").trim() ||
        `KHQR-${String(Date.now()).slice(-8)}`
    }));
    setPaymentError("");
    toast.success("KHQR payment marked as received.", "Payment Confirmed");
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

      if (isPaid && !targetLine.confirmed) {
        toast.success("ABA PayWay payment confirmed!", "Payment Received");
      }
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

  const simulateMockAbaPaid = async (lineId) => {
    const targetLine = payments.find((line) => line.id === lineId);
    if (!targetLine || !targetLine.sandboxTransactionId || targetLine.simulatingPaid) {
      return;
    }

    updatePaymentLineState(lineId, (line) => ({
      ...line,
      simulatingPaid: true,
      sandboxMessage: ""
    }));

    try {
      const response = await abaPaymentApi.confirmMockAbaPayment(targetLine.sandboxTransactionId, "PAID");
      const data = response?.data || {};
      const status = String(data.paymentStatus || "PAID").toUpperCase();
      const isPaid = status === "PAID" || data.paid === true;
      const resolvedMerchantRefNo = String(data.merchantRefNo || "").trim();

      updatePaymentLineState(lineId, (line) => ({
        ...line,
        simulatingPaid: false,
        sandboxStatus: status,
        sandboxMessage: data.message || "Mock ABA payment confirmed as PAID.",
        sandboxLastCheckedAt: new Date().toISOString(),
        confirmed: isPaid,
        referenceNumber: resolvedMerchantRefNo || line.referenceNumber || ""
      }));
      setPaymentError("");
    } catch (error) {
      const message = sanitizeAbaError(error, "Failed to simulate mock ABA payment.");
      updatePaymentLineState(lineId, (line) => ({
        ...line,
        simulatingPaid: false,
        sandboxMessage: message
      }));
      setPaymentError(message);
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
      const totalRequestedForProduct = cartQuantityByProductId.get(item.productId) || item.quantity;
      if (totalRequestedForProduct > item.stockQuantity) {
        return `Item "${item.name}" exceeds available stock (${item.stockQuantity}).`;
      }
    }

    if (discountType === "PERCENT" && Number(discountAmount || 0) > 100) {
      return "Percentage discount cannot exceed 100%.";
    }

    if (discountCents > filteredCartSubtotalCents + taxCents) {
      return "Discount cannot be greater than subtotal + tax.";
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
          return "Generate ABA PayWay QR before checkout.";
        }
        if (String(payment.sandboxStatus || "").toUpperCase() !== "PAID" || !payment.confirmed) {
          return "ABA PayWay payment must be PAID before checkout.";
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

  const checkoutValidationMessage = checkoutLoading
    ? "Checkout is being processed. Please wait..."
    : validateCheckout();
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
      orderType,
      tableNumber: orderType === "DINE_IN" && tableNumber.trim() ? tableNumber.trim() : null,
      note: orderNote.trim() || null,
      heldOrderId: activeHeldOrder?.id || null,
      items: cart.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        itemNote: item.itemNote?.trim() || null,
        modifierOptionIds: item.modifierOptionIds?.length ? item.modifierOptionIds : undefined
      })),
      taxRate: Number(taxRate || 0),
      discountType,
      discount: discountType === "PERCENT" ? Number(discountAmount || 0) : fromCents(discountCents),
      payments: payments.map((payment) => ({
        paymentMethod: toBackendPaymentMethod(payment.method),
        amount: fromCents(toCents(payment.amount)),
        provider: isAbaManualMethod(payment.method) || isAbaSandboxMethod(payment.method) ? "ABA" : undefined,
        referenceNumber: isAbaManualMethod(payment.method)
          ? String(payment.referenceNumber || "").trim()
          : isAbaSandboxMethod(payment.method)
            ? String(payment.referenceNumber || payment.sandboxTransactionId || "").trim()
            : undefined,
        transactionReference: isAbaManualMethod(payment.method)
          ? String(payment.referenceNumber || "").trim()
          : isAbaSandboxMethod(payment.method)
            ? String(payment.referenceNumber || payment.sandboxTransactionId || "").trim()
            : undefined,
        externalTransactionId: isAbaSandboxMethod(payment.method)
          ? String(payment.sandboxTransactionId || "").trim()
          : undefined,
        qrText: isAbaSandboxMethod(payment.method) ? String(payment.sandboxQrText || "") : undefined,
        expiresAt:
          isAbaSandboxMethod(payment.method) && payment.sandboxExpiresAt ? payment.sandboxExpiresAt : undefined,
        paymentStatus:
          isAbaManualMethod(payment.method) || isAbaSandboxMethod(payment.method)
            ? String(payment.sandboxStatus || "").toUpperCase() === "PAID" || isAbaManualMethod(payment.method)
              ? "PAID"
              : "PENDING"
            : "PAID",
        confirmed:
          isAbaManualMethod(payment.method) || isAbaSandboxMethod(payment.method)
            ? Boolean(payment.confirmed)
            : true
      }))
    };

    const completeOfflineCheckout = async () => {
      const hasDynamicAba = payments.some((line) => isAbaSandboxMethod(line.method));
      if (hasDynamicAba) {
        const msg =
          "Dynamic ABA PayWay QR requires internet. Switch to Cash, Card, or ABA QR Manual while offline.";
        setPaymentError(msg);
        toast.error(msg, "Internet Required");
        return;
      }

      const now = new Date();
      const yyyymmdd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
        now.getDate()
      ).padStart(2, "0")}`;
      const existingQueue = await getPendingOfflineSales();
      const seq = existingQueue.length + 1;
      const localOrderNumber = `OFF-${yyyymmdd}-${String(seq).padStart(3, "0")}`;
      const selectedCustomer = customers.find((c) => String(c.id) === String(selectedCustomerId));

      const offlineReceipt = {
        id: null,
        offlinePending: true,
        orderNumber: localOrderNumber,
        queueNumber: seq,
        orderType,
        tableNumber: orderType === "DINE_IN" && tableNumber.trim() ? tableNumber.trim() : null,
        note: orderNote.trim() || null,
        customerName: selectedCustomer?.name || "Walk-in Customer",
        cashierName: user?.name || currentSession?.cashierName || "Cashier",
        subtotal: fromCents(filteredCartSubtotalCents),
        tax: fromCents(taxCents),
        discount: fromCents(discountCents),
        total: fromCents(totalCents),
        paidAmount: fromCents(totalPaidCents),
        changeAmount: fromCents(changeCents),
        refundedTotal: 0,
        status: "COMPLETED",
        paymentMethod: payload.payments[0]?.paymentMethod || "CASH",
        saleDate: now.toISOString(),
        items: cart.map((item, idx) => ({
          id: `offline-${idx}`,
          productId: item.productId,
          productName: item.name,
          price: item.price,
          quantity: item.quantity,
          lineTotal: Number((item.price * item.quantity).toFixed(2)),
          itemNote: item.itemNote || null,
          modifiersSummary: item.modifiersSummary || null
        })),
        paymentTransactions: payload.payments.map((p, idx) => ({
          id: `offline-pay-${idx}`,
          paymentMethod: p.paymentMethod,
          amount: p.amount,
          receivedAmount: p.amount,
          changeAmount: idx === 0 && p.paymentMethod === "CASH" ? fromCents(changeCents) : 0,
          provider: p.provider || null,
          referenceNumber: p.referenceNumber || null,
          paymentStatus: "PAID",
          status: "SUCCESS"
        }))
      };

      await enqueueOfflineSale({
        localOrderNumber,
        payload,
        receiptPreview: offlineReceipt
      });

      // Decrement cached & visible product stock locally so offline cashier won't oversell.
      const deductedByProduct = new Map();
      cart.forEach((item) => {
        deductedByProduct.set(
          item.productId,
          (deductedByProduct.get(item.productId) || 0) + item.quantity
        );
      });
      setProducts((prev) =>
        prev.map((p) => {
          const used = deductedByProduct.get(p.id) || 0;
          return used > 0 ? { ...p, stockQuantity: Math.max((p.stockQuantity || 0) - used, 0) } : p;
        })
      );
      const cachedProducts = await loadOfflineCache("products", []);
      if (Array.isArray(cachedProducts) && cachedProducts.length) {
        await saveOfflineCache(
          "products",
          cachedProducts.map((p) => {
            const used = deductedByProduct.get(p.id) || 0;
            return used > 0 ? { ...p, stockQuantity: Math.max((p.stockQuantity || 0) - used, 0) } : p;
          })
        );
      }

      await refreshPendingOfflineSales();
      setActiveAbaModalLineId(null);
      setReceiptSale(offlineReceipt);
      clearCart();
      setPayments([newPaymentLine()]);
      setSelectedCustomerId("");
      setCustomerKeyword("");
      toast.info(
        `Saved ${localOrderNumber} offline. It will auto-sync once internet returns.`,
        "Saved Offline"
      );
    };

    setCheckoutLoading(true);
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setIsOffline(true);
        await completeOfflineCheckout();
        return;
      }

      const response = await saleApi.checkout(payload);
      setIsOffline(false);
      setActiveAbaModalLineId(null);
      setReceiptSale(response.data);
      clearCart();
      setPayments([newPaymentLine()]);
      setSelectedCustomerId("");
      setCustomerKeyword("");
      toast.success(
        `Sale ${response.data?.orderNumber || ""}${response.data?.queueNumber ? ` (#${String(response.data.queueNumber).padStart(3, "0")})` : ""} completed!`,
        "Checkout Complete"
      );
      await Promise.all([
        fetchProducts({ reset: true }),
        fetchCustomers(""),
        loadCurrentCashSession(),
        loadHeldOrders()
      ]);
    } catch (error) {
      if (isNetworkError(error)) {
        setIsOffline(true);
        await completeOfflineCheckout();
        return;
      }
      const message = sanitizeAbaError(error, "Checkout failed.");
      setPaymentError(message);
      toast.error(message, "Checkout Failed");
      if (message.toLowerCase().includes("no open cash session")) {
        setCashSessionRequired(true);
        setCashSessionNotice("No open cash session. Please open a cash session before checkout.");
      }
    } finally {
      setCheckoutLoading(false);
    }
  };

  const activeAbaModalLine = useMemo(
    () => payments.find((line) => line.id === activeAbaModalLineId) || null,
    [payments, activeAbaModalLineId]
  );

  // Publish live state to the second-screen Customer-Facing Display (/display)
  useEffect(() => {
    const basePayload = {
      shopName: resolvedStoreSettings?.shopName || "BrownPOS Cafe",
      currencyCode,
      exchangeRateKhr,
      orderType,
      tableNumber
    };

    if (receiptSale) {
      publishCustomerDisplayState({
        ...basePayload,
        mode: "COMPLETED",
        completedSale: {
          orderNumber: receiptSale.orderNumber,
          queueNumber: receiptSale.queueNumber,
          orderType: receiptSale.orderType,
          tableNumber: receiptSale.tableNumber,
          total: receiptSale.total,
          paidAmount: receiptSale.paidAmount,
          changeAmount: receiptSale.changeAmount
        }
      });
      return;
    }

    if (cart.length === 0) {
      publishCustomerDisplayState({
        ...basePayload,
        mode: "IDLE",
        items: [],
        subtotalAmount: 0,
        taxAmount: 0,
        discountValue: 0,
        totalAmount: 0
      });
      return;
    }

    const mode = activeAbaModalLine ? "ABA_QR" : "ORDERING";
    publishCustomerDisplayState({
      ...basePayload,
      mode,
      items: cart.map((item) => ({
        lineKey: item.lineKey,
        productId: item.productId,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        modifiersSummary: item.modifiersSummary || "",
        itemNote: item.itemNote || ""
      })),
      subtotalAmount: fromCents(filteredCartSubtotalCents),
      taxAmount: fromCents(taxCents),
      discountValue: fromCents(discountCents),
      totalAmount: fromCents(totalCents),
      abaQr: activeAbaModalLine
        ? {
            amount: Number(activeAbaModalLine.amount || fromCents(totalCents)),
            status: activeAbaModalLine.sandboxStatus || "PENDING",
            mode: activeAbaModalLine.sandboxMode || "",
            merchantName:
              resolvedStoreSettings?.khqrMerchantName ||
              resolvedStoreSettings?.shopName ||
              "BrownPOS Cafe",
            transactionId: activeAbaModalLine.sandboxTransactionId || "",
            qrText: activeAbaModalLine.sandboxQrText || "",
            qrImageUrl: activeAbaModalLine.sandboxQrImageUrl || "",
            expiresAt: activeAbaModalLine.sandboxExpiresAt || ""
          }
        : null
    });
  }, [
    cart,
    orderType,
    tableNumber,
    filteredCartSubtotalCents,
    taxCents,
    discountCents,
    totalCents,
    activeAbaModalLine,
    receiptSale,
    currencyCode,
    exchangeRateKhr,
    resolvedStoreSettings?.shopName
  ]);

  const totalCartItemsCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const scrollToCartSection = () => {
    cartSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  if (loading) {
    return <Loading text="Loading POS checkout..." />;
  }

  return (
    <section className={`space-y-4 ${cart.length > 0 ? "pb-24 xl:pb-0" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brownpos-200/80 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Wallet className={`h-4 w-4 ${currentSession ? "text-emerald-600" : "text-amber-600"}`} />
            {currentSession ? (
              <span className="text-xs font-semibold text-slate-700">
                Session <span className="font-mono text-emerald-700">{currentSession.sessionNumber}</span>{" "}
                <span className="text-slate-400">({currentSession.cashierName})</span>
              </span>
            ) : (
              <span className="text-xs font-medium text-amber-700">
                {cashSessionNotice || "No open cash session"}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setShowHeldModal(true);
              loadHeldOrders();
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              heldOrders.length > 0
                ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
          >
            <PauseCircle className="h-3.5 w-3.5" />
            <span>Held Orders</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                heldOrders.length > 0 ? "bg-amber-600 text-white" : "bg-slate-200 text-slate-700"
              }`}
            >
              {heldOrders.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => window.open("/display", "brownpos_customer_display", "noopener")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brownpos-300 hover:bg-brownpos-50 hover:text-brownpos-800"
            title="Open live Customer-Facing Display in a second window or monitor"
          >
            <Monitor className="h-3.5 w-3.5" />
            <span>Customer Display</span>
          </button>

          {(isOffline || pendingOfflineSales.length > 0) && (
            <button
              type="button"
              onClick={() => {
                refreshPendingOfflineSales();
                setShowOfflineQueueModal(true);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                isOffline
                  ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                  : "border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100"
              }`}
            >
              {isOffline ? <WifiOff className="h-3.5 w-3.5" /> : <CloudUpload className="h-3.5 w-3.5" />}
              <span>{isOffline ? "Offline" : "Sync Queue"}</span>
              {pendingOfflineSales.length > 0 && (
                <span className="rounded-full bg-amber-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {pendingOfflineSales.length}
                </span>
              )}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <UserRound className="h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={customerKeyword}
              onChange={(event) => setCustomerKeyword(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  fetchCustomers(customerKeyword);
                }
              }}
              placeholder="Filter customer..."
              aria-label="Filter customer"
              className="w-36 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs focus:border-brownpos-500 focus:bg-white focus:outline-none"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => fetchCustomers(customerKeyword)}
              disabled={loadingCustomers}
            >
              Find
            </Button>
          </div>

          <div className="w-48">
            <Select
              value={selectedCustomerId}
              onChange={(event) => setSelectedCustomerId(event.target.value)}
              options={customers.map((customer) => ({
                value: String(customer.id),
                label: `${customer.name}${customer.phone ? ` (${customer.phone})` : ""}`
              }))}
              placeholder="Walk-in Customer"
            />
          </div>
        </div>
      </div>

      <ErrorMessage message={errorMessage} />

      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <ProductCatalogPanel
          products={products}
          categories={categories}
          categoryFilter={categoryFilter}
          productKeyword={productKeyword}
          loadingProducts={loadingProducts}
          hasMoreProducts={hasMoreProducts}
          cartQuantityByProductId={cartQuantityByProductId}
          currencyCode={currencyCode}
          onKeywordChange={setProductKeyword}
          onClearSearch={() => setProductKeyword("")}
          onCategorySelect={setCategoryFilter}
          onQuickAddMatch={handleQuickAddMatch}
          onAddProduct={addProductToCart}
          onLoadMore={() => fetchProducts({ reset: false })}
        />

        <div ref={cartSectionRef} className="scroll-mt-20 space-y-4">
          <CartSummaryPanel
            cart={cart}
            currencyCode={currencyCode}
            exchangeRateKhr={exchangeRateKhr}
            orderType={orderType}
            tableNumber={tableNumber}
            orderNote={orderNote}
            activeHeldLabel={activeHeldOrder?.label || ""}
            holdingOrder={holdingOrder}
            subtotalAmount={fromCents(filteredCartSubtotalCents)}
            taxRate={taxRate}
            discountType={discountType}
            discountAmount={discountAmount}
            taxAmount={fromCents(taxCents)}
            discountValue={fromCents(discountCents)}
            totalAmount={fromCents(totalCents)}
            onOrderTypeChange={setOrderType}
            onTableNumberChange={setTableNumber}
            onOrderNoteChange={setOrderNote}
            onUpdateQuantity={updateCartQuantity}
            onUpdateItemNote={updateCartItemNote}
            onRemoveItem={removeCartItem}
            onClearCart={clearCart}
            onHoldOrder={holdCurrentOrder}
            onTaxRateChange={setTaxRate}
            onDiscountTypeChange={(nextType) => {
              setDiscountType(nextType);
              setDiscountAmount("0");
            }}
            onDiscountChange={setDiscountAmount}
          />

          <PaymentPanel
            payments={payments}
            paymentMethodOptions={paymentMethodOptions}
            abaSandboxEnabled={ABA_PAYWAY_SANDBOX_UI_ENABLED}
            realKhqrConfigured={hasRealKhqrConfigured(resolvedStoreSettings)}
            currencyCode={currencyCode}
            exchangeRateKhr={exchangeRateKhr}
            totalCents={totalCents}
            totalPaidCents={totalPaidCents}
            remainingCents={remainingCents}
            changeCents={changeCents}
            paymentError={paymentError}
            checkoutValidationMessage={checkoutValidationMessage}
            checkoutDisabled={checkoutDisabled}
            checkoutLoading={checkoutLoading}
            isAbaManualMethod={isAbaManualMethod}
            isAbaSandboxMethod={isAbaSandboxMethod}
            toCents={toCents}
            fromCents={fromCents}
            onAddPaymentLine={addPaymentLine}
            onUpdatePaymentLine={updatePaymentLine}
            onRemovePaymentLine={removePaymentLine}
            onOpenAbaQrModal={openAbaQrModal}
            onOpenManualKhqrModal={openManualKhqrModal}
            onCheckout={checkout}
          />
        </div>
      </div>

      <AbaQrPaymentModal
        isOpen={Boolean(activeAbaModalLine)}
        line={activeAbaModalLine}
        currencyCode={currencyCode}
        exchangeRateKhr={exchangeRateKhr}
        canCompleteSale={!checkoutDisabled}
        checkoutLoading={checkoutLoading}
        onClose={() => setActiveAbaModalLineId(null)}
        onGenerateQr={() => activeAbaModalLine && createAbaSandboxQr(activeAbaModalLine.id)}
        onCheckStatus={() => activeAbaModalLine && refreshAbaSandboxStatus(activeAbaModalLine.id)}
        onSimulateMockPaid={() => activeAbaModalLine && simulateMockAbaPaid(activeAbaModalLine.id)}
        onConfirmManualKhqr={() => activeAbaModalLine && confirmManualKhqrPayment(activeAbaModalLine.id)}
        onUpdateReferenceNumber={(value) =>
          activeAbaModalLine && updatePaymentLine(activeAbaModalLine.id, "referenceNumber", value)
        }
        onCompleteSale={checkout}
      />

      <ProductCustomizeModal
        isOpen={Boolean(customizingProduct)}
        product={customizingProduct}
        modifierGroups={customizingProduct ? getModifiersForProduct(customizingProduct) : []}
        remainingStock={
          customizingProduct
            ? Math.max(
                Number(customizingProduct.stockQuantity || 0) -
                  (cartQuantityByProductId.get(customizingProduct.id) || 0),
                0
              )
            : 0
        }
        currencyCode={currencyCode}
        exchangeRateKhr={exchangeRateKhr}
        onClose={() => setCustomizingProduct(null)}
        onConfirm={(configured) => {
          addConfiguredLineToCart(configured);
          setCustomizingProduct(null);
        }}
      />

      <HeldOrdersModal
        isOpen={showHeldModal}
        heldOrders={heldOrders}
        loading={loadingHeldOrders}
        deletingId={deletingHeldOrderId}
        currencyCode={currencyCode}
        exchangeRateKhr={exchangeRateKhr}
        onClose={() => setShowHeldModal(false)}
        onResume={resumeHeldOrder}
        onDelete={deleteHeldOrder}
      />

      <PendingOfflineOrdersModal
        isOpen={showOfflineQueueModal}
        pendingSales={pendingOfflineSales}
        syncing={syncingOffline}
        isOffline={isOffline}
        currencyCode={currencyCode}
        onClose={() => setShowOfflineQueueModal(false)}
        onSyncNow={() => handleSyncOfflineSales({ silentIfEmpty: false })}
        onDiscard={handleDiscardOfflineSale}
      />

      {receiptSale && (
        <Receipt
          sale={receiptSale}
          storeSettings={resolvedStoreSettings}
          onClose={() => setReceiptSale(null)}
        />
      )}

      {/* Mobile / Tablet Sticky Bottom Cart Bar (< xl) */}
      {cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-brownpos-200 bg-white px-4 py-3 xl:hidden">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brownpos-50 text-brownpos-700">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  {totalCartItemsCount} {totalCartItemsCount === 1 ? "item" : "items"} in order
                </p>
                <p className="text-base font-extrabold leading-tight text-ink">
                  {formatCurrency(fromCents(totalCents), currencyCode)}
                  {formatKhrEquivalent(fromCents(totalCents), exchangeRateKhr, currencyCode) && (
                    <span className="ml-1.5 text-xs font-semibold text-brownpos-700">
                      ≈ {formatKhrEquivalent(fromCents(totalCents), exchangeRateKhr, currencyCode)}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <Button size="md" onClick={scrollToCartSection}>
              Review &amp; Pay
              <ArrowDown className="ml-1.5 h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

export default POSPage;
