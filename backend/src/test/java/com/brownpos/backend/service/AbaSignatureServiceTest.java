package com.brownpos.backend.service;

import com.brownpos.backend.exception.BadRequestException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AbaSignatureServiceTest {

    private static final String SECRET = "sandbox-secret-key";

    private AbaSignatureService abaSignatureService;

    @BeforeEach
    void setUp() {
        abaSignatureService = new AbaSignatureService(new ObjectMapper());
    }

    @Test
    void createQrHashShouldBeDeterministicAndIndependentFromMapOrder() {
        Map<String, Object> payloadA = new LinkedHashMap<>();
        payloadA.put("req_time", "20260530091500");
        payloadA.put("merchant_id", "merchant-123");
        payloadA.put("tran_id", "TXN-001");
        payloadA.put("merchant_ref_no", "REF-001");
        payloadA.put("first_name", "Brown");
        payloadA.put("last_name", "POS");
        payloadA.put("email", "");
        payloadA.put("phone", "");
        payloadA.put("amount", new BigDecimal("10.00"));
        payloadA.put("purchase_type", "purchase");
        payloadA.put("payment_option", "abapay_khqr");
        payloadA.put("items", "W3siaXRlbSI6MX1d");
        payloadA.put("currency", "USD");
        payloadA.put("return_params", "REF-001");
        payloadA.put("lifetime", 6);

        Map<String, Object> payloadB = new LinkedHashMap<>();
        payloadB.put("amount", new BigDecimal("10.00"));
        payloadB.put("currency", "USD");
        payloadB.put("purchase_type", "purchase");
        payloadB.put("payment_option", "abapay_khqr");
        payloadB.put("merchant_ref_no", "REF-001");
        payloadB.put("tran_id", "TXN-001");
        payloadB.put("merchant_id", "merchant-123");
        payloadB.put("req_time", "20260530091500");
        payloadB.put("first_name", "Brown");
        payloadB.put("last_name", "POS");
        payloadB.put("items", "W3siaXRlbSI6MX1d");
        payloadB.put("return_params", "REF-001");
        payloadB.put("lifetime", 6);
        payloadB.put("phone", "");
        payloadB.put("email", "");

        String hashA = abaSignatureService.buildCreateQrHash(payloadA, SECRET);
        String hashB = abaSignatureService.buildCreateQrHash(payloadB, SECRET);

        assertEquals(hashA, hashB);
    }

    @Test
    void createQrHashShouldChangeWhenAmountOrTransactionChanges() {
        Map<String, Object> base = buildBaseCreateQrPayload();

        String hashBase = abaSignatureService.buildCreateQrHash(base, SECRET);

        Map<String, Object> changedAmount = new LinkedHashMap<>(base);
        changedAmount.put("amount", new BigDecimal("12.00"));
        String hashChangedAmount = abaSignatureService.buildCreateQrHash(changedAmount, SECRET);

        Map<String, Object> changedTranId = new LinkedHashMap<>(base);
        changedTranId.put("tran_id", "TXN-002");
        String hashChangedTranId = abaSignatureService.buildCreateQrHash(changedTranId, SECRET);

        assertNotEquals(hashBase, hashChangedAmount);
        assertNotEquals(hashBase, hashChangedTranId);
    }

    @Test
    void createQrHashShouldRejectMissingRequiredField() {
        Map<String, Object> payload = buildBaseCreateQrPayload();
        payload.remove("tran_id");

        assertThrows(BadRequestException.class, () -> abaSignatureService.buildCreateQrHash(payload, SECRET));
    }

    @Test
    void createQrHashComputationShouldFollowQrApiSampleFieldOrderAndFormat() {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("req_time", "20250312095439");
        payload.put("merchant_id", "keng.dara.online");
        payload.put("tran_id", "20250311033231");
        payload.put("first_name", "ABA");
        payload.put("last_name", "Bank");
        payload.put("email", "aba.bank@gmail.com");
        payload.put("phone", "012345678");
        payload.put("amount", new BigDecimal("0.01"));
        payload.put("purchase_type", "purchase");
        payload.put("payment_option", "abapay_khqr");
        payload.put("items", "W3sibmFtZSI6IicgVU5JT04gU0VMRUNUIG51bGwsIHZlcnNpb24oKSwgbnVsbCAtLSIsInF1YW50aXR5IjozLCJwcmljZSI6MTAwLjAxfV0=");
        payload.put("currency", "USD");
        payload.put("callback_url", "aHR0cHM6Ly9hcGkuY2FsbGJhY2suY29tL25vdGlmeQ==");
        payload.put("return_deeplink", null);
        payload.put("custom_fields", null);
        payload.put("return_params", null);
        payload.put("payout", null);
        payload.put("lifetime", 6);
        payload.put("qr_image_template", "template3_color");

        List<String> strictSequence = List.of(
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
        Set<String> requiredFields = Set.of(
                "req_time",
                "merchant_id",
                "tran_id",
                "first_name",
                "last_name",
                "amount",
                "purchase_type",
                "payment_option",
                "items",
                "currency",
                "callback_url"
        );

        AbaSignatureService.HashComputation first = abaSignatureService
                .buildHashComputationFromFieldSequence(
                        payload,
                        strictSequence,
                        requiredFields,
                        SECRET,
                        "Create QR"
                );
        AbaSignatureService.HashComputation second = abaSignatureService
                .buildHashComputationFromFieldSequence(
                        payload,
                        strictSequence,
                        requiredFields,
                        SECRET,
                        "Create QR"
                );

        assertEquals(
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
                ),
                first.fieldsInOrder()
        );

        String expectedCanonical =
                "20250312095439"
                        + "keng.dara.online"
                        + "20250311033231"
                        + "ABA"
                        + "Bank"
                        + "aba.bank@gmail.com"
                        + "012345678"
                        + "0.01"
                        + "purchase"
                        + "abapay_khqr"
                        + "W3sibmFtZSI6IicgVU5JT04gU0VMRUNUIG51bGwsIHZlcnNpb24oKSwgbnVsbCAtLSIsInF1YW50aXR5IjozLCJwcmljZSI6MTAwLjAxfV0="
                        + "USD"
                        + "aHR0cHM6Ly9hcGkuY2FsbGJhY2suY29tL25vdGlmeQ==";

        String expectedHash = abaSignatureService.generateHashFromOrderedValues(
                List.of(expectedCanonical),
                SECRET
        );

        assertEquals(expectedCanonical.length(), first.canonicalLength());
        assertEquals(expectedHash, first.hash());
        assertEquals(first.canonicalLength(), second.canonicalLength());
        assertEquals(first.hash(), second.hash());
    }

    @Test
    void checkTransactionHashShouldBeDeterministicAndIndependentFromMapOrder() {
        Map<String, Object> payloadA = new LinkedHashMap<>();
        payloadA.put("req_time", "20260530100000");
        payloadA.put("merchant_id", "merchant-123");
        payloadA.put("tran_id", "TXN-100");

        Map<String, Object> payloadB = new LinkedHashMap<>();
        payloadB.put("tran_id", "TXN-100");
        payloadB.put("merchant_id", "merchant-123");
        payloadB.put("req_time", "20260530100000");

        String hashA = abaSignatureService.buildCheckTransactionHash(payloadA, SECRET);
        String hashB = abaSignatureService.buildCheckTransactionHash(payloadB, SECRET);

        assertEquals(hashA, hashB);
    }

    @Test
    void checkTransactionHashShouldRejectMissingRequiredField() {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("req_time", "20260530100000");
        payload.put("merchant_id", "merchant-123");

        assertThrows(BadRequestException.class, () -> abaSignatureService.buildCheckTransactionHash(payload, SECRET));
    }

    @Test
    void createQrHashShouldFollowOfficialPaywayB4HashOrderAndAvoidScientificNotation() {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("req_time", "20260530091500");
        payload.put("merchant_id", "merchant-123");
        payload.put("tran_id", "TXN-010");
        payload.put("first_name", "John");
        payload.put("last_name", "Doe");
        payload.put("email", "john@example.com");
        payload.put("phone", "012345678");
        payload.put("amount", new BigDecimal("10.00").stripTrailingZeros());
        payload.put("purchase_type", "purchase");
        payload.put("payment_option", "abapay_khqr");
        payload.put("items", "W3siaXRlbSI6MX1d");
        payload.put("currency", "USD");
        payload.put("callback_url", "aHR0cHM6Ly9leGFtcGxlLmNvbS9jYWxsYmFjaw==");
        payload.put("return_deeplink", null);
        payload.put("custom_fields", null);
        payload.put("return_params", null);
        payload.put("payout", null);
        payload.put("lifetime", 6);
        payload.put("qr_image_template", "template3_color");

        String expectedCanonical =
                "20260530091500"
                        + "merchant-123"
                        + "TXN-010"
                        + "10"
                        + "W3siaXRlbSI6MX1d"
                        + "John"
                        + "Doe"
                        + "john@example.com"
                        + "012345678"
                        + "purchase"
                        + "abapay_khqr"
                        + "aHR0cHM6Ly9leGFtcGxlLmNvbS9jYWxsYmFjaw=="
                        + ""
                        + "USD"
                        + ""
                        + ""
                        + ""
                        + "6"
                        + "template3_color";

        String expectedHash = abaSignatureService.generateHashFromOrderedValues(List.of(expectedCanonical), SECRET);
        String actualHash = abaSignatureService.buildCreateQrHash(payload, SECRET);

        assertEquals(expectedHash, actualHash);
    }

    @Test
    void rawCallbackSignatureVerificationShouldAcceptExactBodyAndRejectTampering() {
        String rawBody = "{\"tran_id\":\"TXN-100\",\"status\":\"0\"}";
        String signature = abaSignatureService.generateHashFromOrderedValues(List.of(rawBody), SECRET);

        assertTrue(abaSignatureService.verifyRawCallbackSignature(rawBody, SECRET, signature));
        assertFalse(abaSignatureService.verifyRawCallbackSignature("{\"tran_id\":\"TXN-100\",\"status\":\"1\"}", SECRET, signature));
    }

    private Map<String, Object> buildBaseCreateQrPayload() {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("req_time", "20260530091500");
        payload.put("merchant_id", "merchant-123");
        payload.put("tran_id", "TXN-001");
        payload.put("merchant_ref_no", "REF-001");
        payload.put("first_name", "Brown");
        payload.put("last_name", "POS");
        payload.put("email", "");
        payload.put("phone", "");
        payload.put("amount", new BigDecimal("10.00"));
        payload.put("purchase_type", "purchase");
        payload.put("payment_option", "abapay_khqr");
        payload.put("items", "W3siaXRlbSI6MX1d");
        payload.put("currency", "USD");
        payload.put("return_params", "REF-001");
        payload.put("lifetime", 6);
        return payload;
    }
}
