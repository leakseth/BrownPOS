package com.brownpos.backend.service.impl;

import com.brownpos.backend.config.AbaPaywayProperties;
import com.brownpos.backend.dto.AbaCallbackResponse;
import com.brownpos.backend.dto.AbaPaymentStatusResponse;
import com.brownpos.backend.dto.AbaQrRequest;
import com.brownpos.backend.dto.AbaQrResponse;
import com.brownpos.backend.entity.AbaQrPayment;
import com.brownpos.backend.entity.PaymentStatus;
import com.brownpos.backend.entity.PaymentTransaction;
import com.brownpos.backend.entity.PaymentTransactionStatus;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.UnauthorizedException;
import com.brownpos.backend.repository.AbaQrPaymentRepository;
import com.brownpos.backend.repository.PaymentTransactionRepository;
import com.brownpos.backend.dto.StoreSettingResponse;
import com.brownpos.backend.service.AbaPaymentStatusMapper;
import com.brownpos.backend.service.AbaPaymentService;
import com.brownpos.backend.service.AbaPaywayClient;
import com.brownpos.backend.service.AbaPaywayClientException;
import com.brownpos.backend.service.AbaSignatureService;
import com.brownpos.backend.service.StoreSettingService;
import com.brownpos.backend.util.KhqrPayloadGenerator;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

@Service
public class AbaPaymentServiceImpl implements AbaPaymentService {

    private static final Logger log = LoggerFactory.getLogger(AbaPaymentServiceImpl.class);
    private static final String PROVIDER = "ABA";
    private static final String NOT_CONFIGURED_MESSAGE = "ABA credentials are not configured";
    private static final String NOT_PAID_MESSAGE = "ABA payment is not completed yet.";
    private static final String INVALID_API_URL_MESSAGE = "ABA PayWay API URL is invalid";
    private static final String CALLBACK_URL_MISSING_MESSAGE = "ABA callback URL is missing";
    private static final String CONNECTION_ERROR_MESSAGE = "Unable to connect to ABA PayWay sandbox";
    private static final DateTimeFormatter REQUEST_TIME_FORMATTER = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
    private static final DateTimeFormatter PAYWAY_TIME_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final Set<String> SUPPORTED_CURRENCIES = Set.of("USD", "KHR");
    private static final int DEFAULT_QR_LIFETIME_MINUTES = 6;
    private static final String CALLBACK_SIGNATURE_HEADER = "X-PAYWAY-HMAC-SHA512";
    private static final int MAX_TRAN_ID_LENGTH = 20;
    private static final int MAX_MERCHANT_REF_LENGTH = 64;
    private static final String GENERATE_QR_ENDPOINT_PATH = "/api/payment-gateway/v1/payments/generate-qr";
    private static final String REDACTED_FIELD = "[redacted]";
    private static final String QR_HASH_STRATEGY_OFFICIAL_QR_ORDER = "official-qr-order";
    private static final String QR_HASH_STRATEGY_POSTED_ORDER = "posted-order";
    private static final String QR_HASH_STRATEGY_CURRENT_ORDER = "current-order";
    private static final String QR_HASH_STRATEGY_DOCS_CORE_ORDER = "docs-core-order";
    private static final String QR_HASH_STRATEGY_DOCS_SAMPLE_ORDER = "docs-sample-order";
    private static final String QR_HASH_STRATEGY_ALPHABETICAL_ORDER = "alphabetical-order";
    private static final String QR_REQUEST_MODE_OFFICIAL_SAMPLE = "official-sample";
    private static final String QR_NULL_HASH_MODE_SKIP = "skip";
    private static final List<String> OFFICIAL_QR_HASH_FIELD_SEQUENCE = List.of(
            "req_time",
            "merchant_id",
            "tran_id",
            "amount",
            "items",
            "first_name",
            "last_name",
            "email",
            "phone",
            "purchase_type",
            "payment_option",
            "callback_url",
            "return_deeplink",
            "currency",
            "custom_fields",
            "return_params",
            "payout",
            "lifetime",
            "qr_image_template"
    );
    private static final List<String> OFFICIAL_SAMPLE_FIELD_SEQUENCE = List.of(
            "req_time",
            "merchant_id",
            "tran_id",
            "first_name",
            "last_name",
            "email",
            "phone",
            "amount",
            "purchase_type",
            "payment_option",
            "items",
            "currency",
            "callback_url",
            "return_deeplink",
            "custom_fields",
            "return_params",
            "payout",
            "lifetime",
            "qr_image_template"
    );
    private static final List<String> CURRENT_HASH_FIELD_SEQUENCE = List.of(
            "req_time",
            "merchant_id",
            "tran_id",
            "first_name",
            "last_name",
            "email",
            "phone",
            "amount",
            "purchase_type",
            "payment_option",
            "items",
            "currency",
            "callback_url",
            "return_params",
            "lifetime"
    );
    private static final List<String> DOCS_CORE_HASH_FIELD_SEQUENCE = List.of(
            "req_time",
            "merchant_id",
            "tran_id",
            "amount",
            "items",
            "currency",
            "payment_option",
            "callback_url"
    );
    private static final List<String> DOCS_SAMPLE_HASH_FIELD_SEQUENCE = List.of(
            "req_time",
            "merchant_id",
            "tran_id",
            "first_name",
            "last_name",
            "email",
            "phone",
            "amount",
            "purchase_type",
            "payment_option",
            "items",
            "currency",
            "callback_url"
    );
    private static final Set<String> MINIMUM_REQUIRED_QR_HASH_FIELDS = Set.of(
            "req_time",
            "merchant_id",
            "tran_id",
            "amount",
            "items",
            "currency",
            "payment_option"
    );
    private static final SecureRandom RANDOM = new SecureRandom();

    private final AbaPaywayProperties abaPaywayProperties;
    private final AbaPaywayClient abaPaywayClient;
    private final AbaSignatureService abaSignatureService;
    private final AbaPaymentStatusMapper abaPaymentStatusMapper;
    private final AbaQrPaymentRepository abaQrPaymentRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;
    private final ObjectMapper objectMapper;
    private final StoreSettingService storeSettingService;

    @Autowired
    public AbaPaymentServiceImpl(
            AbaPaywayProperties abaPaywayProperties,
            AbaPaywayClient abaPaywayClient,
            AbaSignatureService abaSignatureService,
            AbaPaymentStatusMapper abaPaymentStatusMapper,
            AbaQrPaymentRepository abaQrPaymentRepository,
            PaymentTransactionRepository paymentTransactionRepository,
            ObjectMapper objectMapper,
            StoreSettingService storeSettingService
    ) {
        this.abaPaywayProperties = abaPaywayProperties;
        this.abaPaywayClient = abaPaywayClient;
        this.abaSignatureService = abaSignatureService;
        this.abaPaymentStatusMapper = abaPaymentStatusMapper;
        this.abaQrPaymentRepository = abaQrPaymentRepository;
        this.paymentTransactionRepository = paymentTransactionRepository;
        this.objectMapper = objectMapper;
        this.storeSettingService = storeSettingService;
    }

    public AbaPaymentServiceImpl(
            AbaPaywayProperties abaPaywayProperties,
            AbaPaywayClient abaPaywayClient,
            AbaSignatureService abaSignatureService,
            AbaPaymentStatusMapper abaPaymentStatusMapper,
            AbaQrPaymentRepository abaQrPaymentRepository,
            PaymentTransactionRepository paymentTransactionRepository,
            ObjectMapper objectMapper
    ) {
        this(
                abaPaywayProperties,
                abaPaywayClient,
                abaSignatureService,
                abaPaymentStatusMapper,
                abaQrPaymentRepository,
                paymentTransactionRepository,
                objectMapper,
                null
        );
    }

