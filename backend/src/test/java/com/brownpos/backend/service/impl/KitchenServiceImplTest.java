package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.SaleResponse;
import com.brownpos.backend.entity.FulfillmentStatus;
import com.brownpos.backend.entity.PaymentMethod;
import com.brownpos.backend.entity.Sale;
import com.brownpos.backend.entity.SaleStatus;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.mapper.SaleMapper;
import com.brownpos.backend.repository.SaleRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.AuditLogService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class KitchenServiceImplTest {

    @Mock
    private SaleRepository saleRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private AuditLogService auditLogService;

    private KitchenServiceImpl kitchenService;
    private User barista;

    @BeforeEach
    void setUp() {
        kitchenService = new KitchenServiceImpl(saleRepository, userRepository, new SaleMapper(), auditLogService);
        barista = User.builder().id(3L).name("Barista").email("cashier@brownpos.com").build();
    }

    @Test
    void shouldAdvanceOrderToCompletedAndSetFulfilledAt() {
        Sale sale = Sale.builder()
                .id(40L)
                .orderNumber("SALE-20261231-000040")
                .soldBy(barista)
                .subtotal(new BigDecimal("3.50"))
                .tax(BigDecimal.ZERO)
                .discount(BigDecimal.ZERO)
                .total(new BigDecimal("3.50"))
                .status(SaleStatus.COMPLETED)
                .paymentMethod(PaymentMethod.CASH)
                .fulfillmentStatus(FulfillmentStatus.READY)
                .saleDate(LocalDateTime.now())
                .build();

        when(userRepository.findByEmailIgnoreCase("cashier@brownpos.com")).thenReturn(Optional.of(barista));
        when(saleRepository.findById(40L)).thenReturn(Optional.of(sale));
        when(saleRepository.save(any(Sale.class))).thenAnswer(inv -> inv.getArgument(0));

        SaleResponse updated = kitchenService.updateFulfillmentStatus(40L, "COMPLETED", "cashier@brownpos.com");

        assertEquals("COMPLETED", updated.getFulfillmentStatus());
        assertNotNull(updated.getFulfilledAt());
        verify(auditLogService).log(eq(barista), eq("KITCHEN_STATUS_UPDATE"), eq("SALE"), eq("40"), any(), any(), any());
    }

    @Test
    void shouldRejectUpdatingVoidedSaleKitchenStatus() {
        Sale voidedSale = Sale.builder()
                .id(41L)
                .orderNumber("SALE-20261231-000041")
                .soldBy(barista)
                .status(SaleStatus.VOIDED)
                .paymentMethod(PaymentMethod.CASH)
                .build();

        when(userRepository.findByEmailIgnoreCase("cashier@brownpos.com")).thenReturn(Optional.of(barista));
        when(saleRepository.findById(41L)).thenReturn(Optional.of(voidedSale));

        assertThrows(
                BadRequestException.class,
                () -> kitchenService.updateFulfillmentStatus(41L, "PREPARING", "cashier@brownpos.com")
        );
    }
}
