package com.brownpos.backend.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.StringUtils;

@Getter
@Setter
@ConfigurationProperties(prefix = "aba.payway")
public class AbaPaywayProperties {

    private String mode = "sandbox";
    private String merchantId;
    private String publicKey;
    private String rsaPublicKey;
    private String rsaPrivateKey;
    private String apiUrl;
    private String callbackUrl;
    private String returnDeeplink;
    private String qrImageTemplate = "template3_color";
    private int qrLifetime = 6;
    private boolean debugHash = false;
    private String qrRequestMode = "official-sample";
    private String qrNullHashMode = "empty";
    private boolean qrHashIncludeReturnParams = false;
    private boolean qrHashIncludeLifetime = false;
    private String qrHashStrategy = "official-qr-order";
    private String qrHashCallbackMode = "posted";
    private String qrHashItemsMode = "posted";
    private String qrAmountMode = "decimal-trim";
    private String qrItemsPriceMode = "decimal-trim";
    private boolean qrItemsIncludeCurrency = false;
    private boolean strictCallbackSignature = true;
    private boolean allowLegacyStatusFallback = true;

    public boolean isSandboxMode() {
        return "sandbox".equalsIgnoreCase(String.valueOf(mode).trim());
    }

    public boolean isMockMode() {
        return "mock".equalsIgnoreCase(String.valueOf(mode).trim());
    }

    public boolean hasRequiredCredentials() {
        return StringUtils.hasText(merchantId)
                && StringUtils.hasText(normalizedPublicKey())
                && StringUtils.hasText(apiUrl);
    }

    public String normalizedApiUrl() {
        if (!StringUtils.hasText(apiUrl)) {
            return "";
        }
        String normalized = apiUrl.trim().replaceAll("/+$", "");
        // Accept either host-only values or mistakenly pasted full endpoint URLs.
        // The client appends operation paths, so strip trailing API path segments if present.
        return normalized.replaceAll(
                "(?i)/api/payment-gateway(?:/v\\d+)?(?:/payments(?:/[a-z0-9-]+)?)?$",
                ""
        );
    }

    public String normalizedCallbackUrl() {
        if (!StringUtils.hasText(callbackUrl)) {
            return "";
        }
        return callbackUrl.trim();
    }

    public String normalizedReturnDeeplink() {
        if (!StringUtils.hasText(returnDeeplink)) {
            return "";
        }
        return returnDeeplink.trim();
    }

    public String normalizedQrImageTemplate() {
        if (!StringUtils.hasText(qrImageTemplate)) {
            return "official-sample".equals(normalizedQrRequestMode()) ? "template3_color" : "";
        }
        return qrImageTemplate.trim();
    }

    public int normalizedQrLifetime() {
        return qrLifetime > 0 ? qrLifetime : 6;
    }

    public String normalizedQrRequestMode() {
        if (!StringUtils.hasText(qrRequestMode)) {
            return "official-sample";
        }
        String normalized = qrRequestMode.trim().toLowerCase();
        if ("official-sample".equals(normalized) || "minimal".equals(normalized)) {
            return normalized;
        }
        return "official-sample";
    }

    public String normalizedQrNullHashMode() {
        if (!StringUtils.hasText(qrNullHashMode)) {
            return "empty";
        }
        String normalized = qrNullHashMode.trim().toLowerCase();
        if ("empty".equals(normalized) || "skip".equals(normalized)) {
            return normalized;
        }
        return "empty";
    }

    public String normalizedPublicKey() {
        if (!StringUtils.hasText(publicKey)) {
            return "";
        }
        String normalized = publicKey.trim().replace("\\n", "\n");
        if ((normalized.startsWith("\"") && normalized.endsWith("\""))
                || (normalized.startsWith("'") && normalized.endsWith("'"))) {
            normalized = normalized.substring(1, normalized.length() - 1).trim();
        }
        return normalized;
    }

    public String normalizedQrHashCallbackMode() {
        if (!StringUtils.hasText(qrHashCallbackMode)) {
            return "posted";
        }
        String normalized = qrHashCallbackMode.trim().toLowerCase();
        if ("plain".equals(normalized) || "base64".equals(normalized) || "posted".equals(normalized)) {
            return normalized;
        }
        return "posted";
    }

    public String normalizedQrHashItemsMode() {
        if (!StringUtils.hasText(qrHashItemsMode)) {
            return "posted";
        }
        String normalized = qrHashItemsMode.trim().toLowerCase();
        if ("raw-json".equals(normalized) || "base64".equals(normalized) || "posted".equals(normalized)) {
            return normalized;
        }
        return "posted";
    }

    public String normalizedQrHashStrategy() {
        if (!StringUtils.hasText(qrHashStrategy)) {
            return "official-qr-order";
        }
        String normalized = qrHashStrategy.trim().toLowerCase();
        if ("qr-current-order".equals(normalized)) {
            return "current-order";
        }
        if ("qr-core-order".equals(normalized)) {
            return "docs-core-order";
        }
        if ("official-qr-order".equals(normalized)
                || "posted-order".equals(normalized)
                || "current-order".equals(normalized)
                || "docs-core-order".equals(normalized)
                || "docs-sample-order".equals(normalized)
                || "alphabetical-order".equals(normalized)) {
            return normalized;
        }
        return "official-qr-order";
    }

    public String normalizedQrAmountMode() {
        if (!StringUtils.hasText(qrAmountMode)) {
            return "decimal-trim";
        }
        String normalized = qrAmountMode.trim().toLowerCase();
        if ("fixed-2".equals(normalized) || "decimal-trim".equals(normalized) || "raw-bigdecimal".equals(normalized)) {
            return normalized;
        }
        return "decimal-trim";
    }

    public String normalizedQrItemsPriceMode() {
        if (!StringUtils.hasText(qrItemsPriceMode)) {
            return "decimal-trim";
        }
        String normalized = qrItemsPriceMode.trim().toLowerCase();
        if ("fixed-2".equals(normalized) || "decimal-trim".equals(normalized)) {
            return normalized;
        }
        return "decimal-trim";
    }
}
