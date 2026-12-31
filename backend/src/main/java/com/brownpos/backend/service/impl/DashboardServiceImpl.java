package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.BestSellingProductResponse;
import com.brownpos.backend.dto.DailySalesPointResponse;
import com.brownpos.backend.dto.DashboardAnalyticsResponse;
import com.brownpos.backend.dto.DashboardSummaryResponse;
import com.brownpos.backend.dto.RecentSaleResponse;
import com.brownpos.backend.dto.SalesByPaymentMethodResponse;
import com.brownpos.backend.entity.Sale;
import com.brownpos.backend.repository.CustomerRepository;
import com.brownpos.backend.repository.PaymentTransactionRepository;
import com.brownpos.backend.repository.ProductRepository;
import com.brownpos.backend.repository.RefundRepository;
import com.brownpos.backend.repository.SaleRepository;
import com.brownpos.backend.repository.SaleItemRepository;
import com.brownpos.backend.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class DashboardServiceImpl implements DashboardService {

    private final SaleRepository saleRepository;
    private final ProductRepository productRepository;
    private final CustomerRepository customerRepository;
    private final RefundRepository refundRepository;
    private final SaleItemRepository saleItemRepository;
    private final PaymentTransactionRepository paymentTransactionRepository;

    @Override
    public DashboardSummaryResponse getSummary() {
        LocalDate today = LocalDate.now();
        LocalDateTime startOfDay = today.atStartOfDay();
        LocalDateTime endOfDay = today.atTime(LocalTime.MAX);

        DashboardSummaryResponse response = new DashboardSummaryResponse();
        response.setTotalSalesToday(saleRepository.sumNonVoidedSalesBetween(startOfDay, endOfDay));
        response.setTotalOrdersToday(saleRepository.countNonVoidedSalesBetween(startOfDay, endOfDay));
        response.setTotalProducts(productRepository.count());
        response.setLowStockProducts(productRepository.countLowStockProducts());

        List<RecentSaleResponse> recentSales = saleRepository.findTop10ByOrderBySaleDateDesc()
                .stream()
                .map(this::toRecentSaleResponse)
                .toList();
        response.setRecentSales(recentSales);

        return response;
    }

    @Override
    public DashboardAnalyticsResponse getAnalytics(LocalDateTime from, LocalDateTime to) {
        LocalDate today = LocalDate.now();
        LocalDateTime startOfDay = today.atStartOfDay();
        LocalDateTime endOfDay = today.atTime(LocalTime.MAX);
        LocalDateTime startOfMonth = today.withDayOfMonth(1).atStartOfDay();
        LocalDateTime analyticsFrom = from == null ? startOfMonth : from;
        LocalDateTime analyticsTo = to == null ? LocalDateTime.now() : to;

        BigDecimal todaySalesTotal = safeAmount(saleRepository.sumNonVoidedSalesBetween(startOfDay, endOfDay));
        long todayOrdersCount = saleRepository.countNonVoidedSalesBetween(startOfDay, endOfDay);
        BigDecimal todayRefunds = safeAmount(refundRepository.sumRefundTotalBetween(startOfDay, endOfDay));
        BigDecimal todayCogs = safeAmount(saleItemRepository.sumNetCostBetween(startOfDay, endOfDay));
        BigDecimal todayGrossProfit = todaySalesTotal.subtract(todayRefunds).subtract(todayCogs).setScale(2, RoundingMode.HALF_UP);

        BigDecimal monthlySalesTotal = safeAmount(saleRepository.sumNonVoidedSalesBetween(startOfMonth, LocalDateTime.now()));
        BigDecimal periodSalesTotal = safeAmount(saleRepository.sumNonVoidedSalesBetween(analyticsFrom, analyticsTo));
        long periodOrdersCount = saleRepository.countNonVoidedSalesBetween(analyticsFrom, analyticsTo);
        BigDecimal totalRefundAmount = safeAmount(refundRepository.sumRefundTotalBetween(analyticsFrom, analyticsTo));
        BigDecimal periodCogs = safeAmount(saleItemRepository.sumNetCostBetween(analyticsFrom, analyticsTo));
        BigDecimal periodNetRevenue = periodSalesTotal.subtract(totalRefundAmount).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        BigDecimal periodGrossProfit = periodNetRevenue.subtract(periodCogs).setScale(2, RoundingMode.HALF_UP);
        BigDecimal profitMarginPercent = periodNetRevenue.compareTo(BigDecimal.ZERO) > 0
                ? periodGrossProfit.multiply(BigDecimal.valueOf(100)).divide(periodNetRevenue, 1, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);
        List<DailySalesPointResponse> dailySalesTrend = buildDailySalesTrend(analyticsFrom, analyticsTo);

        List<BestSellingProductResponse> bestSellingProducts = saleItemRepository.findBestSellingProducts(
                        analyticsFrom,
                        analyticsTo,
                        PageRequest.of(0, 5)
                ).stream()
                .map(row -> BestSellingProductResponse.builder()
                        .productId(row.getProductId())
                        .productName(row.getProductName())
                        .quantitySold(row.getQuantitySold() == null ? 0L : row.getQuantitySold())
                        .totalRevenue(row.getTotalRevenue() == null ? BigDecimal.ZERO : row.getTotalRevenue())
                        .build())
                .toList();

        List<SalesByPaymentMethodResponse> salesByPaymentMethod = paymentTransactionRepository
                .sumNetSalesByPaymentMethod(analyticsFrom, analyticsTo)
                .stream()
                .map(row -> SalesByPaymentMethodResponse.builder()
                        .paymentMethod(row.getPaymentMethod().name())
                        .totalAmount(row.getTotalAmount() == null ? BigDecimal.ZERO : row.getTotalAmount())
                        .build())
                .toList();

        List<RecentSaleResponse> recentSales = saleRepository.findTop10ByOrderBySaleDateDesc()
                .stream()
                .map(this::toRecentSaleResponse)
                .toList();

        return DashboardAnalyticsResponse.builder()
                .todaySalesTotal(todaySalesTotal)
                .todayOrdersCount(todayOrdersCount)
                .todayGrossProfit(todayGrossProfit)
                .monthlySalesTotal(monthlySalesTotal)
                .periodSalesTotal(periodSalesTotal)
                .periodOrdersCount(periodOrdersCount)
                .periodCogs(periodCogs)
                .periodGrossProfit(periodGrossProfit)
                .profitMarginPercent(profitMarginPercent)
                .totalProducts(productRepository.count())
                .lowStockProductsCount(productRepository.countLowStockProducts())
                .totalCustomers(customerRepository.count())
                .totalRefundAmount(totalRefundAmount)
                .bestSellingProducts(bestSellingProducts)
                .recentSales(recentSales)
                .salesByPaymentMethod(salesByPaymentMethod)
                .dailySalesTrend(dailySalesTrend)
                .build();
    }

    private List<DailySalesPointResponse> buildDailySalesTrend(LocalDateTime from, LocalDateTime to) {
        LocalDate endDate = to.toLocalDate();
        LocalDate startDate = from.toLocalDate();
        if (startDate.isAfter(endDate)) {
            startDate = endDate;
        }
        // Keep chart legible by capping window to the latest 31 days if a very wide range is queried.
        if (startDate.isBefore(endDate.minusDays(30))) {
            startDate = endDate.minusDays(30);
        }

        Map<LocalDate, BigDecimal> totalsByDate = new LinkedHashMap<>();
        Map<LocalDate, Long> countsByDate = new LinkedHashMap<>();
        for (LocalDate cursor = startDate; !cursor.isAfter(endDate); cursor = cursor.plusDays(1)) {
            totalsByDate.put(cursor, BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
            countsByDate.put(cursor, 0L);
        }

        List<SaleRepository.SaleDateTotalView> rows = saleRepository.findNonVoidedSaleDateTotalsBetween(
                startDate.atStartOfDay(),
                endDate.atTime(LocalTime.MAX)
        );
        if (rows != null) {
            for (SaleRepository.SaleDateTotalView row : rows) {
                if (row == null || row.getSaleDate() == null) {
                    continue;
                }
                LocalDate day = row.getSaleDate().toLocalDate();
                if (!totalsByDate.containsKey(day)) {
                    continue;
                }
                BigDecimal amount = row.getTotal() == null ? BigDecimal.ZERO : row.getTotal();
                totalsByDate.put(day, totalsByDate.get(day).add(amount).setScale(2, RoundingMode.HALF_UP));
                countsByDate.put(day, countsByDate.get(day) + 1L);
            }
        }

        List<DailySalesPointResponse> points = new ArrayList<>();
        for (Map.Entry<LocalDate, BigDecimal> entry : totalsByDate.entrySet()) {
            points.add(DailySalesPointResponse.builder()
                    .date(entry.getKey().toString())
                    .totalSales(entry.getValue())
                    .ordersCount(countsByDate.getOrDefault(entry.getKey(), 0L))
                    .build());
        }
        return points;
    }

    private RecentSaleResponse toRecentSaleResponse(Sale sale) {
        RecentSaleResponse response = new RecentSaleResponse();
        response.setId(sale.getId());
        response.setOrderNumber(sale.getOrderNumber());
        response.setTotal(sale.getTotal());
        response.setPaymentMethod(sale.getPaymentMethod().name());
        response.setStatus(sale.getStatus() != null ? sale.getStatus().name() : "COMPLETED");
        response.setSaleDate(sale.getSaleDate());
        return response;
    }

    private BigDecimal safeAmount(BigDecimal value) {
        return value == null ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP) : value.setScale(2, RoundingMode.HALF_UP);
    }
}