    @Override
    public AbaQrResponse createQr(AbaQrRequest request, String actorEmail) {
        if (abaPaywayProperties.isMockMode()) {
            return createMockQr(request);
        }

        ensureSandboxCredentialsConfigured();
        ensureApiUrlConfigured();

        BigDecimal amount = normalizePositiveAmount(request.getAmount(), "Amount");
        AmountPayload amountPayload = buildAmountPayload(amount);
        String currency = normalizeCurrencyAndValidate(request.getCurrency());
        String orderNumber = normalizeNullableText(request.getOrderNumber());
        String merchantRefNo = resolveMerchantRefNo(request.getMerchantRefNo(), orderNumber);
        String transactionId = resolveTransactionId(orderNumber, merchantRefNo);
        String requestTime = currentRequestTime();
        NameParts customerName = splitName(request.getCustomerName());
        CallbackPayload callbackPayload = buildCallbackPayload(request.getCallbackUrl());
        if (!StringUtils.hasText(callbackPayload.postedValue())) {
            throw new BadRequestException(CALLBACK_URL_MISSING_MESSAGE);
        }
        ItemsPayload itemsPayload = buildItemsPayload(request.getDescription(), amount, currency);
        String qrRequestMode = abaPaywayProperties.normalizedQrRequestMode();
        int qrLifetime = abaPaywayProperties.normalizedQrLifetime();
        String qrImageTemplate = firstNonBlank(request.getQrImageTemplate(), abaPaywayProperties.normalizedQrImageTemplate());

        LinkedHashMap<String, Object> payload = new LinkedHashMap<>();
        payload.put("req_time", requestTime);
        payload.put("merchant_id", abaPaywayProperties.getMerchantId().trim());
        payload.put("tran_id", transactionId);
        payload.put("first_name", customerName.firstName);
        payload.put("last_name", customerName.lastName);
        payload.put("email", "");
        payload.put("phone", "");
        payload.put("amount", amountPayload.postedValue());
        payload.put("purchase_type", "purchase");
        payload.put("payment_option", "abapay_khqr");
        payload.put("items", itemsPayload.base64Value());
        payload.put("currency", currency);
        payload.put("callback_url", callbackPayload.postedValue());

        String returnDeeplink = firstNonBlank(request.getReturnDeeplink(), abaPaywayProperties.normalizedReturnDeeplink());
        if (QR_REQUEST_MODE_OFFICIAL_SAMPLE.equals(qrRequestMode)) {
            payload.put("return_deeplink", returnDeeplink);
            payload.put("custom_fields", normalizeNullableText(request.getCustomFields()));
            payload.put("return_params", null);
            payload.put("payout", normalizeNullableText(request.getPayout()));
            payload.put("lifetime", qrLifetime);
            payload.put("qr_image_template", qrImageTemplate);
        } else {
            if (StringUtils.hasText(returnDeeplink)) {
                payload.put("return_deeplink", returnDeeplink);
            }

            if (StringUtils.hasText(request.getCustomFields())) {
                payload.put("custom_fields", request.getCustomFields().trim());
            }

            payload.put("return_params", merchantRefNo);

            if (StringUtils.hasText(request.getPayout())) {
                payload.put("payout", request.getPayout().trim());
            }

            payload.put("lifetime", qrLifetime);

            if (StringUtils.hasText(qrImageTemplate)) {
                payload.put("qr_image_template", qrImageTemplate);
            }
        }

        List<String> hashFieldSequence = resolveQrHashFieldSequence(payload);
        Map<String, Object> hashInputFields = buildQrHashInputFields(
                payload,
                hashFieldSequence,
                callbackPayload,
                itemsPayload
        );
        AbaSignatureService.HashComputation hashComputation =
                abaSignatureService.buildHashComputationFromFieldSequence(
                        hashInputFields,
                        hashFieldSequence,
                        MINIMUM_REQUIRED_QR_HASH_FIELDS,
                        abaPaywayProperties.normalizedPublicKey(),
                        "Create QR"
                );
        String hash = hashComputation.hash();
        payload.put("hash", hash);
        logCreateQrHashDebug(payload, hashComputation, callbackPayload, itemsPayload, hashInputFields);

        Map<String, Object> rawResponse;
        try {
            rawResponse = abaPaywayClient.createQr(abaPaywayProperties.normalizedApiUrl(), payload);
        } catch (AbaPaywayClientException ex) {
            throw mapCreateQrClientException(ex, merchantRefNo, transactionId);
        }
        Map<String, Object> statusBlock = asMap(rawResponse.get("status"));

        String statusCode = asText(statusBlock.get("code"));
        boolean success = "0".equals(statusCode) || "00".equals(statusCode);
        String message = StringUtils.hasText(asText(statusBlock.get("message")))
                ? asText(statusBlock.get("message"))
                : (success ? "Success." : "Failed to generate ABA QR.");
        String resolvedTransactionId = firstNonBlank(
                asText(statusBlock.get("tran_id")),
                asText(rawResponse.get("tran_id")),
                transactionId
        );
        LocalDateTime expiresAt = LocalDateTime.now().plusMinutes(qrLifetime);
        String paymentStatus = success ? PaymentStatus.PENDING.name() : PaymentStatus.FAILED.name();
        String qrText = asText(rawResponse.get("qrString"));

        upsertAbaQrPayment(
                merchantRefNo,
                resolvedTransactionId,
                firstNonBlank(orderNumber, merchantRefNo),
                normalizePositiveAmountOrZero(rawResponse.get("amount"), amount),
                StringUtils.hasText(asText(rawResponse.get("currency"))) ? asText(rawResponse.get("currency")) : currency,
                qrText,
                PaymentStatus.valueOf(paymentStatus),
                expiresAt,
                toJson(rawResponse),
                null,
                null
        );

        return AbaQrResponse.builder()
                .success(success)
                .mode(resolveModeLabel())
                .message(message)
                .provider(PROVIDER)
                .transactionId(resolvedTransactionId)
                .merchantRefNo(merchantRefNo)
                .qrText(qrText)
                .qrImageUrl(asText(rawResponse.get("qrImage")))
                .amount(normalizePositiveAmountOrZero(rawResponse.get("amount"), amount))
                .currency(StringUtils.hasText(asText(rawResponse.get("currency"))) ? asText(rawResponse.get("currency")) : currency)
                .paymentStatus(paymentStatus)
                .expiresAt(expiresAt)
                .build();
    }

