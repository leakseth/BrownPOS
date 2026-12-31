package com.brownpos.backend.service.impl;

import com.brownpos.backend.entity.CashSession;
import com.brownpos.backend.entity.CashSessionStatus;
import com.brownpos.backend.entity.PaymentMethod;
import com.brownpos.backend.entity.PaymentTransaction;
import com.brownpos.backend.entity.Role;
import com.brownpos.backend.entity.RoleName;
import com.brownpos.backend.entity.Sale;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.ForbiddenException;
import com.brownpos.backend.repository.CashMovementRepository;
import com.brownpos.backend.repository.CashSessionRepository;
import com.brownpos.backend.repository.CustomerRepository;
import com.brownpos.backend.repository.HeldOrderRepository;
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
import com.brownpos.backend.service.StoreSettingService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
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
    private HeldOrderRepository heldOrderRepository;
    @Mock
    private ModifierPricingResolver modifierPricingResolver;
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
    @Mock
    private StoreSettingService storeSettingService;
    @Mock
    private PasswordEncoder passwordEncoder;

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

    @Test
    void shouldProRateDiscountAndTaxOnPartialAndFullRefunds() {
        Sale discountedSale = Sale.builder()
                .id(60L)
                .subtotal(new BigDecimal("20.00"))
                .tax(new BigDecimal("2.00"))
                .discount(new BigDecimal("4.00"))
                .total(new BigDecimal("18.00"))
                .refundedTotal(BigDecimal.ZERO)
                .build();

        BigDecimal partialRefund = ReflectionTestUtils.invokeMethod(
                saleService,
                "calculateEffectiveRefundTotal",
                discountedSale,
                new BigDecimal("10.00"),
                false
        );
        assertEquals(new BigDecimal("9.00"), partialRefund);

        discountedSale.setRefundedTotal(partialRefund);
        BigDecimal finalRefund = ReflectionTestUtils.invokeMethod(
                saleService,
                "calculateEffectiveRefundTotal",
                discountedSale,
                new BigDecimal("10.00"),
                true
        );
        assertEquals(new BigDecimal("9.00"), finalRefund);
    }

    @Test
    void shouldRejectCashierCheckingOutWithAnotherCashiersCashSession() {
        User cashierA = User.builder()
                .id(10L)
                .role(Role.builder().name(RoleName.CASHIER).build())
                .build();
        User cashierB = User.builder()
                .id(20L)
                .role(Role.builder().name(RoleName.CASHIER).build())
                .build();
        CashSession otherSession = CashSession.builder()
                .id(99L)
                .cashier(cashierB)
                .status(CashSessionStatus.OPEN)
                .build();

        when(cashSessionRepository.findById(99L)).thenReturn(Optional.of(otherSession));

        assertThrows(
                ForbiddenException.class,
                () -> ReflectionTestUtils.invokeMethod(saleService, "resolveCashSession", 99L, cashierA)
        );
    }

    @Test
    void shouldRequireAndValidateManagerPinForCashierWhenEnabled() {
        User cashier = User.builder()
                .id(10L)
                .name("Cashier")
                .role(Role.builder().name(RoleName.CASHIER).build())
                .build();
        User manager = User.builder()
                .id(1L)
                .name("Store Admin")
                .role(Role.builder().name(RoleName.ADMIN).build())
                .pinHash("$2a$encodedPin")
                .build();

        when(storeSettingService.isManagerPinRequired()).thenReturn(true);
        when(userRepository.findByRoleNameAndActiveTrueAndPinHashIsNotNull(RoleName.ADMIN))
                .thenReturn(List.of(manager));
        when(passwordEncoder.matches("1234", "$2a$encodedPin")).thenReturn(true);
        when(passwordEncoder.matches("9999", "$2a$encodedPin")).thenReturn(false);

        assertThrows(
                ForbiddenException.class,
                () -> ReflectionTestUtils.invokeMethod(saleService, "verifyManagerPinIfRequired", cashier, "")
        );
        assertThrows(
                ForbiddenException.class,
                () -> ReflectionTestUtils.invokeMethod(saleService, "verifyManagerPinIfRequired", cashier, "9999")
        );

        User approver = ReflectionTestUtils.invokeMethod(saleService, "verifyManagerPinIfRequired", cashier, "1234");
        assertEquals(manager.getId(), approver.getId());
    }
}
