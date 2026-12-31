package com.brownpos.backend.util;

import com.brownpos.backend.exception.BadRequestException;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Generates and patches NBC / EMVCo Merchant-Presented KHQR payloads with valid CRC-16/CCITT-FALSE checksums.
 * Supports:
 * 1) Injecting a dynamic transaction amount + bill reference + mandatory Tag 99 timestamps into an existing
 *    static ABA / Bakong KHQR payload while preserving its bank-issued Tag 29/30 block and native currency (Tag 53).
 * 2) Building a fresh NBC Bakong Individual KHQR (Tag 29) from a Bakong Account ID (e.g. "shop@abaa").
 */
public final class KhqrPayloadGenerator {

    private static final Pattern BAKONG_ID_PATTERN = Pattern.compile("^[A-Za-z0-9._-]{1,28}@[A-Za-z0-9]{2,12}$");
    private static final int MAX_BAKONG_ID_LENGTH = 32;
    private static final int MAX_MERCHANT_NAME_LENGTH = 25;
    private static final int MAX_MERCHANT_CITY_LENGTH = 15;
    private static final int MAX_BILL_NUMBER_LENGTH = 25;
    private static final long DEFAULT_DYNAMIC_LIFETIME_MS = 15L * 60L * 1000L;
    private static final BigDecimal DEFAULT_EXCHANGE_RATE_KHR = new BigDecimal("4100");

    private KhqrPayloadGenerator() {
    }

    public record GeneratedKhqr(String qrText, BigDecimal amount, String currency) {
    }

    /**
     * Generates a valid KHQR payload (returning the resolved currency & converted amount alongside qrText).
     * When a static KHQR template is configured, its native currency (Tag 53: 116=KHR or 840=USD) is always preserved
     * and the order amount is automatically converted using exchangeRateKhr when needed.
     */
    public static GeneratedKhqr generateWithDetails(
            String staticPayload,
            String bakongAccountId,
            String merchantName,
            String merchantCity,
            BigDecimal amount,
            String orderCurrency,
            BigDecimal exchangeRateKhr,
            String billNumber
    ) {
        if (StringUtils.hasText(staticPayload)) {
            return buildFromStaticPayloadWithDetails(staticPayload, amount, orderCurrency, exchangeRateKhr, billNumber);
        }
        if (StringUtils.hasText(bakongAccountId)) {
            String normalizedCurrency = normalizeCurrency(orderCurrency);
            BigDecimal normalizedAmount = normalizeAmountForCurrency(amount, normalizedCurrency);
            String qrText = buildFromBakongAccountId(
                    bakongAccountId,
                    merchantName,
                    merchantCity,
                    normalizedAmount,
                    normalizedCurrency,
                    billNumber
            );
            return new GeneratedKhqr(qrText, normalizedAmount, normalizedCurrency);
        }
        return null;
    }

    public static String generate(
            String staticPayload,
            String bakongAccountId,
            String merchantName,
            String merchantCity,
            BigDecimal amount,
            String currency,
            String billNumber
    ) {
        GeneratedKhqr generated = generateWithDetails(
                staticPayload,
                bakongAccountId,
                merchantName,
                merchantCity,
                amount,
                currency,
                DEFAULT_EXCHANGE_RATE_KHR,
                billNumber
        );
        return generated == null ? null : generated.qrText();
    }

    public static void validateStaticPayload(String rawPayload) {
        if (!StringUtils.hasText(rawPayload)) {
            return;
        }
        Map<String, String> tags = parseTopLevelTlv(rawPayload.trim());
        if (!"01".equals(tags.get("00"))) {
            throw new BadRequestException("Invalid KHQR string: must start with payload format indicator 000201.");
        }
        if (!tags.containsKey("29") && !tags.containsKey("30")) {
            throw new BadRequestException("Invalid KHQR string: missing Bakong/ABA account block (tag 29 or 30).");
        }
    }