    @Override
    public AbaPaymentStatusResponse getStatus(String transactionId) {
        if (abaPaywayProperties.isMockMode()) {
            return getMockStatus(transactionId);
        }

        ensureSandboxCredentialsConfigured();
        String normalizedTransactionId = requireText(transactionId, "Transaction ID");
        Optional<AbaQrPayment> localByAbaTxn = abaQrPaymentRepository
                .findFirstByAbaTransactionIdOrderByCreatedAtDesc(normalizedTransactionId);
        Optional<AbaQrPayment> localByMerchantRef = abaQrPaymentRepository
                .findFirstByMerchantRefNoOrderByCreatedAtDesc(normalizedTransactionId);
        Optional<AbaQrPayment> localRecord = localByAbaTxn.isPresent() ? localByAbaTxn : localByMerchantRef;
        String effectiveTransactionId = localRecord
                .map(AbaQrPayment::getAbaTransactionId)
                .filter(StringUtils::hasText)
                .orElse(normalizedTransactionId);

        String requestTime = currentRequestTime();
        LinkedHashMap<String, Object> payload = new LinkedHashMap<>();
        payload.put("req_time", requestTime);
        payload.put("merchant_id", abaPaywayProperties.getMerchantId().trim());
        payload.put("tran_id", effectiveTransactionId);

        String hash = abaSignatureService.buildCheckTransactionHash(payload, abaPaywayProperties.normalizedPublicKey());
        payload.put("hash", hash);

        Map<String, Object> rawResponse = abaPaywayClient.checkTransaction(
                abaPaywayProperties.normalizedApiUrl(),
                payload,
                abaPaywayProperties.isAllowLegacyStatusFallback()
        );
        Map<String, Object> statusBlock = asMap(rawResponse.get("status"));
        Map<String, Object> dataBlock = asMap(rawResponse.get("data"));
        boolean legacyStatusResponse = isLegacyCheckTransactionResponse(rawResponse, statusBlock, dataBlock);

        PaymentStatus mappedStatus = legacyStatusResponse
                ? mapLegacyCheckTransactionStatus(rawResponse)
                : abaPaymentStatusMapper.mapToPaymentStatus(
                        asText(dataBlock.get("payment_status")),
                        dataBlock.get("payment_status_code"),
                        "status-check"
                );
        BigDecimal paidAmount = legacyStatusResponse
                ? firstNonNullAmount(
                        normalizePositiveAmountOrNull(rawResponse.get("payment_amount")),
                        normalizePositiveAmountOrNull(rawResponse.get("totalAmount")),
                        normalizePositiveAmountOrNull(rawResponse.get("total_amount")),
                        normalizePositiveAmountOrNull(rawResponse.get("amount"))
                )
                : firstNonNullAmount(
                        normalizePositiveAmountOrNull(dataBlock.get("payment_amount")),
                        normalizePositiveAmountOrNull(dataBlock.get("total_amount")),
                        normalizePositiveAmountOrNull(dataBlock.get("original_amount"))
                );
        String currency = legacyStatusResponse
                ? firstNonBlank(
                        asText(rawResponse.get("payment_currency")),
                        asText(rawResponse.get("original_currency")),
                        asText(rawResponse.get("currency"))
                )
                : firstNonBlank(
                        asText(dataBlock.get("payment_currency")),
                        asText(dataBlock.get("original_currency"))
                );
        String merchantRefNo = legacyStatusResponse
                ? firstNonBlank(
                        asText(rawResponse.get("merchant_ref_no")),
                        asText(rawResponse.get("merchant_ref")),
                        localRecord.map(AbaQrPayment::getMerchantRefNo).orElse(null)
                )
                : firstNonBlank(
                        asText(dataBlock.get("merchant_ref")),
                        asText(statusBlock.get("merchant_ref")),
                        localRecord.map(AbaQrPayment::getMerchantRefNo).orElse(null)
                );
        String resolvedTransactionId = legacyStatusResponse
                ? firstNonBlank(
                        asText(rawResponse.get("tran_id")),
                        localRecord.map(AbaQrPayment::getAbaTransactionId).orElse(null),
                        effectiveTransactionId
                )
                : firstNonBlank(
                        asText(statusBlock.get("tran_id")),
                        asText(dataBlock.get("transaction_id")),
                        localRecord.map(AbaQrPayment::getAbaTransactionId).orElse(null),
                        effectiveTransactionId
                );

        boolean success = legacyStatusResponse
                ? isLegacyCheckTransactionSuccess(rawResponse.get("status"))
                : "0".equals(asText(statusBlock.get("code"))) || "00".equals(asText(statusBlock.get("code")));
        boolean paid = mappedStatus == PaymentStatus.PAID;
        LocalDateTime paidAt = paid
                ? parsePaywayDateTime(legacyStatusResponse ? asText(rawResponse.get("datetime")) : asText(dataBlock.get("transaction_date")))
                : null;
        LocalDateTime verifiedAt = paid ? LocalDateTime.now() : null;
        String responseMessage = legacyStatusResponse
                ? asText(rawResponse.get("description"))
                : asText(statusBlock.get("message"));

        upsertAbaQrPayment(
                firstNonBlank(merchantRefNo, normalizedTransactionId),
                resolvedTransactionId,
                localRecord.map(AbaQrPayment::getOrderNumber).orElse(merchantRefNo),
                paidAmount != null ? paidAmount : localRecord.map(AbaQrPayment::getAmount).orElse(BigDecimal.ZERO),
                StringUtils.hasText(currency) ? currency : localRecord.map(AbaQrPayment::getCurrency).orElse("USD"),
                localRecord.map(AbaQrPayment::getQrText).orElse(null),
                mappedStatus,
                localRecord.map(AbaQrPayment::getExpiresAt).orElse(null),
                toJson(rawResponse),
                null,
                paid ? verifiedAt : null
        );
        updatePaymentTransactionFromAbaStatus(resolvedTransactionId, merchantRefNo, mappedStatus, toJson(rawResponse), paidAt, verifiedAt);

        return AbaPaymentStatusResponse.builder()
                .success(success)
                .mode(resolveModeLabel())
                .message(responseMessage)
                .provider(PROVIDER)
                .transactionId(resolvedTransactionId)
                .merchantRefNo(merchantRefNo)
                .paymentStatus(mappedStatus.name())
                .amount(paidAmount)
                .currency(StringUtils.hasText(currency) ? currency : "USD")
                .paidAt(paidAt)
                .verifiedAt(verifiedAt)
                .paid(paid)
                .build();
    }

    @Override
    public AbaPaymentStatusResponse verifyPaymentForCheckout(String transactionId, BigDecimal expectedAmount) {
        AbaPaymentStatusResponse statusResponse = getStatus(transactionId);
        if (!Boolean.TRUE.equals(statusResponse.getPaid())) {
            throw new BadRequestException(NOT_PAID_MESSAGE);
        }

        if (expectedAmount != null && statusResponse.getAmount() != null) {
            BigDecimal expected = expectedAmount.setScale(2, RoundingMode.HALF_UP);
            BigDecimal actual = statusResponse.getAmount().setScale(2, RoundingMode.HALF_UP);
            if (expected.compareTo(actual) != 0) {
                throw new BadRequestException("ABA payment amount does not match the checkout amount.");
            }
        }
        return statusResponse;
    }

    @Override
    public AbaPaymentStatusResponse simulateMockPayment(String transactionId, String targetStatus) {
        if (!abaPaywayProperties.isMockMode()) {
            throw new BadRequestException("Mock payment simulation is only available when ABA_PAYWAY_MODE=mock.");
        }
        String normalizedTransactionId = requireText(transactionId, "Transaction ID");
        AbaQrPayment record = findLocalRecord(normalizedTransactionId)
                .orElseThrow(() -> new BadRequestException("Mock ABA QR transaction not found: " + normalizedTransactionId));

        PaymentStatus nextStatus = parseMockTargetStatus(targetStatus);
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime verifiedAt = nextStatus == PaymentStatus.PAID ? now : null;
        String mockPayload = toJson(Map.of(
                "mode", "mock",
                "tran_id", record.getAbaTransactionId(),
                "merchant_ref_no", record.getMerchantRefNo(),
                "payment_status", nextStatus.name(),
                "amount", record.getAmount(),
                "currency", record.getCurrency(),
                "simulated_at", now.toString()
        ));

        record.setPaymentStatus(nextStatus);
        record.setLatestStatusPayload(mockPayload);
        if (verifiedAt != null) {
            record.setVerifiedAt(verifiedAt);
        }
        abaQrPaymentRepository.save(record);
        updatePaymentTransactionFromAbaStatus(
                record.getAbaTransactionId(),
                record.getMerchantRefNo(),
                nextStatus,
                mockPayload,
                verifiedAt,
                verifiedAt
        );

        boolean paid = nextStatus == PaymentStatus.PAID;
        return AbaPaymentStatusResponse.builder()
                .success(true)
                .mode("mock")
                .message(paid ? "Mock ABA payment confirmed as PAID." : "Mock ABA payment updated to " + nextStatus.name() + ".")
                .provider(PROVIDER)
                .transactionId(record.getAbaTransactionId())
                .merchantRefNo(record.getMerchantRefNo())
                .paymentStatus(nextStatus.name())
                .amount(record.getAmount())
                .currency(record.getCurrency())
                .paidAt(verifiedAt)
                .verifiedAt(verifiedAt)
                .paid(paid)
                .build();
    }

