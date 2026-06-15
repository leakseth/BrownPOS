package com.brownpos.backend.service.impl;

import com.brownpos.backend.entity.Product;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.service.PricingService;
import com.brownpos.backend.service.model.PricingSummary;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Map;

@Service
public class PricingServiceImpl implements PricingService {

    @Override
    public PricingSummary calculate(Map<Product, Integer> quantities, BigDecimal taxRate, BigDecimal discount) {
        BigDecimal subtotal = BigDecimal.ZERO;
        for (Map.Entry<Product, Integer> entry : quantities.entrySet()) {
            BigDecimal line = entry.getKey().getPrice().multiply(BigDecimal.valueOf(entry.getValue()));
            subtotal = subtotal.add(line);
        }

        BigDecimal safeTaxRate = taxRate == null ? BigDecimal.ZERO : taxRate;
        BigDecimal safeDiscount = discount == null ? BigDecimal.ZERO : discount;

        BigDecimal tax = subtotal
                .multiply(safeTaxRate)
                .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);

        BigDecimal totalBeforeDiscount = subtotal.add(tax);
        if (safeDiscount.compareTo(totalBeforeDiscount) > 0) {
            throw new BadRequestException("Discount cannot be greater than subtotal + tax.");
        }

        BigDecimal total = totalBeforeDiscount.subtract(safeDiscount).setScale(2, RoundingMode.HALF_UP);

        return PricingSummary.builder()
                .subtotal(subtotal.setScale(2, RoundingMode.HALF_UP))
                .tax(tax)
                .discount(safeDiscount.setScale(2, RoundingMode.HALF_UP))
                .total(total)
                .build();
    }
}