    public static void validateBakongAccountId(String rawAccountId) {
        if (!StringUtils.hasText(rawAccountId)) {
            return;
        }
        String trimmed = rawAccountId.trim();
        if (trimmed.length() > MAX_BAKONG_ID_LENGTH || !BAKONG_ID_PATTERN.matcher(trimmed).matches()) {
            throw new BadRequestException(
                    "Invalid Bakong Account ID format. Expected format like 'yourname@abaa' or 'shop@aclb'."
            );
        }
    }

    public static GeneratedKhqr buildFromStaticPayloadWithDetails(
            String rawPayload,
            BigDecimal amount,
            String orderCurrency,
            BigDecimal exchangeRateKhr,
            String billNumber
    ) {
        validateStaticPayload(rawPayload);
        Map<String, String> originalTags = parseTopLevelTlv(rawPayload.trim());

        String normalizedOrderCurrency = normalizeCurrency(orderCurrency);
        // Preserve the bank account's native currency from Tag 53 (116 = KHR, 840 = USD)
        String nativeQrCurrency = resolveNativeQrCurrency(originalTags.get("53"), normalizedOrderCurrency);
        BigDecimal convertedAmount = convertAmount(amount, normalizedOrderCurrency, nativeQrCurrency, exchangeRateKhr);
        String formattedAmount = formatAmount(convertedAmount, nativeQrCurrency);
        boolean hasPositiveAmount = formattedAmount != null;

        Map<String, String> rebuilt = new LinkedHashMap<>();
        for (Map.Entry<String, String> entry : originalTags.entrySet()) {
            String tag = entry.getKey();
            // Skip CRC (recomputed), old Tag 99 (regenerated for dynamic), Tag 54 (reinserted cleanly),
            // and Tag 39 (ABA static 2CCY dual-currency routing tag which conflicts with dynamic fixed-amount QR)
            if ("63".equals(tag) || "99".equals(tag) || "54".equals(tag) || (hasPositiveAmount && "39".equals(tag))) {
                continue;
            }
            if ("01".equals(tag)) {
                rebuilt.put("01", hasPositiveAmount ? "12" : "11");
                continue;
            }
            if ("53".equals(tag)) {
                rebuilt.put("53", "KHR".equals(nativeQrCurrency) ? "116" : "840");
                continue;
            }
            rebuilt.put(tag, entry.getValue());
        }

        rebuilt.putIfAbsent("00", "01");
        rebuilt.put("01", hasPositiveAmount ? "12" : "11");
        rebuilt.put("53", "KHR".equals(nativeQrCurrency) ? "116" : "840");

        // Rebuild in clean EMVCo tag order so Tag 54 sits right after Tag 53 and Tag 99 right before CRC
        Map<String, String> ordered = new LinkedHashMap<>();
        for (Map.Entry<String, String> entry : rebuilt.entrySet()) {
            ordered.put(entry.getKey(), entry.getValue());
            if ("53".equals(entry.getKey()) && hasPositiveAmount) {
                ordered.put("54", formattedAmount);
            }
        }
        if (hasPositiveAmount && !ordered.containsKey("54")) {
            ordered.put("54", formattedAmount);
        }

        String sanitizedBill = sanitizeAscii(billNumber, MAX_BILL_NUMBER_LENGTH);
        if (StringUtils.hasText(sanitizedBill)) {
            Map<String, String> tag62 = ordered.containsKey("62")
                    ? safeParseSubTlv(ordered.get("62"))
                    : new LinkedHashMap<>();
            tag62.put("01", sanitizedBill);
            ordered.put("62", serializeTlvMap(tag62));
        }

        // Tag 99 (creation + expiration timestamp in ms) is mandatory for NBC Bakong dynamic KHQR (010212)
        if (hasPositiveAmount) {
            ordered.put("99", buildDynamicTimestampTag(System.currentTimeMillis(), DEFAULT_DYNAMIC_LIFETIME_MS));
        }

        String withoutCrc = serializeTlvMap(ordered) + "6304";
        String finalQr = withoutCrc + computeCrc16CcittFalse(withoutCrc);
        return new GeneratedKhqr(finalQr, convertedAmount, nativeQrCurrency);
    }