    private AbaQrResponse createMockQr(AbaQrRequest request) {
        BigDecimal amount = normalizePositiveAmount(request.getAmount(), "Amount").setScale(2, RoundingMode.HALF_UP);
        String currency = normalizeCurrencyAndValidate(request.getCurrency());
        String orderNumber = normalizeNullableText(request.getOrderNumber());
        String merchantRefNo = resolveMerchantRefNo(request.getMerchantRefNo(), orderNumber);
        String transactionId = "MOCK" + resolveTransactionId(orderNumber, merchantRefNo);
        if (transactionId.length() > MAX_TRAN_ID_LENGTH) {
            transactionId = transactionId.substring(0, MAX_TRAN_ID_LENGTH);
        }

        int qrLifetime = abaPaywayProperties.normalizedQrLifetime();
        LocalDateTime expiresAt = LocalDateTime.now().plusMinutes(qrLifetime);

        KhqrPayloadGenerator.GeneratedKhqr generatedStoreKhqr = null;
        if (storeSettingService != null) {
            try {
                StoreSettingResponse storeSettings = storeSettingService.getSettings();
                if (storeSettings != null) {
                    String merchantName = firstNonBlank(storeSettings.getKhqrMerchantName(), storeSettings.getShopName(), "BrownPOS Cafe");
                    String merchantCity = firstNonBlank(storeSettings.getKhqrMerchantCity(), "Phnom Penh");
                    generatedStoreKhqr = KhqrPayloadGenerator.generateWithDetails(
                            storeSettings.getKhqrStaticPayload(),
                            storeSettings.getKhqrAccountId(),
                            merchantName,
                            merchantCity,
                            amount,
                            currency,
                            storeSettings.getExchangeRateKhr(),
                            merchantRefNo
                    );
                }
            } catch (Exception ex) {
                log.warn("Could not generate store KHQR payload, falling back to local simulator QR: {}", ex.getMessage());
            }
        }

        boolean usingRealStoreKhqr = generatedStoreKhqr != null && StringUtils.hasText(generatedStoreKhqr.qrText());
        String qrText;
        if (usingRealStoreKhqr) {
            qrText = generatedStoreKhqr.qrText();
        } else {
            String mockBody = "00020101021229300012abapay.mock0110BROWNPOS520458125303"
                    + ("KHR".equals(currency) ? "116" : "840")
                    + "54" + String.format("%02d", amount.toPlainString().length()) + amount.toPlainString()
                    + "5802KH5908BrownPOS6010Phnom Penh62" + String.format("%02d", transactionId.length() + 4) + "01"
                    + String.format("%02d", transactionId.length()) + transactionId + "6304";
            qrText = mockBody + KhqrPayloadGenerator.computeCrc16CcittFalse(mockBody);
        }
        String qrImageUrl = buildMockQrSvgDataUri(transactionId, amount, currency);

        upsertAbaQrPayment(
                merchantRefNo,
                transactionId,
                firstNonBlank(orderNumber, merchantRefNo),
                amount,
                currency,
                qrText,
                PaymentStatus.PENDING,
                expiresAt,
                toJson(Map.of(
                        "mode", usingRealStoreKhqr ? "khqr_direct" : "mock",
                        "tran_id", transactionId,
                        "status", "PENDING"
                )),
                null,
                null
        );

        return AbaQrResponse.builder()
                .success(true)
                .mode(usingRealStoreKhqr ? "khqr_direct" : "mock")
                .message(usingRealStoreKhqr
                        ? "Real KHQR ready — customer can scan with ABA Mobile or Bakong. Confirm payment after receiving bank notification."
                        : "Mock ABA QR generated (configure your Bakong ID or ABA QR in Store Settings to scan with real ABA Mobile).")
                .provider(PROVIDER)
                .transactionId(transactionId)
                .merchantRefNo(merchantRefNo)
                .qrText(qrText)
                .qrImageUrl(qrImageUrl)
                .amount(amount)
                .currency(currency)
                .paymentStatus(PaymentStatus.PENDING.name())
                .expiresAt(expiresAt)
                .build();
    }

    private AbaPaymentStatusResponse getMockStatus(String transactionId) {
        String normalizedTransactionId = requireText(transactionId, "Transaction ID");
        AbaQrPayment record = findLocalRecord(normalizedTransactionId)
                .orElseThrow(() -> new BadRequestException("Mock ABA QR transaction not found: " + normalizedTransactionId));

        PaymentStatus status = record.getPaymentStatus() != null ? record.getPaymentStatus() : PaymentStatus.PENDING;
        if (status == PaymentStatus.PENDING && record.getExpiresAt() != null && record.getExpiresAt().isBefore(LocalDateTime.now())) {
            status = PaymentStatus.EXPIRED;
            record.setPaymentStatus(status);
            abaQrPaymentRepository.save(record);
        }

        boolean paid = status == PaymentStatus.PAID;
        return AbaPaymentStatusResponse.builder()
                .success(true)
                .mode("mock")
                .message(paid ? "Mock ABA payment is PAID." : "Mock ABA payment status: " + status.name())
                .provider(PROVIDER)
                .transactionId(record.getAbaTransactionId())
                .merchantRefNo(record.getMerchantRefNo())
                .paymentStatus(status.name())
                .amount(record.getAmount())
                .currency(StringUtils.hasText(record.getCurrency()) ? record.getCurrency() : "USD")
                .paidAt(record.getVerifiedAt())
                .verifiedAt(record.getVerifiedAt())
                .paid(paid)
                .build();
    }

    private Optional<AbaQrPayment> findLocalRecord(String identifier) {
        Optional<AbaQrPayment> byTxn = abaQrPaymentRepository.findFirstByAbaTransactionIdOrderByCreatedAtDesc(identifier);
        if (byTxn.isPresent()) {
            return byTxn;
        }
        return abaQrPaymentRepository.findFirstByMerchantRefNoOrderByCreatedAtDesc(identifier);
    }

