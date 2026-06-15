package com.brownpos.backend.service;

import com.brownpos.backend.entity.PaymentStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.util.Locale;

@Component
public class AbaPaymentStatusMapper {

    private static final Logger log = LoggerFactory.getLogger(AbaPaymentStatusMapper.class);

    public PaymentStatus mapToPaymentStatus(String rawStatus, Object rawStatusCode, String sourceContext) {
        String normalizedStatus = normalize(rawStatus);
        String normalizedCode = normalize(rawStatusCode);

        if (isPaidStatus(normalizedStatus, normalizedCode)) {
            return PaymentStatus.PAID;
        }
        if (isPendingStatus(normalizedStatus, normalizedCode)) {
            return PaymentStatus.PENDING;
        }
        if (isExpiredStatus(normalizedStatus, normalizedCode)) {
            return PaymentStatus.EXPIRED;
        }
        if (isCancelledStatus(normalizedStatus, normalizedCode)) {
            return PaymentStatus.CANCELLED;
        }
        if (isFailedStatus(normalizedStatus, normalizedCode)) {
            return PaymentStatus.FAILED;
        }

        log.warn("Unknown ABA status received in context [{}]. status={}, code={}", safe(sourceContext), safe(normalizedStatus), safe(normalizedCode));
        return PaymentStatus.PENDING;
    }

    private boolean isPaidStatus(String normalizedStatus, String normalizedCode) {
        return "00".equals(normalizedCode)
                || "0".equals(normalizedCode)
                || equalsAny(normalizedStatus, "PAID", "SUCCESS", "APPROVED", "COMPLETED");
    }

    private boolean isPendingStatus(String normalizedStatus, String normalizedCode) {
        return "2".equals(normalizedCode)
                || "02".equals(normalizedCode)
                || equalsAny(normalizedStatus, "PENDING", "PROCESSING", "INITIATED");
    }

    private boolean isFailedStatus(String normalizedStatus, String normalizedCode) {
        return "1".equals(normalizedCode)
                || "01".equals(normalizedCode)
                || equalsAny(normalizedStatus, "FAILED", "DECLINED", "REFUSED", "ERROR");
    }

    private boolean isExpiredStatus(String normalizedStatus, String normalizedCode) {
        return "03".equals(normalizedCode) || equalsAny(normalizedStatus, "EXPIRED");
    }

    private boolean isCancelledStatus(String normalizedStatus, String normalizedCode) {
        return "04".equals(normalizedCode) || equalsAny(normalizedStatus, "CANCELLED", "CANCELED");
    }

    private boolean equalsAny(String value, String... candidates) {
        for (String candidate : candidates) {
            if (candidate.equals(value)) {
                return true;
            }
        }
        return false;
    }

    private String normalize(Object value) {
        if (value == null) {
            return "";
        }
        String text = String.valueOf(value).trim();
        if (!StringUtils.hasText(text)) {
            return "";
        }
        return text.toUpperCase(Locale.ROOT);
    }

    private String safe(String value) {
        return StringUtils.hasText(value) ? value : "(empty)";
    }
}
