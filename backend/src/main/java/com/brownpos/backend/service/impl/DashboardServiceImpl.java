package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.BestSellingProductResponse;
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
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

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
        LocalDateTime endOfDay = today.atTime(23, 59, 59);

        DashboardSummaryResponse response = new DashboardSummaryResponse();
        response.setTotalSalesToday(saleRepository.sumTotalSalesBetween(startOfDay, endOfDay));
        response.setTotalOrdersToday(saleRepository.countBySaleDateBetween(startOfDay, endOfDay));
        response.setTotalProducts(productRepository.count());
        response.setLowStockProducts(productRepository.findByStockQuantityLessThanEqual(5).size());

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
        LocalDateTime endOfDay = today.atTime(23, 59, 59);
        LocalDateTime startOfMonth = today.withDayOfMonth(1).atStartOfDay();
        LocalDateTime analyticsFrom = from == null ? startOfMonth : from;
        LocalDateTime analyticsTo = to == null ? LocalDateTime.now() : to;

        BigDecimal todaySalesTotal = saleRepository.sumNonVoidedSalesBetween(startOfDay, endOfDay);
        long todayOrdersCount = saleRepository.countNonVoidedSalesBetween(startOfDay, endOfDay);
        BigDecimal monthlySalesTotal = saleRepository.sumNonVoidedSalesBetween(startOfMonth, LocalDateTime.now());
        BigDecimal totalRefundAmount = refundRepository.sumRefundTotalBetween(analyticsFrom, analyticsTo);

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
                .monthlySalesTotal(monthlySalesTotal)
                .totalProducts(productRepository.count())
                .lowStockProductsCount(productRepository.findByStockQuantityLessThanEqual(5).size())
                .totalCustomers(customerRepository.count())
                .totalRefundAmount(totalRefundAmount)
                .bestSellingProducts(bestSellingProducts)
                .recentSales(recentSales)
                .salesByPaymentMethod(salesByPaymentMethod)
                .build();
    }

    private RecentSaleResponse toRecentSaleResponse(Sale sale) {
        RecentSaleResponse response = new RecentSaleResponse();
        response.setOrderNumber(sale.getOrderNumber());
        response.setTotal(sale.getTotal());
        response.setPaymentMethod(sale.getPaymentMethod().name());
        response.setSaleDate(sale.getSaleDate());
        return response;
    }
}