    private PaymentStatus parseMockTargetStatus(String targetStatus) {
        if (!StringUtils.hasText(targetStatus)) {
            return PaymentStatus.PAID;
        }
        try {
            return PaymentStatus.valueOf(targetStatus.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Invalid mock payment status: " + targetStatus);
        }
    }

    private String buildMockQrSvgDataUri(String transactionId, BigDecimal amount, String currency) {
        StringBuilder modules = new StringBuilder();
        int grid = 21;
        int cell = 8;
        int offset = 26;
        int seed = transactionId.hashCode();

        for (int r = 0; r < grid; r++) {
            for (int c = 0; c < grid; c++) {
                boolean inTopLeft = r < 7 && c < 7;
                boolean inTopRight = r < 7 && c >= grid - 7;
                boolean inBottomLeft = r >= grid - 7 && c < 7;
                boolean fill;
                if (inTopLeft || inTopRight || inBottomLeft) {
                    int lr = inBottomLeft ? r - (grid - 7) : r;
                    int lc = inTopRight ? c - (grid - 7) : c;
                    fill = lr == 0 || lr == 6 || lc == 0 || lc == 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
                } else {
                    int h = Math.abs((r * 31 + c * 17 + seed) ^ (r * c * 13));
                    fill = (h % 3 == 0);
                }
                if (fill) {
                    modules.append("<rect x=\"").append(offset + c * cell)
                            .append("\" y=\"").append(offset + 28 + r * cell)
                            .append("\" width=\"").append(cell)
                            .append("\" height=\"").append(cell)
                            .append("\" fill=\"#003B5C\"/>");
                }
            }
        }

        String safeLabel = amount.toPlainString() + " " + currency;
        String svg = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"220\" height=\"268\" viewBox=\"0 0 220 268\">"
                + "<rect width=\"220\" height=\"268\" rx=\"14\" fill=\"#ffffff\" stroke=\"#005A8D\" stroke-width=\"2\"/>"
                + "<rect width=\"220\" height=\"40\" rx=\"12\" fill=\"#005A8D\"/>"
                + "<text x=\"110\" y=\"25\" font-family=\"Arial,sans-serif\" font-size=\"13\" font-weight=\"bold\" fill=\"#ffffff\" text-anchor=\"middle\">ABA PAYWAY (MOCK)</text>"
                + modules
                + "<text x=\"110\" y=\"238\" font-family=\"Arial,sans-serif\" font-size=\"14\" font-weight=\"bold\" fill=\"#111827\" text-anchor=\"middle\">" + safeLabel + "</text>"
                + "<text x=\"110\" y=\"256\" font-family=\"monospace\" font-size=\"10\" fill=\"#6B7280\" text-anchor=\"middle\">" + transactionId + "</text>"
                + "</svg>";
        return "data:image/svg+xml;base64," + Base64.getEncoder().encodeToString(svg.getBytes(StandardCharsets.UTF_8));
    }

    @Override
    public AbaCallbackResponse handleCallback(Map<String, Object> payload, String callbackSignature) {
        return handleCallback(payload, null, callbackSignature);
    }

    @Override
    public AbaCallbackResponse handleCallback(Map<String, Object> payload, String rawBody, String callbackSignature) {
        if (payload == null || payload.isEmpty()) {
            throw new BadRequestException("Empty callback payload.");
        }

        ensureCallbackSignatureAccepted(payload, rawBody, callbackSignature);

        String transactionId = firstNonBlank(
                asText(payload.get("tran_id")),
                asText(payload.get("transaction_id")),
                asText(payload.get("transactionId"))
        );
        String merchantRefNo = firstNonBlank(
                asText(payload.get("merchant_ref_no")),
                asText(payload.get("merchant_ref")),
                asText(payload.get("return_params"))
        );

        PaymentStatus mappedStatus = mapCallbackStatus(payload);
        LocalDateTime verifiedAt = mappedStatus == PaymentStatus.PAID ? LocalDateTime.now() : null;

        upsertAbaQrPayment(
                firstNonBlank(merchantRefNo, transactionId),
                transactionId,
                merchantRefNo,
                null,
                null,
                null,
                mappedStatus,
                null,
                null,
                toJson(payload),
                verifiedAt
        );
        updatePaymentTransactionFromAbaStatus(transactionId, merchantRefNo, mappedStatus, toJson(payload), null, verifiedAt);

        return AbaCallbackResponse.builder()
                .success(true)
                .message("Callback processed.")
                .transactionId(transactionId)
                .merchantRefNo(merchantRefNo)
                .paymentStatus(mappedStatus.name())
                .build();
    }

    private void updatePaymentTransactionFromAbaStatus(
            String transactionId,
            String merchantRefNo,
            PaymentStatus mappedStatus,
            String payloadJson,
            LocalDateTime paidAt,
            LocalDateTime verifiedAt
    ) {
        Optional<PaymentTransaction> txOptional = Optional.empty();
        if (StringUtils.hasText(transactionId)) {
            txOptional = paymentTransactionRepository.findFirstByExternalTransactionIdOrderByPaidAtDesc(transactionId.trim());
        }
        if (txOptional.isEmpty() && StringUtils.hasText(merchantRefNo)) {
            txOptional = paymentTransactionRepository.findFirstByReferenceNumberOrderByPaidAtDesc(merchantRefNo.trim());
        }

        if (txOptional.isEmpty()) {
            return;
        }

        PaymentTransaction transaction = txOptional.get();
        transaction.setProvider(PROVIDER);
        transaction.setExternalTransactionId(firstNonBlank(transactionId, transaction.getExternalTransactionId()));
        String resolvedRef = firstNonBlank(merchantRefNo, transaction.getReferenceNumber());
        transaction.setReferenceNumber(resolvedRef);
        transaction.setTransactionReference(firstNonBlank(resolvedRef, transaction.getTransactionReference()));
        transaction.setPaymentStatus(mappedStatus);
        transaction.setConfirmed(mappedStatus == PaymentStatus.PAID);
        if (mappedStatus == PaymentStatus.PAID) {
            transaction.setVerifiedAt(verifiedAt != null ? verifiedAt : LocalDateTime.now());
            if (paidAt != null) {
                transaction.setPaidAt(paidAt);
            }
        }
        transaction.setStatus(resolveTransactionStatus(mappedStatus));
        transaction.setCallbackPayload(payloadJson);
        paymentTransactionRepository.save(transaction);
    }

    private PaymentTransactionStatus resolveTransactionStatus(PaymentStatus mappedStatus) {
        if (mappedStatus == PaymentStatus.PAID) {
            return PaymentTransactionStatus.SUCCESS;
        }
        if (mappedStatus == PaymentStatus.PENDING) {
            return PaymentTransactionStatus.PENDING;
        }
        return PaymentTransactionStatus.FAILED;
    }

    private PaymentStatus mapCallbackStatus(Map<String, Object> payload) {
        String paymentStatus = asText(payload.get("payment_status"));
        if (StringUtils.hasText(paymentStatus)) {
            return abaPaymentStatusMapper.mapToPaymentStatus(
                    paymentStatus,
                    payload.get("payment_status_code"),
                    "callback-payment-status"
            );
        }
        return abaPaymentStatusMapper.mapToPaymentStatus(
                asText(payload.get("status")),
                payload.get("status"),
                "callback-status"
        );
    }

    private AmountPayload buildAmountPayload(BigDecimal amount) {
        String amountMode = abaPaywayProperties.normalizedQrAmountMode();
        BigDecimal amountForPayload;
        if ("fixed-2".equals(amountMode)) {
            amountForPayload = amount.setScale(2, RoundingMode.HALF_UP);
        } else if ("raw-bigdecimal".equals(amountMode)) {
            amountForPayload = amount;
        } else {
            amountForPayload = trimTrailingZerosSafely(amount);
        }
        return new AmountPayload(amountForPayload);
    }

    private ItemsPayload buildItemsPayload(String description, BigDecimal amount, String currency) {
        List<Map<String, Object>> items = new ArrayList<>();
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("name", StringUtils.hasText(description) ? description.trim() : "BrownPOS Sale");
        item.put("quantity", 1);

        BigDecimal itemPrice = formatItemPrice(amount);
        item.put("price", itemPrice);
        boolean includeItemCurrency = abaPaywayProperties.isQrItemsIncludeCurrency();
        if (includeItemCurrency) {
            item.put("currency", currency);
        }
        items.add(item);

        try {
            String rawJson = objectMapper.writeValueAsString(items);
            String base64 = Base64.getEncoder().encodeToString(rawJson.getBytes(StandardCharsets.UTF_8));
            return new ItemsPayload(base64, rawJson, "base64", "number", includeItemCurrency);
        } catch (JsonProcessingException ex) {
            throw new BadRequestException("Unable to prepare ABA QR request payload.");
        }
    }

    private BigDecimal formatItemPrice(BigDecimal amount) {
        String mode = abaPaywayProperties.normalizedQrItemsPriceMode();
        if ("fixed-2".equals(mode)) {
            return amount.setScale(2, RoundingMode.HALF_UP);
        }
        return trimTrailingZerosSafely(amount);
    }

    private BigDecimal trimTrailingZerosSafely(BigDecimal amount) {
        BigDecimal stripped = amount.setScale(2, RoundingMode.HALF_UP).stripTrailingZeros();
        // Prevent scientific notation (e.g., 10.00 -> 1E+1) when scale becomes negative.
        if (stripped.scale() < 0) {
            return stripped.setScale(0, RoundingMode.UNNECESSARY);
        }
        return stripped;
    }

    private LocalDateTime parsePaywayDateTime(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        try {
            return LocalDateTime.parse(value.trim(), PAYWAY_TIME_FORMATTER);
        } catch (DateTimeParseException ex) {
            return null;
        }
    }

    private BigDecimal normalizePositiveAmountOrZero(Object value, BigDecimal fallback) {
        BigDecimal parsed = normalizePositiveAmountOrNull(value);
        if (parsed != null) {
            return parsed;
        }
        return fallback != null ? fallback.setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal normalizePositiveAmountOrNull(Object value) {
        if (value == null) {
            return null;
        }
        try {
            BigDecimal amount = new BigDecimal(String.valueOf(value)).setScale(2, RoundingMode.HALF_UP);
            return amount.compareTo(BigDecimal.ZERO) >= 0 ? amount : null;
        } catch (Exception ex) {
            return null;
        }
    }

    private BigDecimal normalizePositiveAmount(BigDecimal amount, String fieldLabel) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException(fieldLabel + " must be greater than zero.");
        }
        return amount;
    }

    private BigDecimal firstNonNullAmount(BigDecimal... amounts) {
        for (BigDecimal amount : amounts) {
            if (amount != null) {
                return amount;
            }
        }
        return null;
    }

    private String currentRequestTime() {
        return REQUEST_TIME_FORMATTER.format(LocalDateTime.now(ZoneOffset.UTC));
    }

    private String requireText(String value, String fieldLabel) {
        if (!StringUtils.hasText(value)) {
            throw new BadRequestException(fieldLabel + " is required.");
        }
        return value.trim();
    }

    private String normalizeCurrency(String currency) {
        if (!StringUtils.hasText(currency)) {
            return "USD";
        }
        return currency.trim().toUpperCase(Locale.ROOT);
    }

    private String normalizeCurrencyAndValidate(String currency) {
        String normalized = normalizeCurrency(currency);
        if (!SUPPORTED_CURRENCIES.contains(normalized)) {
            throw new BadRequestException("Currency must be one of: USD, KHR.");
        }
        return normalized;
    }

    private void ensureCallbackSignatureAccepted(Map<String, Object> payload, String rawBody, String callbackSignature) {
        if (!abaPaywayProperties.hasRequiredCredentials()) {
            throw new BadRequestException(NOT_CONFIGURED_MESSAGE);
        }
        if (abaPaywayProperties.isStrictCallbackSignature() && !StringUtils.hasText(callbackSignature)) {
            throw new UnauthorizedException("Missing " + CALLBACK_SIGNATURE_HEADER + " header.");
        }
        if (!StringUtils.hasText(callbackSignature)) {
            return;
        }
        String secretKey = abaPaywayProperties.normalizedPublicKey();
        boolean valid = abaSignatureService.verifyCallbackSignature(payload, secretKey, callbackSignature)
                || abaSignatureService.verifyRawCallbackSignature(rawBody, secretKey, callbackSignature);
        if (!valid) {
            throw new UnauthorizedException("Invalid callback signature.");
        }
    }

