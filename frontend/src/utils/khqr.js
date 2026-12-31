const BAKONG_ID_REGEX = /^[A-Za-z0-9._-]{1,28}@[A-Za-z0-9]{2,12}$/;
const DEFAULT_DYNAMIC_LIFETIME_MS = 15 * 60 * 1000;
const DEFAULT_EXCHANGE_RATE_KHR = 4100;

function utf8ByteLength(str) {
  return new TextEncoder().encode(str).length;
}

function tlv(tag, value) {
  const text = String(value ?? "");
  const len = utf8ByteLength(text);
  if (len > 99) {
    throw new Error(`KHQR field ${tag} exceeds 99 bytes.`);
  }
  return `${tag}${String(len).padStart(2, "0")}${text}`;
}

export function computeCrc16CcittFalse(input) {
  const bytes = new TextEncoder().encode(String(input ?? ""));
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i += 1) {
    crc ^= (bytes[i] & 0xff) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function parseTopLevelTlv(raw) {
  const text = String(raw || "").trim();
  const entries = [];
  let index = 0;
  while (index < text.length) {
    if (index + 4 > text.length) {
      throw new Error("Invalid KHQR string: truncated TLV header.");
    }
    const tag = text.slice(index, index + 2);
    const lenText = text.slice(index + 2, index + 4);
    if (!/^\d{2}$/.test(lenText)) {
      throw new Error(`Invalid KHQR string: non-numeric length for tag ${tag}.`);
    }
    const length = Number(lenText);
    const start = index + 4;
    const end = start + length;
    if (end > text.length) {
      throw new Error(`Invalid KHQR string: length out of bounds for tag ${tag}.`);
    }
    entries.push([tag, text.slice(start, end)]);
    index = end;
  }
  return entries;
}

function sanitizeAscii(raw, maxLen) {
  return String(raw || "")
    .replace(/[^\x20-\x7E]/g, "")
    .trim()
    .slice(0, maxLen)
    .trim();
}

function normalizeCurrency(currency) {
  return String(currency || "USD").trim().toUpperCase() === "KHR" ? "KHR" : "USD";
}

function resolveExchangeRate(exchangeRateKhr) {
  const parsed = Number(exchangeRateKhr);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_EXCHANGE_RATE_KHR;
}

function convertAmountBetweenCurrencies(amount, fromCurrency, toCurrency, exchangeRateKhr) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) {
    return 0;
  }
  const rate = resolveExchangeRate(exchangeRateKhr);
  if (fromCurrency === "USD" && toCurrency === "KHR") {
    return Math.round(num * rate);
  }
  if (fromCurrency === "KHR" && toCurrency === "USD") {
    return Number((num / rate).toFixed(2));
  }
  return toCurrency === "KHR" ? Math.round(num) : Number(num.toFixed(2));
}

function formatKhqrAmount(amount, currency) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) {
    return null;
  }
  if (currency === "KHR") {
    return String(Math.round(num));
  }
  return num.toFixed(2);
}

function buildDynamicTimestampTag(nowMs = Date.now(), lifetimeMs = DEFAULT_DYNAMIC_LIFETIME_MS) {
  const created = String(Math.floor(nowMs));
  const expires = String(Math.floor(nowMs + Math.max(60000, lifetimeMs)));
  return tlv("00", created) + tlv("01", expires);
}

export function validateBakongAccountId(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) {
    return "";
  }
  if (trimmed.length > 32 || !BAKONG_ID_REGEX.test(trimmed)) {
    return "Bakong Account ID must look like 'yourname@abaa' or 'shop@aclb'.";
  }
  return "";
}

export function validateStaticKhqrPayload(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) {
    return "";
  }
  try {
    const entries = parseTopLevelTlv(trimmed);
    const map = new Map(entries);
    if (map.get("00") !== "01") {
      return "KHQR string must start with 000201.";
    }
    if (!map.has("29") && !map.has("30")) {
      return "KHQR string is missing the Bakong/ABA account block (tag 29 or 30).";
    }
    return "";
  } catch (error) {
    return error?.message || "Invalid KHQR string.";
  }
}

