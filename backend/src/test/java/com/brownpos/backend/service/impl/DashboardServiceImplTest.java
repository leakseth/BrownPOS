package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.DashboardAnalyticsResponse;
import com.brownpos.backend.entity.PaymentMethod;
import com.brownpos.backend.entity.Product;
import com.brownpos.backend.entity.Sale;
import com.brownpos.backend.repository.CustomerRepository;
import com.brownpos.backend.repository.PaymentTransactionRepository;
import com.brownpos.backend.repository.ProductRepository;
import com.brownpos.backend.repository.RefundRepository;
import com.brownpos.backend.repository.SaleItemRepository;
import com.brownpos.backend.repository.SaleRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DashboardServiceImplTest {

    @Mock
    private SaleRepository saleRepository;

    @Mock
    private ProductRepository productRepository;

    @Mock
    private CustomerRepository customerRepository;

    @Mock
    private RefundRepository refundRepository;

    @Mock
    private SaleItemRepository saleItemRepository;

    @Mock
    private PaymentTransactionRepository paymentTransactionRepository;

    @InjectMocks
    private DashboardServiceImpl dashboardService;

    @Test
    void shouldReturnAnalyticsWithExpectedFields() {
        when(saleRepository.sumNonVoidedSalesBetween(any(), any()))
                .thenReturn(new BigDecimal("150.00"), new BigDecimal("800.00"), new BigDecimal("320.00"));
        when(saleRepository.countNonVoidedSalesBetween(any(), any())).thenReturn(3L, 8L);
        when(saleRepository.findNonVoidedSaleDateTotalsBetween(any(), any()))
                .thenReturn(List.of(saleDateTotalRow(LocalDateTime.now(), new BigDecimal("150.00"))));
        when(productRepository.count()).thenReturn(42L);
        when(productRepository.countLowStockProducts()).thenReturn(2L);
        when(customerRepository.count()).thenReturn(16L);
        when(refundRepository.sumRefundTotalBetween(any(), any()))
                .thenReturn(BigDecimal.ZERO, new BigDecimal("25.00"));
        when(saleItemRepository.sumNetCostBetween(any(), any()))
                .thenReturn(new BigDecimal("50.00"), new BigDecimal("95.00"));

        when(saleItemRepository.findBestSellingProducts(any(), any(), any()))
                .thenReturn(List.of(bestSellingRow(11L, "Coffee", 20L, new BigDecimal("120.00"))));

        when(paymentTransactionRepository.sumNetSalesByPaymentMethod(any(), any()))
                .thenReturn(List.of(paymentMethodRow(PaymentMethod.CASH, new BigDecimal("95.00"))));

        Sale recentSale = Sale.builder()
                .id(100L)
                .orderNumber("SALE-20260527-000100")
                .total(new BigDecimal("12.50"))
                .paymentMethod(PaymentMethod.CASH)
                .saleDate(LocalDateTime.now())
                .build();
        when(saleRepository.findTop10ByOrderBySaleDateDesc()).thenReturn(List.of(recentSale));

        DashboardAnalyticsResponse response = dashboardService.getAnalytics(
                LocalDateTime.now().minusDays(7),
                LocalDateTime.now()
        );

        assertEquals(new BigDecimal("150.00"), response.getTodaySalesTotal());
        assertEquals(3L, response.getTodayOrdersCount());
        assertEquals(new BigDecimal("800.00"), response.getMonthlySalesTotal());
        assertEquals(new BigDecimal("320.00"), response.getPeriodSalesTotal());
        assertEquals(8L, response.getPeriodOrdersCount());
        assertEquals(42L, response.getTotalProducts());
        assertEquals(2L, response.getLowStockProductsCount());
        assertEquals(16L, response.getTotalCustomers());
        assertEquals(new BigDecimal("25.00"), response.getTotalRefundAmount());
        assertEquals(new BigDecimal("100.00"), response.getTodayGrossProfit());
        assertEquals(new BigDecimal("95.00"), response.getPeriodCogs());
        assertEquals(new BigDecimal("200.00"), response.getPeriodGrossProfit());
        assertEquals(new BigDecimal("67.8"), response.getProfitMarginPercent());
        assertFalse(response.getBestSellingProducts().isEmpty());
        assertEquals("Coffee", response.getBestSellingProducts().get(0).getProductName());
        assertFalse(response.getRecentSales().isEmpty());
        assertEquals(100L, response.getRecentSales().get(0).getId());
        assertEquals("SALE-20260527-000100", response.getRecentSales().get(0).getOrderNumber());
        assertFalse(response.getSalesByPaymentMethod().isEmpty());
        assertEquals("CASH", response.getSalesByPaymentMethod().get(0).getPaymentMethod());
        assertFalse(response.getDailySalesTrend().isEmpty());
    }

    private SaleRepository.SaleDateTotalView saleDateTotalRow(LocalDateTime saleDate, BigDecimal total) {
        return new SaleRepository.SaleDateTotalView() {
            @Override
            public LocalDateTime getSaleDate() {
                return saleDate;
            }

            @Override
            public BigDecimal getTotal() {
                return total;
            }
        };
    }

    private SaleItemRepository.BestSellingProductView bestSellingRow(Long productId,
                                                                     String productName,
                                                                     Long quantitySold,
                                                                     BigDecimal totalRevenue) {
        return new SaleItemRepository.BestSellingProductView() {
            @Override
            public Long getProductId() {
                return productId;
            }

            @Override
            public String getProductName() {
                return productName;
            }

            @Override
            public Long getQuantitySold() {
                return quantitySold;
            }

            @Override
            public BigDecimal getTotalRevenue() {
                return totalRevenue;
            }
        };
    }

    private PaymentTransactionRepository.PaymentMethodTotalView paymentMethodRow(PaymentMethod method,
                                                                                 BigDecimal totalAmount) {
        return new PaymentTransactionRepository.PaymentMethodTotalView() {
            @Override
            public PaymentMethod getPaymentMethod() {
                return method;
            }

            @Override
            public BigDecimal getTotalAmount() {
                return totalAmount;
            }
        };
    }
}