    private CallbackPayload buildCallbackPayload(String callbackUrlFromRequest) {
        String candidate = firstNonBlank(callbackUrlFromRequest, abaPaywayProperties.normalizedCallbackUrl());
        if (!StringUtils.hasText(candidate)) {
            return new CallbackPayload(null, null, "missing");
        }

        String trimmed = candidate.trim();
        if (isBase64EncodedCallbackUrl(trimmed)) {
            String decoded = new String(Base64.getDecoder().decode(trimmed), StandardCharsets.UTF_8).trim();
            validateCallbackUrl(decoded);
            return new CallbackPayload(trimmed, decoded, "base64");
        }

        validateCallbackUrl(trimmed);
        String encoded = Base64.getEncoder().encodeToString(trimmed.getBytes(StandardCharsets.UTF_8));
        return new CallbackPayload(encoded, trimmed, "plain");
    }

    private void validateCallbackUrl(String callbackUrl) {
        String normalized = String.valueOf(callbackUrl).trim().toLowerCase(Locale.ROOT);
        if (!(normalized.startsWith("https://") || normalized.startsWith("http://"))) {
            throw new BadRequestException("Callback URL must start with http:// or https://");
        }
    }

    private List<String> resolveQrHashFieldSequence(Map<String, Object> payload) {
        String strategy = abaPaywayProperties.normalizedQrHashStrategy();
        if (QR_HASH_STRATEGY_OFFICIAL_QR_ORDER.equals(strategy)) {
            return buildSequenceFromTemplate(payload, OFFICIAL_QR_HASH_FIELD_SEQUENCE);
        }
        if (QR_HASH_STRATEGY_CURRENT_ORDER.equals(strategy)) {
            return buildSequenceFromTemplate(payload, CURRENT_HASH_FIELD_SEQUENCE);
        }
        if (QR_HASH_STRATEGY_DOCS_CORE_ORDER.equals(strategy)) {
            return buildSequenceFromTemplate(payload, DOCS_CORE_HASH_FIELD_SEQUENCE);
        }
        if (QR_HASH_STRATEGY_DOCS_SAMPLE_ORDER.equals(strategy)) {
            return buildSequenceFromTemplate(payload, DOCS_SAMPLE_HASH_FIELD_SEQUENCE);
        }
        if (QR_HASH_STRATEGY_ALPHABETICAL_ORDER.equals(strategy)) {
            return buildAlphabeticalOrderSequence(payload);
        }
        if (QR_REQUEST_MODE_OFFICIAL_SAMPLE.equals(abaPaywayProperties.normalizedQrRequestMode())) {
            return buildSequenceFromTemplate(payload, OFFICIAL_SAMPLE_FIELD_SEQUENCE);
        }
        return buildPostedOrderSequence(payload);
    }

    private List<String> buildPostedOrderSequence(Map<String, Object> payload) {
        List<String> sequence = new ArrayList<>();
        for (String field : payload.keySet()) {
            if (!"hash".equals(field)) {
                sequence.add(field);
            }
        }
        return sequence;
    }

    private List<String> buildAlphabeticalOrderSequence(Map<String, Object> payload) {
        List<String> fields = buildPostedOrderSequence(payload);
        fields.sort(String::compareTo);
        return fields;
    }

    private List<String> buildSequenceFromTemplate(Map<String, Object> payload, List<String> template) {
        List<String> sequence = new ArrayList<>();
        for (String field : template) {
            if (!payload.containsKey(field)) {
                continue;
            }
            sequence.add(field);
        }
        return sequence;
    }

    private Map<String, Object> buildQrHashInputFields(
            Map<String, Object> payload,
            List<String> hashFieldSequence,
            CallbackPayload callbackPayload,
            ItemsPayload itemsPayload
    ) {
        Map<String, Object> hashInput = new LinkedHashMap<>();
        boolean skipNullValues = QR_NULL_HASH_MODE_SKIP.equals(abaPaywayProperties.normalizedQrNullHashMode());
        for (String field : hashFieldSequence) {
            if (!payload.containsKey(field)) {
                continue;
            }
            if (skipNullValues && payload.get(field) == null) {
                continue;
            }
            if ("callback_url".equals(field)) {
                hashInput.put(field, resolveCallbackHashValue(payload, callbackPayload));
                continue;
            }
            if ("items".equals(field)) {
                hashInput.put(field, resolveItemsHashValue(payload, itemsPayload));
                continue;
            }
            hashInput.put(field, payload.get(field));
        }
        return hashInput;
    }

    private Object resolveCallbackHashValue(Map<String, Object> payload, CallbackPayload callbackPayload) {
        String mode = abaPaywayProperties.normalizedQrHashCallbackMode();
        if ("plain".equals(mode)) {
            return callbackPayload.plainValue();
        }
        if ("base64".equals(mode)) {
            return callbackPayload.postedValue();
        }
        return payload.get("callback_url");
    }

    private Object resolveItemsHashValue(Map<String, Object> payload, ItemsPayload itemsPayload) {
        String mode = abaPaywayProperties.normalizedQrHashItemsMode();
        if ("raw-json".equals(mode)) {
            return itemsPayload.rawJsonValue();
        }
        if ("base64".equals(mode)) {
            return itemsPayload.base64Value();
        }
        return payload.get("items");
    }

    private String resolveMerchantRefNo(String merchantRefNo, String orderNumber) {
        String fromRequest = sanitizeIdentifier(normalizeNullableText(merchantRefNo), MAX_MERCHANT_REF_LENGTH);
        if (StringUtils.hasText(fromRequest)) {
            return fromRequest;
        }
        String fromOrder = sanitizeIdentifier(normalizeNullableText(orderNumber), MAX_MERCHANT_REF_LENGTH);
        if (StringUtils.hasText(fromOrder)) {
            return fromOrder;
        }
        return "BPOSREF" + currentRequestTime();
    }

    private String resolveTransactionId(String orderNumber, String merchantRefNo) {
        String fromOrder = sanitizeIdentifier(normalizeNullableText(orderNumber), MAX_TRAN_ID_LENGTH);
        if (StringUtils.hasText(fromOrder)) {
            return fromOrder;
        }
        String fromMerchantRef = sanitizeIdentifier(normalizeNullableText(merchantRefNo), MAX_TRAN_ID_LENGTH);
        if (StringUtils.hasText(fromMerchantRef)) {
            return fromMerchantRef;
        }

        String requestTime = currentRequestTime();
        String randomFourDigits = String.format("%04d", RANDOM.nextInt(10000));
        return "BPOS" + requestTime.substring(2) + randomFourDigits;
    }

    private void ensureSandboxCredentialsConfigured() {
        String normalizedPublicKey = abaPaywayProperties.normalizedPublicKey();
        if (StringUtils.hasText(normalizedPublicKey)) {
            // Keep normalized key in memory only; do not log or return this value.
            abaPaywayProperties.setPublicKey(normalizedPublicKey);
        }
        String normalizedPrivateKey = abaSignatureService.normalizePrivateKey(abaPaywayProperties.getRsaPrivateKey());
        if (StringUtils.hasText(normalizedPrivateKey)) {
            // Keep normalized key in memory only; do not log or return this value.
            abaPaywayProperties.setRsaPrivateKey(normalizedPrivateKey);
        }
        if (!abaPaywayProperties.hasRequiredCredentials()) {
            throw new BadRequestException(NOT_CONFIGURED_MESSAGE);
        }
    }

    private void ensureApiUrlConfigured() {
        String apiUrl = abaPaywayProperties.normalizedApiUrl();
        if (!StringUtils.hasText(apiUrl) || !(apiUrl.startsWith("https://") || apiUrl.startsWith("http://"))) {
            throw new BadRequestException(INVALID_API_URL_MESSAGE);
        }
    }

    private BadRequestException mapCreateQrClientException(
            AbaPaywayClientException ex,
            String merchantRefNo,
            String transactionId
    ) {
        String safeReason = sanitizeSafeReason(ex.getSafeReason());
        log.warn(
                "ABA QR generation failed. type={}, merchantRefNo={}, tranId={}, reason={}",
                ex.getType(),
                sanitizeSafeReason(merchantRefNo),
                sanitizeSafeReason(transactionId),
                safeReason
        );

        if (ex.getType() == AbaPaywayClientException.Type.INVALID_API_URL) {
            return new BadRequestException(INVALID_API_URL_MESSAGE);
        }
        if (ex.getType() == AbaPaywayClientException.Type.CONNECTION_ERROR) {
            return new BadRequestException(CONNECTION_ERROR_MESSAGE);
        }

        String reasonSegment = StringUtils.hasText(safeReason) ? safeReason : "Request rejected";
        return new BadRequestException("ABA PayWay rejected the QR request: " + reasonSegment);
    }

