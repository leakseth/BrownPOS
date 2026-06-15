package com.brownpos.backend.service.impl;

import com.brownpos.backend.entity.PaymentMethod;
import com.brownpos.backend.entity.PaymentTransaction;
import com.brownpos.backend.entity.Sale;
import com.brownpos.backend.repository.CashMovementRepository;
import com.brownpos.backend.repository.CashSessionRepository;
import com.brownpos.backend.repository.CustomerRepository;
import com.brownpos.backend.repository.RefundRepository;
import com.brownpos.backend.repository.SaleRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.mapper.SaleMapper;
import com.brownpos.backend.service.AuditLogService;
import com.brownpos.backend.service.CashSessionService;
import com.brownpos.backend.service.InventoryMovementService;
import com.brownpos.backend.service.OrderNumberService;
import com.brownpos.backend.service.PaymentService;
import com.brownpos.backend.service.PricingService;
import com.brownpos.backend.service.StockService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SaleServiceImplRefundAllocationTest {

    @Mock
    private SaleRepository saleRepository;
    @Mock
    private CustomerRepository customerRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private RefundRepository refundRepository;
    @Mock
    private CashSessionRepository cashSessionRepository;
    @Mock
    private CashMovementRepository cashMovementRepository;
    @Mock
    private SaleMapper saleMapper;
    @Mock
    private StockService stockService;
    @Mock
    private PricingService pricingService;
    @Mock
    private PaymentService paymentService;
    @Mock
    private InventoryMovementService inventoryMovementService;
    @Mock
    private OrderNumberService orderNumberService;
    @Mock
    private AuditLogService auditLogService;
    @Mock
    private CashSessionService cashSessionService;

    @InjectMocks
    private SaleServiceImpl saleService;

    @Test
    void shouldCapCashRefundToOriginalCashCollectedForMixedPaymentSale() {
        Sale mixedPaymentSale = Sale.builder()
                .id(55L)
                .paymentTransactions(List.of(
                        PaymentTransaction.builder()
                                .paymentMethod(PaymentMethod.CASH)
                                .amount(new BigDecimal("5.00"))
                                .changeAmount(BigDecimal.ZERO)
                                .build(),
                        PaymentTransaction.builder()
                                .paymentMethod(PaymentMethod.ABA_QR)
                                .amount(new BigDecimal("15.00"))
                                .changeAmount(BigDecimal.ZERO)
                                .build()
                ))
                .build();

        when(cashMovementRepository.sumByReferenceAndTypes(
                eq("SALE"),
                eq(55L),
                any()
        )).thenReturn(BigDecimal.ZERO);

        BigDecimal cashRefund = ReflectionTestUtils.invokeMethod(
                saleService,
                "calculateCashRefundAmount",
                mixedPaymentSale,
                new BigDecimal("20.00")
        );

        assertEquals(new BigDecimal("5.00"), cashRefund);
    }
}
