package com.brownpos.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DashboardAnalyticsResponse {

    private BigDecimal todaySalesTotal;
    private long todayOrdersCount;
    private BigDecimal todayGrossProfit;
    private BigDecimal monthlySalesTotal;
    private BigDecimal periodSalesTotal;
    private long periodOrdersCount;
    private BigDecimal periodCogs;
    private BigDecimal periodGrossProfit;
    private BigDecimal profitMarginPercent;
    private long totalProducts;
    private long lowStockProductsCount;
    private long totalCustomers;
    private BigDecimal totalRefundAmount;
    private List<BestSellingProductResponse> bestSellingProducts;
    private List<RecentSaleResponse> recentSales;
    private List<SalesByPaymentMethodResponse> salesByPaymentMethod;
    private List<DailySalesPointResponse> dailySalesTrend;
}
