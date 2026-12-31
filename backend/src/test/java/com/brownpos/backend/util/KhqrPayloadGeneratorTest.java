package com.brownpos.backend.util;

import com.brownpos.backend.exception.BadRequestException;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class KhqrPayloadGeneratorTest {

    @Test
    void crc16CcittFalseMatchesStandardVector() {
        assertEquals("29B1", KhqrPayloadGenerator.computeCrc16CcittFalse("123456789"));
    }

    @Test
    void buildsValidDynamicIndividualKhqrForUsdWithMandatoryTag99() {
        String qr = KhqrPayloadGenerator.buildFromBakongAccountId(
                "brownpos@abaa",
                "BrownPOS Cafe",
                "Phnom Penh",
                new BigDecimal("3.50"),
                "USD",
                "BPOS-001"
        );

        assertTrue(qr.startsWith("000201010212"));
        assertTrue(qr.contains("29170013brownpos@abaa"));
        assertTrue(qr.contains("5303840"));
        assertTrue(qr.contains("54043.50"));
        assertTrue(qr.contains("5802KH"));
        assertTrue(qr.contains("5913BrownPOS Cafe"));
        assertTrue(qr.contains("6010Phnom Penh"));
        assertTrue(qr.contains("62120108BPOS-001"));

        Map<String, String> tags = KhqrPayloadGenerator.parseTopLevelTlv(qr);
        assertNotNull(tags.get("99"), "Dynamic KHQR must include mandatory Tag 99 timestamp");
        Map<String, String> tag99 = KhqrPayloadGenerator.parseTopLevelTlv(tags.get("99"));
        assertEquals(13, tag99.get("00").length());
        assertEquals(13, tag99.get("01").length());
        assertTrue(Long.parseLong(tag99.get("01")) > Long.parseLong(tag99.get("00")));

        String withoutCrc = qr.substring(0, qr.length() - 4);
        String actualCrc = qr.substring(qr.length() - 4);
        assertEquals(KhqrPayloadGenerator.computeCrc16CcittFalse(withoutCrc), actualCrc);
    }

    @Test
    void buildsValidDynamicIndividualKhqrForKhrWithIntegerAmount() {
        String qr = KhqrPayloadGenerator.buildFromBakongAccountId(
                "shop_kh@aclb",
                "BrownPOS",
                "Siem Reap",
                new BigDecimal("14350.40"),
                "KHR",
                null
        );

        assertTrue(qr.contains("5303116"));
        assertTrue(qr.contains("540514350"));
        assertFalse(qr.contains("14350.40"));
        String withoutCrc = qr.substring(0, qr.length() - 4);
        assertEquals(KhqrPayloadGenerator.computeCrc16CcittFalse(withoutCrc), qr.substring(qr.length() - 4));
    }

    @Test
    void preservesNativeKhrCurrencyAndStripsTag39WhenConvertingUsdOrderToKhrStaticQr() {
        String staticBody = "00020101021129270011myshop@abaa010800123456391400042CCY0102KH5204599953031165802KH5913BrownPOS Cafe6010Phnom Penh6304";
        String staticQr = staticBody + KhqrPayloadGenerator.computeCrc16CcittFalse(staticBody);

        KhqrPayloadGenerator.GeneratedKhqr result = KhqrPayloadGenerator.buildFromStaticPayloadWithDetails(
                staticQr,
                new BigDecimal("3.50"),
                "USD",
                new BigDecimal("4100"),
                "ORD-99"
        );

        assertEquals("KHR", result.currency());
        assertEquals(new BigDecimal("14350"), result.amount());

        Map<String, String> tags = KhqrPayloadGenerator.parseTopLevelTlv(result.qrText());
        assertEquals("12", tags.get("01"));
        assertEquals("0011myshop@abaa010800123456", tags.get("29"));
        assertNull(tags.get("39"), "Tag 39 static 2CCY must be removed in dynamic mode");
        assertEquals("116", tags.get("53"), "Native KHR account currency (116) must be preserved");
        assertEquals("14350", tags.get("54"));
        assertNotNull(tags.get("99"));

        String withoutCrc = result.qrText().substring(0, result.qrText().length() - 4);
        assertEquals(KhqrPayloadGenerator.computeCrc16CcittFalse(withoutCrc), result.qrText().substring(result.qrText().length() - 4));
    }

    @Test
    void rejectsMalformedAccountIdAndStaticPayload() {
        assertThrows(BadRequestException.class, () -> KhqrPayloadGenerator.validateBakongAccountId("not-an-account-id"));
        assertThrows(BadRequestException.class, () -> KhqrPayloadGenerator.validateStaticPayload("hello-world"));
        assertThrows(BadRequestException.class, () -> KhqrPayloadGenerator.validateStaticPayload("000201520459996304ABCD"));
    }
}
