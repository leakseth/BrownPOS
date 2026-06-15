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
public class DashboardSummaryResponse {

    private BigDecimal totalSalesToday;
    private long totalOrdersToday;
    private long totalProducts;
    private long lowStockProducts;
    private List<RecentSaleResponse> recentSales;
}
