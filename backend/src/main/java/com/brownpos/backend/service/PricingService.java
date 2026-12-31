package com.brownpos.backend.service;

import com.brownpos.backend.entity.DiscountType;
import com.brownpos.backend.entity.Product;
import com.brownpos.backend.service.model.PricingSummary;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public interface PricingService {
    PricingSummary calculate(Map<Product, Integer> quantities, BigDecimal taxRate, BigDecimal discount);

    PricingSummary calculate(Map<Product, Integer> quantities, BigDecimal taxRate, BigDecimal discount, DiscountType discountType);

    PricingSummary calculateLines(List<PricedLine> lines, BigDecimal taxRate, BigDecimal discount, DiscountType discountType);

    record PricedLine(BigDecimal unitPrice, int quantity) {
    }
}
