package com.brownpos.backend.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestTemplate;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

@Component
@RequiredArgsConstructor
public class AbaPaywayClient {

    private static final Logger log = LoggerFactory.getLogger(AbaPaywayClient.class);
    private static final String INVALID_API_URL_MESSAGE = "ABA PayWay API URL is invalid";
    private static final String CONNECTION_ERROR_MESSAGE = "Unable to connect to ABA PayWay sandbox";
    private static final Pattern SENSITIVE_PAIR_PATTERN = Pattern.compile(
            "(?i)(merchant[_-]?id|public[_-]?key|private[_-]?key|secret|password|token|signature|hash)\\s*[:=]\\s*([^,\\s]+)"
    );
    private static final Pattern LONG_SECRET_PATTERN = Pattern.compile("(?i)\\b[A-Za-z0-9+/=_-]{24,}\\b");

    private final ObjectMapper objectMapper;
    private final RestTemplate restTemplate = new RestTemplate();
    private static final ParameterizedTypeReference<Map<String, Object>> MAP_TYPE =
            new ParameterizedTypeReference<>() { };

    public Map<String, Object> createQr(String apiUrl, Map<String, Object> requestBody) {
        return postJson(apiUrl, "/api/payment-gateway/v1/payments/generate-qr", requestBody, "generate-qr");
    }

    public Map<String, Object> checkTransaction(String apiUrl, Map<String, Object> requestBody, boolean allowLegacyFallback) {
        if (!allowLegacyFallback) {
            return postJson(apiUrl, "/api/payment-gateway/v1/payments/check-transaction-2", requestBody, "check-transaction-2");
        }
        try {
            return postJson(apiUrl, "/api/payment-gateway/v1/payments/check-transaction-2", requestBody, "check-transaction-2");
        } catch (AbaPaywayClientException ex) {
            if (ex.getType() != AbaPaywayClientException.Type.REJECTED_REQUEST
                    || ex.getHttpStatus() == null
                    || ex.getHttpStatus() != 404) {
                throw ex;
            }
            // Sandbox compatibility fallback. For production, disable this unless required by official docs.
            return postJson(apiUrl, "/api/payment-gateway/v1/payments/check-transaction", requestBody, "check-transaction");
        }
    }

    public Map<String, Object> checkTransaction(String apiUrl, Map<String, Object> requestBody) {
        return checkTransaction(apiUrl, requestBody, true);
    }

    private Map<String, Object> postJson(String apiUrl, String path, Map<String, Object> requestBody, String operationName) {
        String endpoint = buildEndpoint(apiUrl, path);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<Map<String, Object>> entity = new HttpEntity<>(requestBody, headers);

        try {
            ResponseEntity<Map<String, Object>> response = restTemplate.exchange(
                    endpoint,
                    HttpMethod.POST,
                    entity,
                    MAP_TYPE
            );
            return response.getBody() != null ? response.getBody() : new LinkedHashMap<>();
        } catch (AbaPaywayClientException ex) {
            throw ex;
        } catch (HttpStatusCodeException ex) {
            String safeReason = extractSafeReason(ex.getResponseBodyAsString(), ex.getStatusCode().value(), ex.getStatusCode().toString());
            log.warn(
                    "ABA PayWay rejected {} request. endpoint={}, status={}, reason={}",
                    operationName,
                    sanitizeFreeText(endpoint),
                    ex.getStatusCode().value(),
                    safeReason
            );
            throw new AbaPaywayClientException(
                    AbaPaywayClientException.Type.REJECTED_REQUEST,
                    safeReason,
                    ex.getStatusCode().value(),
                    ex
            );
        } catch (Exception ex) {
            log.warn(
                    "Unable to connect to ABA PayWay during {} request. endpoint={}, reason={}",
                    operationName,
                    sanitizeFreeText(endpoint),
                    sanitizeFreeText(ex.getMessage())
            );
            throw new AbaPaywayClientException(AbaPaywayClientException.Type.CONNECTION_ERROR, CONNECTION_ERROR_MESSAGE, ex);
        }
    }

    private String buildEndpoint(String apiUrl, String path) {
        String base = StringUtils.hasText(apiUrl) ? apiUrl.trim().replaceAll("/+$", "") : "";
        if (!StringUtils.hasText(base) || !(base.startsWith("https://") || base.startsWith("http://"))) {
            throw new AbaPaywayClientException(AbaPaywayClientException.Type.INVALID_API_URL, INVALID_API_URL_MESSAGE, null);
        }
        String normalizedPath = path.startsWith("/") ? path : "/" + path;
        try {
            java.net.URI uri = java.net.URI.create(base);
            if (!StringUtils.hasText(uri.getHost())) {
                throw new AbaPaywayClientException(AbaPaywayClientException.Type.INVALID_API_URL, INVALID_API_URL_MESSAGE, null);
            }
            return base + normalizedPath;
        } catch (IllegalArgumentException ex) {
            throw new AbaPaywayClientException(AbaPaywayClientException.Type.INVALID_API_URL, INVALID_API_URL_MESSAGE, ex);
        }
    }

    private String extractSafeReason(String responseBody, int statusCode, String statusText) {
        String candidate = firstNonBlank(
                extractReasonFromJson(responseBody),
                statusText,
                "HTTP " + statusCode
        );
        return sanitizeFreeText(candidate);
    }

    private String extractReasonFromJson(String responseBody) {
        if (!StringUtils.hasText(responseBody)) {
            return null;
        }
        try {
            JsonNode root = objectMapper.readTree(responseBody);
            return firstNonBlank(
                    textAt(root, "/status/message"),
                    textAt(root, "/description"),
                    textAt(root, "/message"),
                    textAt(root, "/error/message"),
                    textAt(root, "/error"),
                    textAt(root, "/status")
            );
        } catch (Exception ex) {
            return responseBody;
        }
    }

    private String textAt(JsonNode root, String jsonPointer) {
        if (root == null || !StringUtils.hasText(jsonPointer)) {
            return null;
        }
        JsonNode node = root.at(jsonPointer);
        if (node == null || node.isMissingNode() || node.isNull()) {
            return null;
        }
        if (node.isValueNode()) {
            return normalizeNullableText(node.asText());
        }
        return normalizeNullableText(node.toString());
    }

    private String sanitizeFreeText(String input) {
        if (!StringUtils.hasText(input)) {
            return "";
        }
        String sanitized = input.replaceAll("[\\r\\n\\t]+", " ").trim();
        sanitized = SENSITIVE_PAIR_PATTERN.matcher(sanitized).replaceAll("$1=[redacted]");
        sanitized = LONG_SECRET_PATTERN.matcher(sanitized).replaceAll("[redacted]");
        if (sanitized.length() > 180) {
            sanitized = sanitized.substring(0, 180).trim() + "...";
        }
        return sanitized;
    }

    private String normalizeNullableText(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        return value.trim();
    }

    private String firstNonBlank(String... values) {
        for (String value : values) {
            if (StringUtils.hasText(value)) {
                return value.trim();
            }
        }
        return null;
    }
}