    private void logCreateQrHashDebug(
            Map<String, Object> payload,
            AbaSignatureService.HashComputation hashComputation,
            CallbackPayload callbackPayload,
            ItemsPayload itemsPayload,
            Map<String, Object> hashInputFields
    ) {
        if (!abaPaywayProperties.isDebugHash() || payload == null || payload.isEmpty() || hashComputation == null) {
            return;
        }

        List<String> requestFieldsOrdered = new ArrayList<>(payload.keySet());
        List<String> postedFieldsWithoutHash = new ArrayList<>();
        for (String field : requestFieldsOrdered) {
            if (!"hash".equals(field)) {
                postedFieldsWithoutHash.add(field);
            }
        }
        List<String> nullFields = postedFieldsWithoutHash.stream()
                .filter(field -> payload.get(field) == null)
                .toList();

        Set<String> postedButNotHashed = new LinkedHashSet<>(postedFieldsWithoutHash);
        postedButNotHashed.removeAll(hashComputation.fieldsInOrder());
        Set<String> hashedButNotPosted = new LinkedHashSet<>(hashComputation.fieldsInOrder());
        hashedButNotPosted.removeAll(postedFieldsWithoutHash);

        List<String> hashValueMismatchFields = new ArrayList<>();
        for (String hashedField : hashComputation.fieldsInOrder()) {
            String postedValue = canonicalValueText(payload.get(hashedField));
            String hashedValue = canonicalValueText(hashInputFields != null ? hashInputFields.get(hashedField) : null);
            if (!postedValue.equals(hashedValue)) {
                hashValueMismatchFields.add(hashedField);
            }
        }
        boolean hashUsesExactPostedValues = hashValueMismatchFields.isEmpty();

        String merchantId = asText(payload.get("merchant_id"));
        String safeItemsPosted = asText(payload.get("items"));
        if (!isSafeItemsForDebug(safeItemsPosted)) {
            safeItemsPosted = REDACTED_FIELD;
        }
        String safeDecodedItems = itemsPayload.rawJsonValue();
        if (!isSafeItemsForDebug(safeDecodedItems)) {
            safeDecodedItems = REDACTED_FIELD;
        }
        String amountSentValue = canonicalValueText(payload.get("amount"));
        String amountHashText = canonicalValueText(hashInputFields != null ? hashInputFields.get("amount") : null);
        String itemsPreview = REDACTED_FIELD.equals(safeItemsPosted) ? REDACTED_FIELD : previewValue(safeItemsPosted, 12, 12);
        String hashPreview = previewHash(hashComputation.hash());
        int hashLength = StringUtils.hasText(hashComputation.hash()) ? hashComputation.hash().length() : 0;
        String callbackSentEncoding = resolveCallbackSentEncoding(payload.get("callback_url"));
        String itemsSentEncoding = resolveItemsSentEncoding(payload.get("items"));

        if (!postedButNotHashed.isEmpty()) {
            log.warn(
                    "ABA hash debug warning: posted fields excluded from hash. fields={}",
                    new ArrayList<>(postedButNotHashed)
            );
        }
        if (!hashedButNotPosted.isEmpty()) {
            log.warn(
                    "ABA hash debug warning: hash fields missing from posted request. fields={}",
                    new ArrayList<>(hashedButNotPosted)
            );
        }

        log.info(
                "ABA hash debug: endpointPath={}, req_time={}, merchant_id={}, tran_id={}, qr_request_mode={}, qr_null_hash_mode={}, qr_hash_strategy={}, request_fields_ordered={}, amount_type={}, items_type={}, callback_url_type={}, callback_url_mode={}, callback_sent_encoding={}, callback_hash_mode={}, items_mode={}, items_sent_encoding={}, items_hash_mode={}, amount_sent_value={}, amount_hash_text={}, hash_uses_exact_posted_values={}, hash_value_mismatch_fields={}, currency={}, payment_option={}, items={}, items_base64_preview={}, decoded_items_json={}, item_price_json_type={}, item_currency_included={}, hash_fields={}, null_fields={}, fields_posted_but_not_hashed={}, fields_hashed_but_not_posted={}, canonical_length={}, hash_length={}, hash_preview={}",
                GENERATE_QR_ENDPOINT_PATH,
                asText(payload.get("req_time")),
                maskMerchantId(merchantId),
                asText(payload.get("tran_id")),
                abaPaywayProperties.normalizedQrRequestMode(),
                abaPaywayProperties.normalizedQrNullHashMode(),
                abaPaywayProperties.normalizedQrHashStrategy(),
                requestFieldsOrdered,
                jsonTypeName(payload.get("amount")),
                jsonTypeName(payload.get("items")),
                jsonTypeName(payload.get("callback_url")),
                callbackPayload.postedMode(),
                callbackSentEncoding,
                abaPaywayProperties.normalizedQrHashCallbackMode(),
                itemsPayload.postedMode(),
                itemsSentEncoding,
                abaPaywayProperties.normalizedQrHashItemsMode(),
                amountSentValue,
                amountHashText,
                hashUsesExactPostedValues,
                hashValueMismatchFields,
                asText(payload.get("currency")),
                asText(payload.get("payment_option")),
                safeItemsPosted,
                itemsPreview,
                safeDecodedItems,
                itemsPayload.itemPriceJsonType(),
                itemsPayload.includesCurrency(),
                hashComputation.fieldsInOrder(),
                nullFields,
                new ArrayList<>(postedButNotHashed),
                new ArrayList<>(hashedButNotPosted),
                hashComputation.canonicalLength(),
                hashLength,
                hashPreview
        );
    }

    private String resolveCallbackSentEncoding(Object callbackValue) {
        String value = asText(callbackValue);
        if (!StringUtils.hasText(value)) {
            return "missing";
        }
        return isBase64EncodedCallbackUrl(value) ? "base64" : "plain";
    }

    private String resolveItemsSentEncoding(Object itemsValue) {
        String value = asText(itemsValue);
        if (!StringUtils.hasText(value)) {
            return "missing";
        }
        if (isLikelyBase64JsonPayload(value)) {
            return "base64";
        }
        if (isLikelyJsonText(value)) {
            return "raw-json";
        }
        return "unknown";
    }

