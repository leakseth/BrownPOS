package com.brownpos.backend.service;

import com.brownpos.backend.entity.Product;
import com.brownpos.backend.service.model.PricingSummary;

import java.math.BigDecimal;
import java.util.Map;

public interface PricingService {
    PricingSummary calculate(Map<Product, Integer> quantities, BigDecimal taxRate, BigDecimal discount);
}
