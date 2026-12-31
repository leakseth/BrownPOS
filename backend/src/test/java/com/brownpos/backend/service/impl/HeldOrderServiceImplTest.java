package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.HeldOrderItemDto;
import com.brownpos.backend.dto.HeldOrderRequest;
import com.brownpos.backend.dto.HeldOrderResponse;
import com.brownpos.backend.entity.DiscountType;
import com.brownpos.backend.entity.HeldOrder;
import com.brownpos.backend.entity.OrderType;
import com.brownpos.backend.entity.Product;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.repository.CustomerRepository;
import com.brownpos.backend.repository.HeldOrderRepository;
import com.brownpos.backend.repository.ModifierOptionRepository;
import com.brownpos.backend.repository.ProductRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.AuditLogService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class HeldOrderServiceImplTest {

    @Mock
    private HeldOrderRepository heldOrderRepository;
    @Mock
    private ProductRepository productRepository;
    @Mock
    private CustomerRepository customerRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private ModifierOptionRepository modifierOptionRepository;
    @Mock
    private AuditLogService auditLogService;

    private HeldOrderServiceImpl heldOrderService;

    @BeforeEach
    void setUp() {
        heldOrderService = new HeldOrderServiceImpl(
                heldOrderRepository,
                productRepository,
                customerRepository,
                userRepository,
                new PricingServiceImpl(),
                new ModifierPricingResolver(modifierOptionRepository),
                auditLogService,
                new ObjectMapper()
        );
    }

    @Test
    void shouldCreateHeldOrderWithTableLabelAndPercentDiscount() {
        User cashier = User.builder().id(2L).name("Main Cashier").email("cashier@brownpos.com").build();
        Product coffee = Product.builder().id(10L).name("Iced Latte").sku("COF-002").price(new BigDecimal("3.50")).build();

        when(userRepository.findByEmailIgnoreCase("cashier@brownpos.com")).thenReturn(Optional.of(cashier));
        when(productRepository.findById(10L)).thenReturn(Optional.of(coffee));
        when(heldOrderRepository.save(any(HeldOrder.class))).thenAnswer(inv -> {
            HeldOrder entity = inv.getArgument(0);
            entity.setId(77L);
            return entity;
        });

        HeldOrderRequest request = HeldOrderRequest.builder()
                .orderType("DINE_IN")
                .tableNumber("A4")
                .discountType("PERCENT")
                .discountValue(new BigDecimal("10"))
                .taxRate(BigDecimal.ZERO)
                .items(List.of(
                        HeldOrderItemDto.builder()
                                .productId(10L)
                                .quantity(2)
                                .itemNote("Less sweet, less ice")
                                .build()
                ))
                .build();

        HeldOrderResponse response = heldOrderService.createHeldOrder(request, "cashier@brownpos.com");

        assertEquals(77L, response.getId());
        assertEquals("Table A4", response.getLabel());
        assertEquals(OrderType.DINE_IN.name(), response.getOrderType());
        assertEquals(DiscountType.PERCENT.name(), response.getDiscountType());
        assertEquals(2, response.getTotalItems());
        assertEquals(new BigDecimal("6.30"), response.getEstimatedTotal());
        assertEquals(1, response.getItems().size());
        assertEquals("Less sweet, less ice", response.getItems().get(0).getItemNote());
        verify(auditLogService).log(any(), any(), any(), any(), any(), any(), any());
    }
}
