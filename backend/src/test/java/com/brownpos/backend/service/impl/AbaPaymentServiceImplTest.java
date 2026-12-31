package com.brownpos.backend.service.impl;

import com.brownpos.backend.config.AbaPaywayProperties;
import com.brownpos.backend.dto.AbaCallbackResponse;
import com.brownpos.backend.dto.AbaPaymentStatusResponse;
import com.brownpos.backend.dto.AbaQrRequest;
import com.brownpos.backend.dto.AbaQrResponse;
import com.brownpos.backend.entity.AbaQrPayment;
import com.brownpos.backend.entity.PaymentStatus;
import com.brownpos.backend.entity.PaymentTransaction;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.UnauthorizedException;
import com.brownpos.backend.repository.AbaQrPaymentRepository;
import com.brownpos.backend.repository.PaymentTransactionRepository;
import com.brownpos.backend.service.AbaPaymentStatusMapper;
import com.brownpos.backend.service.AbaPaywayClient;
import com.brownpos.backend.service.AbaPaywayClientException;
import com.brownpos.backend.service.AbaSignatureService;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.slf4j.LoggerFactory;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AbaPaymentServiceImplTest {

    private static final List<String> OFFICIAL_SAMPLE_FIELDS = List.of(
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

    private static final List<String> OFFICIAL_QR_HASH_FIELDS = List.of(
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

    @Mock
    private AbaPaywayClient abaPaywayClient;

    @Mock
    private PaymentTransactionRepository paymentTransactionRepository;

    @Mock
    private AbaQrPaymentRepository abaQrPaymentRepository;

    private AbaPaywayProperties properties;
    private AbaSignatureService abaSignatureService;
    private AbaPaymentServiceImpl abaPaymentService;

    @BeforeEach
    void setUp() {
        properties = new AbaPaywayProperties();
        properties.setMode("sandbox");
        properties.setMerchantId("merchant-id");
        properties.setPublicKey("public-key");
        properties.setApiUrl("https://checkout-sandbox.payway.com.kh");
        properties.setCallbackUrl("https://example.com/api/payments/aba/callback");
        properties.setQrRequestMode("minimal");
        properties.setQrImageTemplate("");
        properties.setStrictCallbackSignature(true);
        properties.setAllowLegacyStatusFallback(true);

        abaSignatureService = new AbaSignatureService(new ObjectMapper());
        abaPaymentService = new AbaPaymentServiceImpl(
                properties,
                abaPaywayClient,
                abaSignatureService,
                new AbaPaymentStatusMapper(),
                abaQrPaymentRepository,
                paymentTransactionRepository,
                new ObjectMapper()
        );

        lenient().when(abaQrPaymentRepository.findFirstByMerchantRefNoOrderByCreatedAtDesc(anyString()))
                .thenReturn(Optional.empty());
        lenient().when(abaQrPaymentRepository.findFirstByAbaTransactionIdOrderByCreatedAtDesc(anyString()))
                .thenReturn(Optional.empty());
        lenient().when(abaQrPaymentRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        lenient().when(paymentTransactionRepository.findFirstByExternalTransactionIdOrderByPaidAtDesc(anyString()))
                .thenReturn(Optional.empty());
        lenient().when(paymentTransactionRepository.findFirstByReferenceNumberOrderByPaidAtDesc(anyString()))
                .thenReturn(Optional.empty());
        lenient().when(paymentTransactionRepository.save(any(PaymentTransaction.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void shouldReturnClearErrorWhenCredentialsMissing() {
        properties.setMerchantId("");

        BadRequestException ex = assertThrows(
                BadRequestException.class,
                () -> abaPaymentService.createQr(
                        AbaQrRequest.builder()
                                .orderNumber("SALE-001")
                                .amount(new BigDecimal("10.00"))
                                .build(),
                        "cashier@brownpos.com"
                )
        );

        assertEquals("ABA credentials are not configured", ex.getMessage());
    }

    @Test
    void shouldRejectCreateQrWhenCallbackUrlMissing() {
        properties.setCallbackUrl("");

        BadRequestException ex = assertThrows(
                BadRequestException.class,
                () -> abaPaymentService.createQr(
                        AbaQrRequest.builder()
                                .orderNumber("SALE-CALLBACK-001")
                                .amount(new BigDecimal("10.00"))
                                .currency("USD")
                                .build(),
                        "cashier@brownpos.com"
                )
        );

        assertEquals("ABA callback URL is missing", ex.getMessage());
    }

    @Test
    void shouldRejectCreateQrWhenApiUrlInvalid() {
        properties.setApiUrl("payway-sandbox-without-scheme");

        BadRequestException ex = assertThrows(
                BadRequestException.class,
                () -> abaPaymentService.createQr(
                        AbaQrRequest.builder()
                                .orderNumber("SALE-BAD-URL")
                                .amount(new BigDecimal("10.00"))
                                .currency("USD")
                                .build(),
                        "cashier@brownpos.com"
                )
        );

        assertEquals("ABA PayWay API URL is invalid", ex.getMessage());
    }

    @Test
    void shouldMapCreateQrRejectedRequestToSanitizedMessage() {
        when(abaPaywayClient.createQr(anyString(), any())).thenThrow(
                new AbaPaywayClientException(
                        AbaPaywayClientException.Type.REJECTED_REQUEST,
                        "signature=abc123 merchant_id=merchant01 invalid amount",
                        400,
                        new RuntimeException("sandbox")
                )
        );

        BadRequestException ex = assertThrows(
                BadRequestException.class,
                () -> abaPaymentService.createQr(
                        AbaQrRequest.builder()
                                .orderNumber("SALE-REJECTED")
                                .amount(new BigDecimal("10.00"))
                                .currency("USD")
                                .build(),
                        "cashier@brownpos.com"
                )
        );

        assertTrue(ex.getMessage().startsWith("ABA PayWay rejected the QR request: "));
        assertFalse(ex.getMessage().contains("abc123"));
        assertFalse(ex.getMessage().contains("merchant01"));
    }

    @Test
    void shouldMapCreateQrConnectionFailureToCleanMessage() {
        when(abaPaywayClient.createQr(anyString(), any())).thenThrow(
                new AbaPaywayClientException(
                        AbaPaywayClientException.Type.CONNECTION_ERROR,
                        "connection refused",
                        null,
                        new RuntimeException("connect")
                )
        );

        BadRequestException ex = assertThrows(
                BadRequestException.class,
                () -> abaPaymentService.createQr(
                        AbaQrRequest.builder()
                                .orderNumber("SALE-CONNECTION")
                                .amount(new BigDecimal("10.00"))
                                .currency("USD")
                                .build(),
                        "cashier@brownpos.com"
                )
        );

        assertEquals("Unable to connect to ABA PayWay sandbox", ex.getMessage());
    }

    @Test
    void shouldRejectCreateQrWhenAmountInvalid() {
        BadRequestException ex = assertThrows(
                BadRequestException.class,
                () -> abaPaymentService.createQr(
                        AbaQrRequest.builder()
                                .orderNumber("SALE-INVALID")
                                .amount(BigDecimal.ZERO)
                                .build(),
                        "cashier@brownpos.com"
                )
        );

        assertEquals("Amount must be greater than zero.", ex.getMessage());
    }

    @Test
    void shouldCreateQrResponseFromSandboxApi() {
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("status", Map.of("code", "00", "message", "Success.", "tran_id", "ABA-TRX-001"));
        response.put("qrString", "KHQR-DEMO-STRING");
        response.put("amount", "10.00");
        response.put("currency", "USD");
        when(abaPaywayClient.createQr(anyString(), any())).thenReturn(response);

        AbaQrResponse qrResponse = abaPaymentService.createQr(
                AbaQrRequest.builder()
                        .orderNumber("SALE-002")
                        .amount(new BigDecimal("10.00"))
                        .currency("USD")
                        .description("BrownPOS Sale")
                        .customerName("Walk-in Customer")
                        .build(),
                "cashier@brownpos.com"
        );

        assertTrue(qrResponse.isSuccess());
        assertEquals("ABA-TRX-001", qrResponse.getTransactionId());
        assertEquals("SALE-002", qrResponse.getMerchantRefNo());
        assertEquals("KHQR-DEMO-STRING", qrResponse.getQrText());
        assertEquals("PENDING", qrResponse.getPaymentStatus());
    }

    @Test
    void officialSampleRequestModeShouldPostAllOfficialFieldsInExactOrder() {
        properties.setQrRequestMode("official-sample");
        properties.setQrNullHashMode("empty");

        Map<String, Object> payload = createQrAndCapturePayload(
                AbaQrRequest.builder()
                        .orderNumber("SALE-OFFICIAL")
                        .amount(new BigDecimal("5.50"))
                        .description("BrownPOS Sale")
                        .customerName("Walk-in Customer")
                        .build()
        );

        List<String> expectedRequestFields = new ArrayList<>(OFFICIAL_SAMPLE_FIELDS);
        expectedRequestFields.add("hash");
        assertEquals(expectedRequestFields, new ArrayList<>(payload.keySet()));
        assertEquals(null, payload.get("return_deeplink"));
        assertEquals(null, payload.get("custom_fields"));
        assertEquals(null, payload.get("return_params"));
        assertEquals(null, payload.get("payout"));
        assertEquals(6, payload.get("lifetime"));
        assertEquals("template3_color", payload.get("qr_image_template"));
        assertEquals("purchase", payload.get("purchase_type"));
        assertEquals("abapay_khqr", payload.get("payment_option"));
        assertEquals("USD", payload.get("currency"));
        assertEquals("5.5", String.valueOf(payload.get("amount")));
        assertTrue(payload.get("amount") instanceof Number);
        assertFalse(OFFICIAL_SAMPLE_FIELDS.contains("hash"));
        assertHashMatchesFields(payload, OFFICIAL_QR_HASH_FIELDS);
    }

    @Test
    void officialSampleNullHashModeSkipShouldKeepNullsPostedButSkipThemInHash() {
        properties.setQrRequestMode("official-sample");
        properties.setQrNullHashMode("skip");

        Map<String, Object> payload = createQrAndCapturePayload(
                AbaQrRequest.builder()
                        .orderNumber("SALE-OFFICIAL-SKIP")
                        .amount(new BigDecimal("5.50"))
                        .build()
        );

        List<String> expectedHashFields = OFFICIAL_QR_HASH_FIELDS.stream()
                .filter(field -> payload.get(field) != null)
                .toList();
        assertEquals(null, payload.get("return_deeplink"));
        assertEquals(null, payload.get("custom_fields"));
        assertEquals(null, payload.get("return_params"));
        assertEquals(null, payload.get("payout"));
        assertFalse(expectedHashFields.contains("return_params"));
        assertHashMatchesFields(payload, expectedHashFields);
    }

    @Test
    void officialSampleShouldBase64EncodeCallbackAndItemsAndKeepItemShape() {
        properties.setQrRequestMode("official-sample");

        Map<String, Object> payload = createQrAndCapturePayload(
                AbaQrRequest.builder()
                        .orderNumber("SALE-OFFICIAL-BASE64")
                        .amount(new BigDecimal("5.50"))
                        .description("BrownPOS Sale")
                        .build()
        );

        assertEquals("https://example.com/api/payments/aba/callback", decodeBase64(String.valueOf(payload.get("callback_url"))));
        String decodedItemsJson = decodeBase64(String.valueOf(payload.get("items")));
        assertEquals("[{\"name\":\"BrownPOS Sale\",\"quantity\":1,\"price\":5.5}]", decodedItemsJson);
    }

    @Test
    void officialSampleDebugLogShouldShowSafeParityFields() {
        properties.setQrRequestMode("official-sample");
        properties.setQrNullHashMode("empty");
        properties.setDebugHash(true);

        Logger logger = (Logger) LoggerFactory.getLogger(AbaPaymentServiceImpl.class);
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        logger.addAppender(appender);

        Map<String, Object> payload;
        try {
            payload = createQrAndCapturePayload(
                    AbaQrRequest.builder()
                            .orderNumber("SALE-OFFICIAL-DEBUG")
                            .amount(new BigDecimal("5.50"))
                            .build()
            );
        } finally {
            logger.detachAppender(appender);
            appender.stop();
        }

        String debugLog = appender.list.stream()
                .map(ILoggingEvent::getFormattedMessage)
                .filter(message -> message.contains("ABA hash debug:"))
                .reduce((first, second) -> second)
                .orElse("");

        assertTrue(debugLog.contains("qr_request_mode=official-sample"));
        assertTrue(debugLog.contains("qr_null_hash_mode=empty"));
        assertTrue(debugLog.contains("null_fields=[return_deeplink, custom_fields, return_params, payout]"));
        assertTrue(debugLog.contains("hash_preview="));
        assertFalse(debugLog.contains(properties.normalizedPublicKey()));
        assertFalse(debugLog.contains(String.valueOf(payload.get("hash"))));
    }

    @Test
    void postedOrderStrategyShouldUseRequestFieldOrder() {
        properties.setQrHashStrategy("posted-order");

        Map<String, Object> payload = createQrAndCapturePayload(
                AbaQrRequest.builder()
                        .orderNumber("SALE-ORDER")
                        .amount(new BigDecimal("10.00"))
                        .currency("USD")
                        .description("BrownPOS Sale")
                        .customerName("Walk-in Customer")
                        .returnDeeplink("brownpos://aba/return")
                        .customFields("{\"source\":\"pos\"}")
                        .payout("[{\"acc\":\"001\",\"amt\":\"1\"}]")
                        .qrImageTemplate("template3_color")
                        .build()
        );

        assertHashMatchesFields(
                payload,
                List.of(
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
                )
        );
    }

    @Test
    void docsSampleOrderStrategyShouldUseDeterministicDocsSequence() {
        properties.setQrHashStrategy("docs-sample-order");

        Map<String, Object> payload = createQrAndCapturePayload(
                AbaQrRequest.builder()
                        .orderNumber("SALE-ORDER-DOCS")
                        .amount(new BigDecimal("10.00"))
                        .currency("USD")
                        .returnDeeplink("brownpos://aba/return")
                        .customFields("{\"source\":\"pos\"}")
                        .payout("[{\"acc\":\"001\",\"amt\":\"1\"}]")
                        .build()
        );

        assertHashMatchesFields(
                payload,
                List.of(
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
                )
        );
    }

    @Test
    void qrCoreOrderStrategyShouldIncludeOnlyCorePostedFields() {
        properties.setQrHashStrategy("docs-core-order");

        Map<String, Object> payload = createQrAndCapturePayload(
                AbaQrRequest.builder()
                        .orderNumber("SALE-ORDER-CORE")
                        .amount(new BigDecimal("10.00"))
                        .currency("USD")
                        .build()
        );

        assertHashMatchesFields(
                payload,
                List.of(
                        "req_time",
                        "merchant_id",
                        "tran_id",
                        "amount",
                        "items",
                        "currency",
                        "payment_option",
                        "callback_url"
                )
        );
    }

    @Test
    void qrCurrentOrderStrategyShouldMatchCurrentSequence() {
        properties.setQrHashStrategy("current-order");

        Map<String, Object> payload = createQrAndCapturePayload(
                AbaQrRequest.builder()
                        .orderNumber("SALE-ORDER-CURRENT")
                        .amount(new BigDecimal("10.00"))
                        .currency("USD")
                        .build()
        );

        assertHashMatchesFields(
                payload,
                List.of(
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
                )
        );
    }

    @Test
    void alphabeticalOrderStrategyShouldSortPostedFields() {
        properties.setQrHashStrategy("alphabetical-order");

        Map<String, Object> payload = createQrAndCapturePayload(
                AbaQrRequest.builder()
                        .orderNumber("SALE-ORDER-ALPHA")
                        .amount(new BigDecimal("10.00"))
                        .currency("USD")
                        .build()
        );

        List<String> expectedFields = new ArrayList<>(payload.keySet());
        expectedFields.remove("hash");
        expectedFields.sort(String::compareTo);
        assertHashMatchesFields(payload, expectedFields);
    }

    @Test
    void allStrategiesShouldBeDeterministicForFieldOrder() {
        Map<String, List<String>> expectedFieldsByStrategy = new LinkedHashMap<>();
        expectedFieldsByStrategy.put("official-qr-order", List.of(
                "req_time", "merchant_id", "tran_id", "amount", "items", "first_name", "last_name",
                "email", "phone", "purchase_type", "payment_option", "callback_url", "currency",
                "return_params", "lifetime"
        ));
        expectedFieldsByStrategy.put("posted-order", List.of(
                "req_time", "merchant_id", "tran_id", "first_name", "last_name", "email", "phone",
                "amount", "purchase_type", "payment_option", "items", "currency", "callback_url",
                "return_params", "lifetime"
        ));
        expectedFieldsByStrategy.put("current-order", List.of(
                "req_time", "merchant_id", "tran_id", "first_name", "last_name", "email", "phone",
                "amount", "purchase_type", "payment_option", "items", "currency", "callback_url",
                "return_params", "lifetime"
        ));
        expectedFieldsByStrategy.put("docs-core-order", List.of(
                "req_time", "merchant_id", "tran_id", "amount", "items", "currency", "payment_option", "callback_url"
        ));
        expectedFieldsByStrategy.put("docs-sample-order", List.of(
                "req_time", "merchant_id", "tran_id", "first_name", "last_name", "email", "phone",
                "amount", "purchase_type", "payment_option", "items", "currency", "callback_url"
        ));
        expectedFieldsByStrategy.put("alphabetical-order", List.of(
                "amount", "callback_url", "currency", "email", "first_name", "items", "last_name",
                "lifetime", "merchant_id", "payment_option", "phone", "purchase_type", "req_time",
                "return_params", "tran_id"
        ));

        AbaQrRequest request = AbaQrRequest.builder()
                .orderNumber("SALE-ORDER-DETERMINISTIC")
                .amount(new BigDecimal("10.00"))
                .currency("USD")
                .build();

        for (Map.Entry<String, List<String>> entry : expectedFieldsByStrategy.entrySet()) {
            properties.setQrHashStrategy(entry.getKey());
            Map<String, Object> firstPayload = createQrAndCapturePayload(request);
            Map<String, Object> secondPayload = createQrAndCapturePayload(request);

            try {
                assertHashMatchesFields(firstPayload, entry.getValue());
                assertHashMatchesFields(secondPayload, entry.getValue());
            } catch (AssertionError ex) {
                throw new AssertionError("Strategy mismatch: " + entry.getKey(), ex);
            }
        }
    }

    @Test
    void amountModeFixed2ShouldProduceTwoDecimals() {
        properties.setQrAmountMode("fixed-2");

        Map<String, Object> payload = createQrAndCapturePayload(
                AbaQrRequest.builder()
                        .orderNumber("SALE-ORDER-AMOUNT-F2")
                        .amount(new BigDecimal("5.5"))
                        .currency("USD")
                        .build()
        );

        assertEquals("5.50", String.valueOf(payload.get("amount")));
        assertTrue(payload.get("amount") instanceof Number);
    }

    @Test
    void amountModeDecimalTrimShouldProduceSingleDecimal() {
        properties.setQrAmountMode("decimal-trim");

        Map<String, Object> payload = createQrAndCapturePayload(
                AbaQrRequest.builder()
                        .orderNumber("SALE-ORDER-AMOUNT-DT")
                        .amount(new BigDecimal("5.50"))
                        .currency("USD")
                        .build()
        );

        assertEquals("5.5", String.valueOf(payload.get("amount")));
        assertTrue(payload.get("amount") instanceof Number);
    }

    @Test
    void itemsPriceDecimalTrimShouldProduceNumericPrice() {
        properties.setQrItemsPriceMode("decimal-trim");

        Map<String, Object> payload = createQrAndCapturePayload(
                AbaQrRequest.builder()
                        .orderNumber("SALE-ORDER-ITEMS-PRICE")
                        .amount(new BigDecimal("5.50"))
                        .currency("USD")
                        .build()
        );

        String decodedItemsJson = decodeBase64(String.valueOf(payload.get("items")));
        assertTrue(decodedItemsJson.contains("\"price\":5.5"));
    }

    @Test
    void itemsIncludeCurrencyFalseShouldRemoveItemCurrency() {
        properties.setQrItemsIncludeCurrency(false);

        Map<String, Object> payload = createQrAndCapturePayload(
                AbaQrRequest.builder()
                        .orderNumber("SALE-ORDER-ITEMS-CUR")
                        .amount(new BigDecimal("5.50"))
                        .currency("USD")
                        .build()
        );

        String decodedItemsJson = decodeBase64(String.valueOf(payload.get("items")));
        assertFalse(decodedItemsJson.contains("\"currency\""));
    }

    @Test
    void amountModeDecimalTrimShouldNotProduceScientificNotationForMultiplesOfTen() {
        properties.setQrAmountMode("decimal-trim");
        properties.setQrItemsPriceMode("decimal-trim");

        Map<String, Object> payload = createQrAndCapturePayload(
                AbaQrRequest.builder()
                        .orderNumber("SALE-ORDER-TEN")
                        .amount(new BigDecimal("10.00"))
                        .currency("USD")
                        .build()
        );

        assertEquals("10", String.valueOf(payload.get("amount")));
        String decodedItemsJson = decodeBase64(String.valueOf(payload.get("items")));
        assertTrue(decodedItemsJson.contains("\"price\":10}"));
        assertFalse(decodedItemsJson.contains("1E+1"));
    }

    @Test
    void postedBodyAndHashShouldUseSameAmountAndItemsValues() {
        properties.setQrHashStrategy("official-qr-order");
        properties.setQrHashIncludeReturnParams(true);
        properties.setQrHashIncludeLifetime(true);
        properties.setQrHashCallbackMode("posted");
        properties.setQrHashItemsMode("posted");
        properties.setQrAmountMode("decimal-trim");
        properties.setQrItemsPriceMode("decimal-trim");
        properties.setQrItemsIncludeCurrency(false);

        Map<String, Object> payload = createQrAndCapturePayload(
                AbaQrRequest.builder()
                        .orderNumber("SALE-ORDER-AMOUNT")
                        .amount(new BigDecimal("44.00"))
                        .currency("USD")
                        .build()
        );

        assertEquals("44", String.valueOf(payload.get("amount")));
        assertHashMatchesFields(
                payload,
                List.of(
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
                        "currency",
                        "return_params",
                        "lifetime"
                )
        );
    }

    @Test
    void debugLogShouldShowNoExcludedFieldsWhenConfiguredToIncludeReturnParamsAndLifetime() {
        properties.setDebugHash(true);
        properties.setQrHashStrategy("official-qr-order");
        properties.setQrHashIncludeReturnParams(true);
        properties.setQrHashIncludeLifetime(true);
        properties.setQrHashCallbackMode("posted");
        properties.setQrHashItemsMode("posted");

        Logger logger = (Logger) LoggerFactory.getLogger(AbaPaymentServiceImpl.class);
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        logger.addAppender(appender);

        try {
            Map<String, Object> payload = createQrAndCapturePayload(
                    AbaQrRequest.builder()
                            .orderNumber("SALE-ORDER-DEBUG")
                            .amount(new BigDecimal("44.00"))
                            .currency("USD")
                            .build()
            );

            assertHashMatchesFields(
                    payload,
                    List.of(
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
                            "currency",
                            "return_params",
                            "lifetime"
                    )
            );
        } finally {
            logger.detachAppender(appender);
            appender.stop();
        }

        String debugLog = appender.list.stream()
                .map(ILoggingEvent::getFormattedMessage)
                .filter(message -> message.contains("ABA hash debug:"))
                .reduce((first, second) -> second)
                .orElse("");

        assertTrue(debugLog.contains("qr_hash_strategy=official-qr-order"));
        assertTrue(debugLog.contains("fields_posted_but_not_hashed=[]"));
    }

    @Test
    void shouldMapUnknownStatusToPendingAndNotPaid() {
        when(abaPaywayClient.checkTransaction(anyString(), anyMap(), anyBoolean())).thenReturn(
                Map.of(
                        "status", Map.of("code", "00", "tran_id", "ABA-UNKNOWN-1"),
                        "data", Map.of(
                                "payment_status", "SOMETHING_NEW",
                                "payment_status_code", "99",
                                "payment_amount", "5.00",
                                "payment_currency", "USD"
                        )
                )
        );

        AbaPaymentStatusResponse status = abaPaymentService.getStatus("ABA-UNKNOWN-1");

        assertEquals("PENDING", status.getPaymentStatus());
        assertFalse(Boolean.TRUE.equals(status.getPaid()));
    }

    @Test
    void shouldMapLegacyCheckTransactionApprovedResponseToPaid() {
        when(abaPaywayClient.checkTransaction(anyString(), anyMap(), anyBoolean())).thenReturn(
                Map.of(
                        "status", 0,
                        "description", "approved",
                        "amount", 10.00,
                        "totalAmount", 10.00,
                        "original_currency", "USD",
                        "tran_id", "ABA-LEGACY-001",
                        "datetime", "2026-05-30 10:15:00"
                )
        );

        AbaPaymentStatusResponse status = abaPaymentService.getStatus("ABA-LEGACY-001");

        assertTrue(status.isSuccess());
        assertEquals("PAID", status.getPaymentStatus());
        assertTrue(Boolean.TRUE.equals(status.getPaid()));
        assertEquals("ABA-LEGACY-001", status.getTransactionId());
    }

    @Test
    void shouldRejectCallbackWhenSignatureMissingInStrictMode() {
        Map<String, Object> payload = Map.of(
                "tran_id", "TXN-001",
                "status", "0",
                "merchant_ref_no", "REF-001"
        );

        assertThrows(UnauthorizedException.class, () -> abaPaymentService.handleCallback(payload, null));
    }

    @Test
    void shouldRejectCallbackWhenSignatureInvalid() {
        Map<String, Object> payload = Map.of(
                "tran_id", "TXN-002",
                "status", "0",
                "merchant_ref_no", "REF-002"
        );

        assertThrows(UnauthorizedException.class, () -> abaPaymentService.handleCallback(payload, "invalid-signature"));
    }

    @Test
    void shouldAcceptCallbackWhenSignatureValid() {
        Map<String, Object> payload = Map.of(
                "tran_id", "TXN-003",
                "status", "0",
                "merchant_ref_no", "REF-003"
        );
        String signature = abaSignatureService.generateHashFromOrderedValues(
                new TreeMap<>(payload).values(),
                properties.getPublicKey()
        );

        AbaCallbackResponse response = abaPaymentService.handleCallback(payload, signature);

        assertTrue(response.isSuccess());
        assertEquals("TXN-003", response.getTransactionId());
        assertEquals(PaymentStatus.PAID.name(), response.getPaymentStatus());
    }

    @Test
    void shouldAcceptCallbackWhenRawBodySignatureValid() {
        String rawBody = "{\"tran_id\":\"TXN-RAW-001\",\"status\":\"0\",\"merchant_ref_no\":\"REF-RAW-001\"}";
        Map<String, Object> payload = Map.of(
                "tran_id", "TXN-RAW-001",
                "status", "0",
                "merchant_ref_no", "REF-RAW-001"
        );
        String signature = abaSignatureService.generateHashFromOrderedValues(
                List.of(rawBody),
                properties.getPublicKey()
        );

        AbaCallbackResponse response = abaPaymentService.handleCallback(payload, rawBody, signature);

        assertTrue(response.isSuccess());
        assertEquals("TXN-RAW-001", response.getTransactionId());
        assertEquals(PaymentStatus.PAID.name(), response.getPaymentStatus());
    }

    @Test
    void callbackStatusCode00ShouldMapToPaid() {
        Map<String, Object> payload = Map.of(
                "tran_id", "TXN-004",
                "status", "00",
                "merchant_ref_no", "REF-004"
        );
        String signature = abaSignatureService.generateHashFromOrderedValues(
                new TreeMap<>(payload).values(),
                properties.getPublicKey()
        );

        AbaCallbackResponse response = abaPaymentService.handleCallback(payload, signature);
        assertEquals(PaymentStatus.PAID.name(), response.getPaymentStatus());
    }

    @Test
    void callbackStatusVariantsShouldMapSafely() {
        assertCallbackMappedStatus("FAILED", PaymentStatus.FAILED.name());
        assertCallbackMappedStatus("CANCELLED", PaymentStatus.CANCELLED.name());
        assertCallbackMappedStatus("EXPIRED", PaymentStatus.EXPIRED.name());
    }

    @Test
    void mockModeShouldGenerateLocalQrAndAllowSimulatedConfirmationWithoutExternalCalls() {
        properties.setMode("mock");
        properties.setMerchantId("");
        properties.setPublicKey("");
        properties.setApiUrl("");

        Map<String, AbaQrPayment> store = new LinkedHashMap<>();
        when(abaQrPaymentRepository.save(any(AbaQrPayment.class))).thenAnswer(invocation -> {
            AbaQrPayment saved = invocation.getArgument(0);
            store.put(saved.getAbaTransactionId(), saved);
            return saved;
        });
        when(abaQrPaymentRepository.findFirstByAbaTransactionIdOrderByCreatedAtDesc(anyString()))
                .thenAnswer(invocation -> Optional.ofNullable(store.get(invocation.getArgument(0))));

        AbaQrResponse qr = abaPaymentService.createQr(
                AbaQrRequest.builder()
                        .orderNumber("SALE-MOCK-001")
                        .amount(new BigDecimal("2.42"))
                        .currency("USD")
                        .build(),
                "admin@brownpos.com"
        );

        assertTrue(qr.isSuccess());
        assertEquals("mock", qr.getMode());
        assertEquals("PENDING", qr.getPaymentStatus());
        assertTrue(qr.getQrImageUrl().startsWith("data:image/svg+xml;base64,"));
        verify(abaPaywayClient, never()).createQr(anyString(), anyMap());

        AbaPaymentStatusResponse beforePaid = abaPaymentService.getStatus(qr.getTransactionId());
        assertFalse(Boolean.TRUE.equals(beforePaid.getPaid()));

        AbaPaymentStatusResponse simulated = abaPaymentService.simulateMockPayment(qr.getTransactionId(), "PAID");
        assertTrue(Boolean.TRUE.equals(simulated.getPaid()));
        assertEquals("PAID", simulated.getPaymentStatus());

        AbaPaymentStatusResponse verified = abaPaymentService.verifyPaymentForCheckout(
                qr.getTransactionId(),
                new BigDecimal("2.42")
        );
        assertTrue(Boolean.TRUE.equals(verified.getPaid()));
        verify(abaPaywayClient, never()).checkTransaction(anyString(), anyMap(), anyBoolean());
    }

    @Test
    void simulateMockPaymentShouldBeRejectedOutsideMockMode() {
        properties.setMode("sandbox");

        BadRequestException ex = assertThrows(
                BadRequestException.class,
                () -> abaPaymentService.simulateMockPayment("MOCK-123", "PAID")
        );

        assertTrue(ex.getMessage().contains("ABA_PAYWAY_MODE=mock"));
    }

    private Map<String, Object> createQrAndCapturePayload(AbaQrRequest request) {
        clearInvocations(abaPaywayClient);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("status", Map.of("code", "00", "message", "Success.", "tran_id", "ABA-TRX-CAPTURE"));
        response.put("qrString", "KHQR-DEMO-CAPTURE");
        response.put("amount", "10.00");
        response.put("currency", "USD");
        when(abaPaywayClient.createQr(anyString(), any())).thenReturn(response);

        abaPaymentService.createQr(request, "cashier@brownpos.com");

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> payloadCaptor = ArgumentCaptor.forClass((Class) Map.class);
        verify(abaPaywayClient).createQr(anyString(), payloadCaptor.capture());
        return payloadCaptor.getValue();
    }

    private String decodeBase64(String value) {
        return new String(Base64.getDecoder().decode(value), StandardCharsets.UTF_8);
    }

    private void assertHashMatchesFields(Map<String, Object> payload, List<String> fieldsInOrder) {
        List<Object> values = new ArrayList<>();
        for (String field : fieldsInOrder) {
            values.add(payload.get(field));
        }
        String expectedHash = abaSignatureService.generateHashFromOrderedValues(
                values,
                properties.normalizedPublicKey()
        );
        assertEquals(expectedHash, String.valueOf(payload.get("hash")));
    }

    private void assertCallbackMappedStatus(String inputStatus, String expectedStatus) {
        Map<String, Object> payload = Map.of(
                "tran_id", "TXN-" + inputStatus,
                "payment_status", inputStatus,
                "payment_status_code", "9",
                "merchant_ref_no", "REF-" + inputStatus
        );
        String signature = abaSignatureService.generateHashFromOrderedValues(
                new TreeMap<>(payload).values(),
                properties.getPublicKey()
        );
        AbaCallbackResponse response = abaPaymentService.handleCallback(payload, signature);
        assertEquals(expectedStatus, response.getPaymentStatus());
    }
}