    public static String buildFromStaticPayload(
            String rawPayload,
            BigDecimal amount,
            String currency,
            String billNumber
    ) {
        return buildFromStaticPayloadWithDetails(
                rawPayload,
                amount,
                currency,
                DEFAULT_EXCHANGE_RATE_KHR,
                billNumber
        ).qrText();
    }

    public static String buildFromBakongAccountId(
            String bakongAccountId,
            String merchantName,
            String merchantCity,
            BigDecimal amount,
            String currency,
            String billNumber
    ) {
        validateBakongAccountId(bakongAccountId);
        String trimmedAccountId = bakongAccountId.trim();
        String normalizedCurrency = normalizeCurrency(currency);
        String formattedAmount = formatAmount(amount, normalizedCurrency);
        boolean hasPositiveAmount = formattedAmount != null;

        String cleanName = sanitizeAscii(merchantName, MAX_MERCHANT_NAME_LENGTH);
        if (!StringUtils.hasText(cleanName)) {
            cleanName = "BrownPOS Cafe";
        }
        String cleanCity = sanitizeAscii(merchantCity, MAX_MERCHANT_CITY_LENGTH);
        if (!StringUtils.hasText(cleanCity)) {
            cleanCity = "Phnom Penh";
        }

        StringBuilder payload = new StringBuilder();
        payload.append(tlv("00", "01"));
        payload.append(tlv("01", hasPositiveAmount ? "12" : "11"));
        payload.append(tlv("29", tlv("00", trimmedAccountId)));
        payload.append(tlv("52", "5999"));
        payload.append(tlv("53", "KHR".equals(normalizedCurrency) ? "116" : "840"));
        if (hasPositiveAmount) {
            payload.append(tlv("54", formattedAmount));
        }
        payload.append(tlv("58", "KH"));
        payload.append(tlv("59", cleanName));
        payload.append(tlv("60", cleanCity));

        String sanitizedBill = sanitizeAscii(billNumber, MAX_BILL_NUMBER_LENGTH);
        if (StringUtils.hasText(sanitizedBill)) {
            payload.append(tlv("62", tlv("01", sanitizedBill)));
        }

        if (hasPositiveAmount) {
            payload.append(tlv("99", buildDynamicTimestampTag(System.currentTimeMillis(), DEFAULT_DYNAMIC_LIFETIME_MS)));
        }

        payload.append("6304");
        String body = payload.toString();
        return body + computeCrc16CcittFalse(body);
    }

    /**
     * Builds NBC Bakong Tag 99 inner TLV: subtag 00 (creation ms) + subtag 01 (expiration ms).
     */
    static String buildDynamicTimestampTag(long nowMs, long lifetimeMs) {
        String created = String.valueOf(nowMs);
        String expires = String.valueOf(nowMs + Math.max(60_000L, lifetimeMs));
        return tlv("00", created) + tlv("01", expires);
    }

    /**
     * Computes standard EMVCo CRC-16/CCITT-FALSE (polynomial 0x1021, initial value 0xFFFF, no reflection, no final XOR).
     * Standard verification vector: computeCrc16CcittFalse("123456789") == "29B1".
     */
    public static String computeCrc16CcittFalse(String input) {
        byte[] bytes = input.getBytes(StandardCharsets.UTF_8);
        int crc = 0xFFFF;
        for (byte b : bytes) {
            crc ^= (b & 0xFF) << 8;
            for (int bit = 0; bit < 8; bit++) {
                if ((crc & 0x8000) != 0) {
                    crc = ((crc << 1) ^ 0x1021) & 0xFFFF;
                } else {
                    crc = (crc << 1) & 0xFFFF;
                }
            }
        }
        return String.format(Locale.ROOT, "%04X", crc);
    }

