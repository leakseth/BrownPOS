package com.brownpos.backend.service.impl;

import com.brownpos.backend.entity.DiscountType;
import com.brownpos.backend.entity.Product;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.service.model.PricingSummary;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class PricingServiceImplTest {

    private final PricingServiceImpl pricingService = new PricingServiceImpl();

    @Test
    void shouldCalculatePercentageDiscountAccurately() {
        Product latte = Product.builder().id(1L).name("Iced Latte").price(new BigDecimal("4.00")).build();
        PricingSummary summary = pricingService.calculate(
                Map.of(latte, 2),
                new BigDecimal("10.00"),
                new BigDecimal("15.00"),
                DiscountType.PERCENT
        );

        assertEquals(new BigDecimal("8.00"), summary.getSubtotal());
        assertEquals(new BigDecimal("0.80"), summary.getTax());
        assertEquals(new BigDecimal("1.20"), summary.getDiscount());
        assertEquals(new BigDecimal("7.60"), summary.getTotal());
    }

    @Test
    void shouldRejectPercentageDiscountAbove100() {
        Product latte = Product.builder().id(1L).name("Iced Latte").price(new BigDecimal("4.00")).build();
        assertThrows(
                BadRequestException.class,
                () -> pricingService.calculate(Map.of(latte, 1), BigDecimal.ZERO, new BigDecimal("120"), DiscountType.PERCENT)
        );
    }

    @Test
    void shouldRejectNegativeTaxOrDiscount() {
        Product latte = Product.builder().id(1L).name("Iced Latte").price(new BigDecimal("4.00")).build();
        assertThrows(
                BadRequestException.class,
                () -> pricingService.calculate(Map.of(latte, 1), new BigDecimal("-5"), BigDecimal.ZERO, DiscountType.FIXED)
        );
        assertThrows(
                BadRequestException.class,
                () -> pricingService.calculate(Map.of(latte, 1), BigDecimal.ZERO, new BigDecimal("-1"), DiscountType.FIXED)
        );
    }
}
