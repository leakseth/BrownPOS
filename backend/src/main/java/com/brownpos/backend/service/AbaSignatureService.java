package com.brownpos.backend.service;

import com.brownpos.backend.exception.BadRequestException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

@Service
public class AbaSignatureService {

    private static final String HMAC_SHA_512 = "HmacSHA512";
    private static final List<String> CREATE_QR_CANONICAL_ORDER = List.of(
            // Official ABA PayWay Generate QR API b4hash concatenation order.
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
    private static final List<String> CHECK_TRANSACTION_CANONICAL_ORDER = List.of(
            // Canonical order aligned to PayWay Check Transaction request.
            "req_time",
            "merchant_id",
            "tran_id"
    );
    private static final Set<String> RESERVED_FIELDS = Set.of("hash");

    private final ObjectMapper objectMapper;

    public record HashComputation(List<String> fieldsInOrder, int canonicalLength, String hash) {
    }

    public AbaSignatureService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public String generateHashFromOrderedValues(Iterable<?> orderedValues, String secretKey) {
        StringBuilder payloadBuilder = new StringBuilder();
        for (Object value : orderedValues) {
            payloadBuilder.append(stringifyValue(value));
        }
        return generateHmac(payloadBuilder.toString(), secretKey);
    }

    public String buildCreateQrHash(Map<String, Object> requestFields, String secretKey) {
        validateRequiredFields(requestFields, Set.of(
                "req_time",
                "merchant_id",
                "tran_id",
                "first_name",
                "last_name",
                "amount",
                "purchase_type",
                "payment_option",
                "items",
                "currency"
        ), "Create QR");
        return buildHashFromCanonicalOrder(requestFields, CREATE_QR_CANONICAL_ORDER, secretKey, "Create QR");
    }

    public String buildCreateQrHashFromRequestOrder(Map<String, Object> requestFields, String secretKey) {
        return buildCreateQrHashComputationFromRequestOrder(requestFields, secretKey).hash();
    }

    public HashComputation buildHashComputationFromFieldSequence(
            Map<String, Object> requestFields,
            List<String> fieldSequence,
            Set<String> requiredFields,
            String secretKey,
            String operationName
    ) {
        if (requestFields == null || requestFields.isEmpty()) {
            throw new BadRequestException(operationName + " request is required.");
        }
        if (fieldSequence == null || fieldSequence.isEmpty()) {
            throw new BadRequestException(operationName + " hash field sequence is required.");
        }

        StringBuilder payloadBuilder = new StringBuilder();
        List<String> fieldsInOrder = new ArrayList<>();
        Set<String> required = requiredFields != null ? requiredFields : Set.of();

        for (String field : fieldSequence) {
            if (!StringUtils.hasText(field) || RESERVED_FIELDS.contains(field)) {
                continue;
            }
            if (!requestFields.containsKey(field)) {
                if (required.contains(field)) {
                    throw new BadRequestException(operationName + " hash missing required field: " + field);
                }
                continue;
            }

            Object value = requestFields.get(field);
            if (required.contains(field) && (value == null || !StringUtils.hasText(stringifyValue(value)))) {
                throw new BadRequestException(operationName + " hash requires non-empty field: " + field);
            }

            fieldsInOrder.add(field);
            payloadBuilder.append(stringifyValue(value));
        }

        String canonicalPayload = payloadBuilder.toString();
        return new HashComputation(
                List.copyOf(fieldsInOrder),
                canonicalPayload.length(),
                generateHmac(canonicalPayload, secretKey)
        );
    }

    public HashComputation buildCreateQrHashComputationFromRequestOrder(
            Map<String, Object> requestFields,
            String secretKey
    ) {
        validateRequiredFields(requestFields, Set.of(
                "req_time",
                "merchant_id",
                "tran_id",
                "first_name",
                "last_name",
                "amount",
                "purchase_type",
                "payment_option",
                "items",
                "currency"
        ), "Create QR");
        return buildHashComputationFromPostedFields(requestFields, secretKey, "Create QR");
    }

    public String buildCheckTransactionHash(Map<String, Object> requestFields, String secretKey) {
        validateRequiredFields(requestFields, Set.of("req_time", "merchant_id", "tran_id"), "Check transaction");
        return buildHashFromCanonicalOrder(requestFields, CHECK_TRANSACTION_CANONICAL_ORDER, secretKey, "Check transaction");
    }

    public boolean verifyCallbackSignature(Map<String, Object> payload, String secretKey, String receivedSignature) {
        if (!StringUtils.hasText(secretKey) || !StringUtils.hasText(receivedSignature) || payload == null || payload.isEmpty()) {
            return false;
        }

        Map<String, Object> sorted = new TreeMap<>(payload);
        String expectedSignature = generateHashFromOrderedValues(sorted.values(), secretKey);
        return MessageDigest.isEqual(
                expectedSignature.getBytes(StandardCharsets.UTF_8),
                receivedSignature.trim().getBytes(StandardCharsets.UTF_8)
        );
    }

    public boolean verifyRawCallbackSignature(String rawBody, String secretKey, String receivedSignature) {
        if (!StringUtils.hasText(secretKey) || !StringUtils.hasText(receivedSignature) || !StringUtils.hasText(rawBody)) {
            return false;
        }

        String expectedSignature = generateHmac(rawBody, secretKey);
        return MessageDigest.isEqual(
                expectedSignature.getBytes(StandardCharsets.UTF_8),
                receivedSignature.trim().getBytes(StandardCharsets.UTF_8)
        );
    }

    public String normalizePrivateKey(String key) {
        if (!StringUtils.hasText(key)) {
            return "";
        }
        return key.trim().replace("\\n", "\n");
    }

    private String generateHmac(String rawPayload, String secretKey) {
        if (!StringUtils.hasText(secretKey)) {
            return "";
        }

        try {
            Mac mac = Mac.getInstance(HMAC_SHA_512);
            SecretKeySpec secretKeySpec = new SecretKeySpec(secretKey.getBytes(StandardCharsets.UTF_8), HMAC_SHA_512);
            mac.init(secretKeySpec);
            byte[] hashBytes = mac.doFinal(rawPayload.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(hashBytes);
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to generate ABA PayWay signature.", ex);
        }
    }

    private String buildHashFromCanonicalOrder(
            Map<String, Object> requestFields,
            List<String> canonicalOrder,
            String secretKey,
            String operationName
    ) {
        if (requestFields == null || requestFields.isEmpty()) {
            throw new BadRequestException(operationName + " request is required.");
        }

        StringBuilder payloadBuilder = new StringBuilder();
        Set<String> knownFields = new LinkedHashSet<>(canonicalOrder);
        knownFields.addAll(RESERVED_FIELDS);

        for (String field : canonicalOrder) {
            if (requestFields.containsKey(field)) {
                payloadBuilder.append(stringifyValue(requestFields.get(field)));
            }
        }

        // If additional parameters are posted, include them in deterministic alphabetical order
        // so hash generation remains stable and does not depend on map iteration order.
        requestFields.keySet().stream()
                .filter(key -> !knownFields.contains(key))
                .sorted()
                .forEach(key -> payloadBuilder.append(stringifyValue(requestFields.get(key))));

        return generateHmac(payloadBuilder.toString(), secretKey);
    }

    private HashComputation buildHashComputationFromPostedFields(
            Map<String, Object> requestFields,
            String secretKey,
            String operationName
    ) {
        if (requestFields == null || requestFields.isEmpty()) {
            throw new BadRequestException(operationName + " request is required.");
        }

        StringBuilder payloadBuilder = new StringBuilder();
        List<String> fieldsInOrder = new ArrayList<>();
        requestFields.forEach((key, value) -> {
            if (!RESERVED_FIELDS.contains(key)) {
                fieldsInOrder.add(key);
                payloadBuilder.append(stringifyValue(value));
            }
        });
        String canonicalPayload = payloadBuilder.toString();
        return new HashComputation(
                List.copyOf(fieldsInOrder),
                canonicalPayload.length(),
                generateHmac(canonicalPayload, secretKey)
        );
    }

    private void validateRequiredFields(Map<String, Object> requestFields, Set<String> requiredFields, String operationName) {
        if (requestFields == null || requestFields.isEmpty()) {
            throw new BadRequestException(operationName + " request is required.");
        }
        for (String field : requiredFields) {
            if (!requestFields.containsKey(field)) {
                throw new BadRequestException(operationName + " hash missing required field: " + field);
            }
            Object value = requestFields.get(field);
            if (value == null || !StringUtils.hasText(stringifyValue(value))) {
                throw new BadRequestException(operationName + " hash requires non-empty field: " + field);
            }
        }
    }

    private String stringifyValue(Object value) {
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
}