    static Map<String, String> parseTopLevelTlv(String raw) {
        Map<String, String> result = new LinkedHashMap<>();
        int index = 0;
        int totalLength = raw.length();
        while (index < totalLength) {
            if (index + 4 > totalLength) {
                throw new BadRequestException("Invalid KHQR string: truncated TLV header at position " + index + ".");
            }
            String tag = raw.substring(index, index + 2);
            String lenText = raw.substring(index + 2, index + 4);
            int length;
            try {
                length = Integer.parseInt(lenText);
            } catch (NumberFormatException ex) {
                throw new BadRequestException("Invalid KHQR string: non-numeric length for tag " + tag + ".");
            }
            int valueStart = index + 4;
            int valueEnd = valueStart + length;
            if (length < 0 || valueEnd > totalLength) {
                throw new BadRequestException("Invalid KHQR string: length out of bounds for tag " + tag + ".");
            }
            result.put(tag, raw.substring(valueStart, valueEnd));
            index = valueEnd;
        }
        return result;
    }

    private static String resolveNativeQrCurrency(String tag53, String fallbackCurrency) {
        if ("116".equals(tag53)) {
            return "KHR";
        }
        if ("840".equals(tag53)) {
            return "USD";
        }
        return fallbackCurrency;
    }

    private static BigDecimal convertAmount(
            BigDecimal amount,
            String sourceCurrency,
            String targetCurrency,
            BigDecimal exchangeRateKhr
    ) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }
        BigDecimal rate = (exchangeRateKhr != null && exchangeRateKhr.compareTo(BigDecimal.ZERO) > 0)
                ? exchangeRateKhr
                : DEFAULT_EXCHANGE_RATE_KHR;

        if ("USD".equals(sourceCurrency) && "KHR".equals(targetCurrency)) {
            return amount.multiply(rate).setScale(0, RoundingMode.HALF_UP);
        }
        if ("KHR".equals(sourceCurrency) && "USD".equals(targetCurrency)) {
            return amount.divide(rate, 2, RoundingMode.HALF_UP);
        }
        return normalizeAmountForCurrency(amount, targetCurrency);
    }

    private static BigDecimal normalizeAmountForCurrency(BigDecimal amount, String currency) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }
        if ("KHR".equals(currency)) {
            return amount.setScale(0, RoundingMode.HALF_UP);
        }
        return amount.setScale(2, RoundingMode.HALF_UP);
    }

    private static Map<String, String> safeParseSubTlv(String raw) {
        try {
            return parseTopLevelTlv(raw);
        } catch (BadRequestException ex) {
            return new LinkedHashMap<>();
        }
    }

    private static String serializeTlvMap(Map<String, String> tags) {
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> entry : tags.entrySet()) {
            if (entry.getValue() != null) {
                sb.append(tlv(entry.getKey(), entry.getValue()));
            }
        }
        return sb.toString();
    }

    private static String tlv(String tag, String value) {
        int byteLen = value.getBytes(StandardCharsets.UTF_8).length;
        if (byteLen > 99) {
            throw new BadRequestException("KHQR field " + tag + " exceeds maximum length of 99 bytes.");
        }
        return tag + String.format(Locale.ROOT, "%02d", byteLen) + value;
    }

    private static String normalizeCurrency(String currency) {
        if (!StringUtils.hasText(currency)) {
            return "USD";
        }
        String normalized = currency.trim().toUpperCase(Locale.ROOT);
        return "KHR".equals(normalized) ? "KHR" : "USD";
    }

    private static String formatAmount(BigDecimal amount, String currency) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        if ("KHR".equals(currency)) {
            return amount.setScale(0, RoundingMode.HALF_UP).toPlainString();
        }
        return amount.setScale(2, RoundingMode.HALF_UP).toPlainString();
    }

    private static String sanitizeAscii(String raw, int maxLen) {
        if (!StringUtils.hasText(raw)) {
            return "";
        }
        String cleaned = raw.replaceAll("[^\\x20-\\x7E]", "").trim();
        if (cleaned.length() > maxLen) {
            return cleaned.substring(0, maxLen).trim();
        }
        return cleaned;
    }
}
