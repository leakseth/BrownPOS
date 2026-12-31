package com.brownpos.backend.service.impl;

import com.brownpos.backend.entity.DiscountType;
import com.brownpos.backend.entity.Product;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.service.PricingService;
import com.brownpos.backend.service.model.PricingSummary;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;

@Service
public class PricingServiceImpl implements PricingService {

    @Override
    public PricingSummary calculate(Map<Product, Integer> quantities, BigDecimal taxRate, BigDecimal discount) {
        return calculate(quantities, taxRate, discount, DiscountType.FIXED);
    }

    @Override
    public PricingSummary calculate(Map<Product, Integer> quantities, BigDecimal taxRate, BigDecimal discount, DiscountType discountType) {
        List<PricedLine> lines = quantities.entrySet().stream()
                .map(entry -> new PricedLine(entry.getKey().getPrice(), entry.getValue()))
                .toList();
        return calculateLines(lines, taxRate, discount, discountType);
    }

    @Override
    public PricingSummary calculateLines(List<PricedLine> lines, BigDecimal taxRate, BigDecimal discount, DiscountType discountType) {
        BigDecimal subtotal = BigDecimal.ZERO;
        for (PricedLine line : lines) {
            BigDecimal lineAmount = line.unitPrice().multiply(BigDecimal.valueOf(line.quantity()));
            subtotal = subtotal.add(lineAmount);
        }
        subtotal = subtotal.setScale(2, RoundingMode.HALF_UP);

        BigDecimal safeTaxRate = taxRate == null ? BigDecimal.ZERO : taxRate;
        BigDecimal safeDiscountInput = discount == null ? BigDecimal.ZERO : discount;
        if (safeTaxRate.compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("Tax rate cannot be negative.");
        }
        if (safeDiscountInput.compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("Discount cannot be negative.");
        }

        DiscountType effectiveType = discountType == null ? DiscountType.FIXED : discountType;
        BigDecimal safeDiscount;
        if (effectiveType == DiscountType.PERCENT) {
            if (safeDiscountInput.compareTo(BigDecimal.valueOf(100)) > 0) {
                throw new BadRequestException("Percentage discount cannot exceed 100%.");
            }
            safeDiscount = subtotal
                    .multiply(safeDiscountInput)
                    .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        } else {
            safeDiscount = safeDiscountInput.setScale(2, RoundingMode.HALF_UP);
        }

        BigDecimal tax = subtotal
                .multiply(safeTaxRate)
                .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);

        BigDecimal totalBeforeDiscount = subtotal.add(tax);
        if (safeDiscount.compareTo(totalBeforeDiscount) > 0) {
            throw new BadRequestException("Discount cannot be greater than subtotal + tax.");
        }

        BigDecimal total = totalBeforeDiscount.subtract(safeDiscount).setScale(2, RoundingMode.HALF_UP);

        return PricingSummary.builder()
                .subtotal(subtotal)
                .tax(tax)
                .discount(safeDiscount)
                .total(total)
                .build();
    }
}
