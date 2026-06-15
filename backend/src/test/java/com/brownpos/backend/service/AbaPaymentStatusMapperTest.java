package com.brownpos.backend.service;

import com.brownpos.backend.entity.PaymentStatus;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

class AbaPaymentStatusMapperTest {

    private final AbaPaymentStatusMapper mapper = new AbaPaymentStatusMapper();

    @Test
    void shouldMapCode00ToPaid() {
        assertEquals(PaymentStatus.PAID, mapper.mapToPaymentStatus("", "00", "test"));
    }

    @Test
    void unknownStatusMustNotMapToPaid() {
        PaymentStatus mapped = mapper.mapToPaymentStatus("FUTURE_STATUS", "99", "test");
        assertNotEquals(PaymentStatus.PAID, mapped);
    }
}
