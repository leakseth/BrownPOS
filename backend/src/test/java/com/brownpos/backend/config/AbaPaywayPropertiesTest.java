package com.brownpos.backend.config;

import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.mock.env.MockEnvironment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class AbaPaywayPropertiesTest {

    @Test
    void shouldBindFromEnvironmentStyleProperties() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("aba.payway.mode", "sandbox")
                .withProperty("aba.payway.merchant-id", "merchant-123")
                .withProperty("aba.payway.public-key", "public-key-abc")
                .withProperty("aba.payway.rsa-public-key", "rsa-public")
                .withProperty("aba.payway.rsa-private-key", "rsa-private")
                .withProperty("aba.payway.api-url", "https://checkout-sandbox.payway.com.kh/")
                .withProperty("aba.payway.callback-url", "https://example.com/callback")
                .withProperty("aba.payway.return-deeplink", "abamobilebank://pay")
                .withProperty("aba.payway.qr-image-template", "template3_color")
                .withProperty("aba.payway.debug-hash", "true")
                .withProperty("aba.payway.qr-hash-include-return-params", "true")
                .withProperty("aba.payway.qr-hash-include-lifetime", "false")
                .withProperty("aba.payway.qr-hash-strategy", "docs-core-order")
                .withProperty("aba.payway.qr-hash-callback-mode", "plain")
                .withProperty("aba.payway.qr-hash-items-mode", "raw-json")
                .withProperty("aba.payway.qr-amount-mode", "fixed-2")
                .withProperty("aba.payway.qr-items-price-mode", "fixed-2")
                .withProperty("aba.payway.qr-items-include-currency", "true")
                .withProperty("aba.payway.strict-callback-signature", "true")
                .withProperty("aba.payway.allow-legacy-status-fallback", "false");

        AbaPaywayProperties props = Binder.get(env)
                .bind("aba.payway", Bindable.of(AbaPaywayProperties.class))
                .orElseThrow(() -> new IllegalStateException("Failed to bind aba.payway properties."));

        assertEquals("sandbox", props.getMode());
        assertEquals("merchant-123", props.getMerchantId());
        assertEquals("public-key-abc", props.getPublicKey());
        assertEquals("rsa-public", props.getRsaPublicKey());
        assertEquals("rsa-private", props.getRsaPrivateKey());
        assertEquals("https://checkout-sandbox.payway.com.kh", props.normalizedApiUrl());
        assertEquals("https://example.com/callback", props.normalizedCallbackUrl());
        assertEquals("abamobilebank://pay", props.normalizedReturnDeeplink());
        assertEquals("template3_color", props.normalizedQrImageTemplate());
        assertTrue(props.isDebugHash());
        assertTrue(props.isQrHashIncludeReturnParams());
        assertFalse(props.isQrHashIncludeLifetime());
        assertEquals("docs-core-order", props.normalizedQrHashStrategy());
        assertEquals("plain", props.normalizedQrHashCallbackMode());
        assertEquals("raw-json", props.normalizedQrHashItemsMode());
        assertEquals("fixed-2", props.normalizedQrAmountMode());
        assertEquals("fixed-2", props.normalizedQrItemsPriceMode());
        assertTrue(props.isQrItemsIncludeCurrency());
        assertTrue(props.isStrictCallbackSignature());
        assertFalse(props.isAllowLegacyStatusFallback());
        assertTrue(props.isSandboxMode());
        assertTrue(props.hasRequiredCredentials());
    }

    @Test
    void shouldReportMissingCredentialState() {
        AbaPaywayProperties props = new AbaPaywayProperties();
        props.setMode("sandbox");
        props.setMerchantId("");
        props.setPublicKey(null);
        props.setApiUrl("  ");

        assertFalse(props.hasRequiredCredentials());
    }

    @Test
    void shouldNormalizeApiUrlWhenEndpointPathIsProvided() {
        AbaPaywayProperties props = new AbaPaywayProperties();
        props.setApiUrl("https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/check-transaction-2");

        assertEquals("https://checkout-sandbox.payway.com.kh", props.normalizedApiUrl());
    }
}