export function parseKhqrDetails(raw) {
  const trimmed = String(raw || "").trim();
  const validationError = validateStaticKhqrPayload(trimmed);
  if (validationError) {
    throw new Error(validationError);
  }

  const map = new Map(parseTopLevelTlv(trimmed));
  const accountBlockRaw = map.get("29") || map.get("30") || "";
  let rawSubAccountId = "";
  let acquiringBank = "";
  if (accountBlockRaw) {
    try {
      const subMap = new Map(parseTopLevelTlv(accountBlockRaw));
      rawSubAccountId = String(subMap.get("00") || "").trim();
      acquiringBank = String(subMap.get("02") || "").trim();
    } catch {
      // Preserve raw static payload even if subtags use bank-specific encoding.
    }
  }

  const bakongAccountId = !validateBakongAccountId(rawSubAccountId) ? rawSubAccountId : "";
  const merchantName = sanitizeAscii(map.get("59") || "", 25);
  const merchantCity = sanitizeAscii(map.get("60") || "", 15) || "Phnom Penh";
  const currencyCode = map.get("53") === "116" ? "KHR" : "USD";
  const parsedAmount = map.has("54") ? Number(map.get("54")) : null;

  return {
    staticPayload: trimmed,
    bakongAccountId,
    rawAccountIdentifier: rawSubAccountId,
    acquiringBank,
    merchantName,
    merchantCity,
    currencyCode,
    amount: Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : null,
    isDynamic: map.get("01") === "12",
    accountTag: map.has("30") ? "30" : "29"
  };
}

export function hasRealKhqrConfigured(settings) {
  return Boolean(
    String(settings?.khqrStaticPayload || "").trim() ||
      String(settings?.khqrAccountId || "").trim()
  );
}

export function buildKhqrFromStaticPayloadWithDetails({
  staticPayload,
  amount,
  currency = "USD",
  exchangeRateKhr = DEFAULT_EXCHANGE_RATE_KHR,
  billNumber = ""
}) {
  const validationError = validateStaticKhqrPayload(staticPayload);
  if (validationError) {
    throw new Error(validationError);
  }

  const normalizedOrderCurrency = normalizeCurrency(currency);
  const originalEntries = parseTopLevelTlv(staticPayload);
  const originalMap = new Map(originalEntries);

  // Preserve the bank account's native currency (Tag 53: 116 = KHR, 840 = USD)
  const tag53 = originalMap.get("53");
  const nativeQrCurrency = tag53 === "116" ? "KHR" : tag53 === "840" ? "USD" : normalizedOrderCurrency;
  const convertedAmount = convertAmountBetweenCurrencies(
    amount,
    normalizedOrderCurrency,
    nativeQrCurrency,
    exchangeRateKhr
  );
  const formattedAmount = formatKhqrAmount(convertedAmount, nativeQrCurrency);
  const hasAmount = Boolean(formattedAmount);

  const rebuilt = new Map();
  for (const [tag, value] of originalEntries) {
    // Strip CRC (recomputed), old Tag 99 (rebuilt for dynamic), Tag 54 (reinserted cleanly),
    // and Tag 39 (ABA static 2CCY tag which conflicts with dynamic fixed-amount QR)
    if (tag === "63" || tag === "99" || tag === "54" || (hasAmount && tag === "39")) {
      continue;
    }
    if (tag === "01") {
      rebuilt.set("01", hasAmount ? "12" : "11");
      continue;
    }
    if (tag === "53") {
      rebuilt.set("53", nativeQrCurrency === "KHR" ? "116" : "840");
      continue;
    }
    rebuilt.set(tag, value);
  }

  if (!rebuilt.has("00")) {
    rebuilt.set("00", "01");
  }
  rebuilt.set("01", hasAmount ? "12" : "11");
  rebuilt.set("53", nativeQrCurrency === "KHR" ? "116" : "840");

  const ordered = new Map();
  for (const [tag, value] of rebuilt.entries()) {
    ordered.set(tag, value);
    if (tag === "53" && hasAmount) {
      ordered.set("54", formattedAmount);
    }
  }
  if (hasAmount && !ordered.has("54")) {
    ordered.set("54", formattedAmount);
  }

  const cleanBill = sanitizeAscii(billNumber, 25);
  if (cleanBill) {
    const subTags = new Map();
    if (ordered.has("62")) {
      try {
        for (const [subTag, subVal] of parseTopLevelTlv(ordered.get("62"))) {
          subTags.set(subTag, subVal);
        }
      } catch {
        // Replace malformed tag 62 cleanly.
      }
    }
    subTags.set("01", cleanBill);
    let serialized62 = "";
    for (const [subTag, subVal] of subTags.entries()) {
      serialized62 += tlv(subTag, subVal);
    }
    ordered.set("62", serialized62);
  }

  // Mandatory Tag 99 timestamp for NBC Bakong dynamic KHQR (010212)
  if (hasAmount) {
    ordered.set("99", buildDynamicTimestampTag());
  }

  let body = "";
  for (const [tag, value] of ordered.entries()) {
    body += tlv(tag, value);
  }
  body += "6304";
  const qrText = body + computeCrc16CcittFalse(body);

  return {
    qrText,
    qrAmount: convertedAmount,
    qrCurrency: nativeQrCurrency,
    nativeCurrency: nativeQrCurrency
  };
}