    private boolean isLikelyBase64JsonPayload(String value) {
        try {
            String decoded = new String(Base64.getDecoder().decode(value), StandardCharsets.UTF_8).trim();
            return isLikelyJsonText(decoded);
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private boolean isLikelyJsonText(String value) {
        if (!StringUtils.hasText(value)) {
            return false;
        }
        String trimmed = value.trim();
        return (trimmed.startsWith("{") && trimmed.endsWith("}"))
                || (trimmed.startsWith("[") && trimmed.endsWith("]"));
    }

    private String maskMerchantId(String merchantId) {
        if (!StringUtils.hasText(merchantId)) {
            return "";
        }
        String normalized = merchantId.trim();
        if (normalized.length() <= 2) {
            return REDACTED_FIELD;
        }
        if (normalized.length() <= 5) {
            return normalized.substring(0, 1) + "***" + normalized.substring(normalized.length() - 1);
        }
        return normalized.substring(0, 3) + "***" + normalized.substring(normalized.length() - 2);
    }

    private String previewHash(String hash) {
        if (!StringUtils.hasText(hash)) {
            return "";
        }
        String normalized = hash.trim();
        if (normalized.length() <= 12) {
            return REDACTED_FIELD;
        }
        return normalized.substring(0, 6) + "..." + normalized.substring(normalized.length() - 6);
    }

    private String previewValue(String value, int headLength, int tailLength) {
        if (!StringUtils.hasText(value)) {
            return "";
        }
        String normalized = value.trim();
        if (normalized.length() <= headLength + tailLength) {
            return normalized;
        }
        return normalized.substring(0, headLength) + "..." + normalized.substring(normalized.length() - tailLength);
    }

    private String canonicalValueText(Object value) {
        if (value == null) {
            return "";
        }
        if (value instanceof BigDecimal decimalValue) {
            return decimalValue.toPlainString();
        }
        if (value instanceof Number || value instanceof Boolean || value instanceof CharSequence) {
            return String.valueOf(value);
        }
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException ex) {
            return String.valueOf(value);
        }
    }

    private String jsonTypeName(Object value) {
        if (value == null) {
            return "null";
        }
        if (value instanceof Number) {
            return "number";
        }
        if (value instanceof Boolean) {
            return "boolean";
        }
        if (value instanceof CharSequence) {
            return "string";
        }
        if (value instanceof Map<?, ?>) {
            return "object";
        }
        if (value instanceof Iterable<?>) {
            return "array";
        }
        return value.getClass().getSimpleName();
    }

    private boolean isSafeItemsForDebug(String items) {
        if (!StringUtils.hasText(items)) {
            return false;
        }
        String lowered = items.toLowerCase(Locale.ROOT);
        return !(lowered.contains("public_key")
                || lowered.contains("private_key")
                || lowered.contains("merchant_id")
                || lowered.contains("api_key")
                || lowered.contains("secret")
                || lowered.contains("token")
                || lowered.contains("password")
                || lowered.contains("signature")
                || lowered.contains("hash"));
    }

    private String sanitizeSafeReason(String rawText) {
        if (!StringUtils.hasText(rawText)) {
            return "";
        }
        String sanitized = rawText.replaceAll("[\\r\\n\\t]+", " ").trim();
        sanitized = sanitized.replaceAll(
                "(?i)(merchant[_-]?id|public[_-]?key|private[_-]?key|secret|password|token|signature|hash)\\s*[:=]\\s*([^,\\s]+)",
                "$1=[redacted]"
        );
        sanitized = sanitized.replaceAll("(?i)\\b[A-Za-z0-9+/=_-]{24,}\\b", "[redacted]");
        if (sanitized.length() > 180) {
            return sanitized.substring(0, 180).trim() + "...";
        }
        return sanitized;
    }

    private String resolveModeLabel() {
        return StringUtils.hasText(abaPaywayProperties.getMode())
                ? abaPaywayProperties.getMode().trim().toLowerCase(Locale.ROOT)
                : "sandbox";
    }

    private String asText(Object value) {
        if (value == null) {
            return null;
        }
        String text = String.valueOf(value).trim();
        return StringUtils.hasText(text) ? text : null;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> asMap(Object value) {
        if (value instanceof Map<?, ?> mapValue) {
            Map<String, Object> normalized = new LinkedHashMap<>();
            mapValue.forEach((key, entryValue) -> normalized.put(String.valueOf(key), entryValue));
            return normalized;
        }
        return new LinkedHashMap<>();
    }

    private String firstNonBlank(String... values) {
        for (String value : values) {
            if (StringUtils.hasText(value)) {
                return value.trim();
            }
        }
        return null;
    }

    private String normalizeNullableText(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        return value.trim();
    }

    private String toJson(Map<String, Object> payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException ex) {
            return new String(String.valueOf(payload).getBytes(StandardCharsets.UTF_8), StandardCharsets.UTF_8);
        }
    }

    private boolean isLegacyCheckTransactionResponse(
            Map<String, Object> rawResponse,
            Map<String, Object> statusBlock,
            Map<String, Object> dataBlock
    ) {
        if (!statusBlock.isEmpty() || !dataBlock.isEmpty()) {
            return false;
        }
        return rawResponse.containsKey("status")
                || rawResponse.containsKey("description")
                || rawResponse.containsKey("amount")
                || rawResponse.containsKey("totalAmount");
    }

    private PaymentStatus mapLegacyCheckTransactionStatus(Map<String, Object> rawResponse) {
        String statusCode = asText(rawResponse.get("status"));
        if ("0".equals(statusCode) || "00".equals(statusCode)) {
            return PaymentStatus.PAID;
        }
        if ("1".equals(statusCode) || "2".equals(statusCode)) {
            return PaymentStatus.PENDING;
        }
        if ("4".equals(statusCode)) {
            return PaymentStatus.CANCELLED;
        }
        if ("3".equals(statusCode) || "5".equals(statusCode) || "6".equals(statusCode) || "11".equals(statusCode)) {
            return PaymentStatus.FAILED;
        }
        return abaPaymentStatusMapper.mapToPaymentStatus(
                asText(rawResponse.get("description")),
                rawResponse.get("status"),
                "legacy-status-check"
        );
    }

    private boolean isLegacyCheckTransactionSuccess(Object rawStatusValue) {
        String statusCode = asText(rawStatusValue);
        return "0".equals(statusCode)
                || "00".equals(statusCode)
                || "1".equals(statusCode)
                || "2".equals(statusCode)
                || "3".equals(statusCode)
                || "4".equals(statusCode);
    }

    private boolean isBase64EncodedCallbackUrl(String value) {
        try {
            String decoded = new String(Base64.getDecoder().decode(value), StandardCharsets.UTF_8);
            String normalized = decoded.trim().toLowerCase(Locale.ROOT);
            return normalized.startsWith("http://") || normalized.startsWith("https://");
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private String sanitizeIdentifier(String value, int maxLength) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        String sanitized = value.trim().replaceAll("[^A-Za-z0-9_-]", "");
        if (!StringUtils.hasText(sanitized)) {
            return null;
        }
        if (sanitized.length() <= maxLength) {
            return sanitized;
        }
        return sanitized.substring(sanitized.length() - maxLength);
    }

    private void upsertAbaQrPayment(
            String merchantRefNo,
            String transactionId,
            String orderNumber,
            BigDecimal amount,
            String currency,
            String qrText,
            PaymentStatus paymentStatus,
            LocalDateTime expiresAt,
            String latestStatusPayload,
            String callbackPayload,
            LocalDateTime verifiedAt
    ) {
        if (!StringUtils.hasText(merchantRefNo) && !StringUtils.hasText(transactionId)) {
            return;
        }

        Optional<AbaQrPayment> existing = Optional.empty();
        if (StringUtils.hasText(merchantRefNo)) {
            existing = abaQrPaymentRepository.findFirstByMerchantRefNoOrderByCreatedAtDesc(merchantRefNo.trim());
        }
        if (existing.isEmpty() && StringUtils.hasText(transactionId)) {
            existing = abaQrPaymentRepository.findFirstByAbaTransactionIdOrderByCreatedAtDesc(transactionId.trim());
        }

        AbaQrPayment record = existing.orElseGet(AbaQrPayment::new);
        record.setMerchantRefNo(firstNonBlank(merchantRefNo, record.getMerchantRefNo(), transactionId));
        record.setAbaTransactionId(firstNonBlank(transactionId, record.getAbaTransactionId()));
        record.setOrderNumber(firstNonBlank(orderNumber, record.getOrderNumber(), merchantRefNo));
        if (amount != null) {
            record.setAmount(amount.setScale(2, RoundingMode.HALF_UP));
        } else if (record.getAmount() == null) {
            record.setAmount(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        }
        record.setCurrency(firstNonBlank(currency, record.getCurrency(), "USD"));
        record.setQrText(firstNonBlank(qrText, record.getQrText()));
        record.setPaymentStatus(paymentStatus != null ? paymentStatus : PaymentStatus.PENDING);
        record.setExpiresAt(expiresAt != null ? expiresAt : record.getExpiresAt());
        record.setLatestStatusPayload(firstNonBlank(latestStatusPayload, record.getLatestStatusPayload()));
        record.setCallbackPayload(firstNonBlank(callbackPayload, record.getCallbackPayload()));
        if (verifiedAt != null && paymentStatus == PaymentStatus.PAID) {
            record.setVerifiedAt(verifiedAt);
        }
        abaQrPaymentRepository.save(record);
    }

    private NameParts splitName(String fullName) {
        if (!StringUtils.hasText(fullName)) {
            return new NameParts("Walk-in", "Customer");
        }
        String[] parts = fullName.trim().split("\\s+");
        if (parts.length == 1) {
            return new NameParts(parts[0], "Customer");
        }
        String firstName = parts[0];
        String lastName = String.join(" ", List.of(parts).subList(1, parts.length));
        return new NameParts(firstName, lastName);
    }

    private record CallbackPayload(String postedValue, String plainValue, String postedMode) {
    }

    private record AmountPayload(Object postedValue) {
    }

    private record ItemsPayload(
            String base64Value,
            String rawJsonValue,
            String postedMode,
            String itemPriceJsonType,
            boolean includesCurrency
    ) {
    }

    private record NameParts(String firstName, String lastName) {
    }
}