export function buildKhqrFromStaticPayload(options) {
  return buildKhqrFromStaticPayloadWithDetails(options).qrText;
}

export function buildKhqrFromBakongAccountId({
  bakongAccountId,
  merchantName = "BrownPOS Cafe",
  merchantCity = "Phnom Penh",
  amount,
  currency = "USD",
  billNumber = ""
}) {
  const validationError = validateBakongAccountId(bakongAccountId);
  if (validationError) {
    throw new Error(validationError);
  }

  const trimmedId = String(bakongAccountId).trim();
  const normalizedCurrency = normalizeCurrency(currency);
  const formattedAmount = formatKhqrAmount(amount, normalizedCurrency);
  const hasAmount = Boolean(formattedAmount);
  const cleanName = sanitizeAscii(merchantName, 25) || "BrownPOS Cafe";
  const cleanCity = sanitizeAscii(merchantCity, 15) || "Phnom Penh";
  const cleanBill = sanitizeAscii(billNumber, 25);

  let body = "";
  body += tlv("00", "01");
  body += tlv("01", hasAmount ? "12" : "11");
  body += tlv("29", tlv("00", trimmedId));
  body += tlv("52", "5999");
  body += tlv("53", normalizedCurrency === "KHR" ? "116" : "840");
  if (hasAmount) {
    body += tlv("54", formattedAmount);
  }
  body += tlv("58", "KH");
  body += tlv("59", cleanName);
  body += tlv("60", cleanCity);
  if (cleanBill) {
    body += tlv("62", tlv("01", cleanBill));
  }
  if (hasAmount) {
    body += tlv("99", buildDynamicTimestampTag());
  }
  body += "6304";
  return body + computeCrc16CcittFalse(body);
}

export function generateStoreKhqrDetails({
  settings,
  amount,
  currency = "USD",
  exchangeRateKhr,
  billNumber = "",
  useOriginalStatic = false
}) {
  const staticPayload = String(settings?.khqrStaticPayload || "").trim();
  const bakongAccountId = String(settings?.khqrAccountId || "").trim();
  const merchantName =
    String(settings?.khqrMerchantName || "").trim() ||
    String(settings?.shopName || "").trim() ||
    "BrownPOS Cafe";
  const merchantCity = String(settings?.khqrMerchantCity || "").trim() || "Phnom Penh";
  const rate = resolveExchangeRate(exchangeRateKhr ?? settings?.exchangeRateKhr);
  const normalizedOrderCurrency = normalizeCurrency(currency);

  if (staticPayload) {
    if (useOriginalStatic) {
      const parsed = parseKhqrDetails(staticPayload);
      const nativeCurrency = parsed.currencyCode;
      const converted = convertAmountBetweenCurrencies(amount, normalizedOrderCurrency, nativeCurrency, rate);
      return {
        qrText: staticPayload,
        qrAmount: converted,
        qrCurrency: nativeCurrency,
        nativeCurrency,
        isStaticFallback: true
      };
    }

    const built = buildKhqrFromStaticPayloadWithDetails({
      staticPayload,
      amount,
      currency: normalizedOrderCurrency,
      exchangeRateKhr: rate,
      billNumber
    });
    return {
      ...built,
      isStaticFallback: false
    };
  }

  if (bakongAccountId) {
    const normalizedAmount = convertAmountBetweenCurrencies(
      amount,
      normalizedOrderCurrency,
      normalizedOrderCurrency,
      rate
    );
    const qrText = buildKhqrFromBakongAccountId({
      bakongAccountId,
      merchantName,
      merchantCity,
      amount: normalizedAmount,
      currency: normalizedOrderCurrency,
      billNumber
    });
    return {
      qrText,
      qrAmount: normalizedAmount,
      qrCurrency: normalizedOrderCurrency,
      nativeCurrency: normalizedOrderCurrency,
      isStaticFallback: false
    };
  }

  return null;
}

export function generateStoreKhqr(options) {
  const result = generateStoreKhqrDetails(options);
  return result ? result.qrText : "";
}
