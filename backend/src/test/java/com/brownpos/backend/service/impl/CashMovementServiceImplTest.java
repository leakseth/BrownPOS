package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.CashMovementRequest;
import com.brownpos.backend.dto.CashMovementResponse;
import com.brownpos.backend.entity.CashMovement;
import com.brownpos.backend.entity.CashMovementType;
import com.brownpos.backend.entity.CashSession;
import com.brownpos.backend.entity.CashSessionStatus;
import com.brownpos.backend.entity.Role;
import com.brownpos.backend.entity.RoleName;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.ForbiddenException;
import com.brownpos.backend.repository.CashMovementRepository;
import com.brownpos.backend.repository.CashSessionRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.AuditLogService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CashMovementServiceImplTest {

    @Mock
    private CashMovementRepository cashMovementRepository;

    @Mock
    private CashSessionRepository cashSessionRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private AuditLogService auditLogService;

    @InjectMocks
    private CashMovementServiceImpl cashMovementService;

    private User cashier;
    private CashSession openSession;

    @BeforeEach
    void setUp() {
        cashier = User.builder()
                .id(7L)
                .name("Cashier")
                .email("cashier@brownpos.com")
                .role(Role.builder().id(2L).name(RoleName.CASHIER).build())
                .build();

        openSession = CashSession.builder()
                .id(12L)
                .sessionNumber("CS-20260527-0001")
                .cashier(cashier)
                .status(CashSessionStatus.OPEN)
                .openingAmount(new BigDecimal("100.00"))
                .build();

        when(userRepository.findByEmailIgnoreCase("cashier@brownpos.com"))
                .thenReturn(Optional.of(cashier));

        lenient().when(cashSessionRepository.findByCashierIdAndStatus(cashier.getId(), CashSessionStatus.OPEN))
                .thenReturn(Optional.of(openSession));

        lenient().when(cashMovementRepository.save(any(CashMovement.class)))
                .thenAnswer(invocation -> {
                    CashMovement movement = invocation.getArgument(0);
                    movement.setId(100L);
                    if (movement.getCreatedAt() == null) {
                        movement.setCreatedAt(LocalDateTime.now());
                    }
                    return movement;
                });
    }

    @ParameterizedTest
    @ValueSource(strings = {"CASH_IN", "CASH_OUT", "REFUND", "ADJUSTMENT"})
    void shouldAllowManualCashMovementForPublicTypes(String movementType) {
        CashMovementRequest request = CashMovementRequest.builder()
                .movementType(movementType)
                .amount(new BigDecimal("10.00"))
                .description("Manual drawer operation")
                .build();

        CashMovementResponse response = cashMovementService.createCashMovement(request, "cashier@brownpos.com");

        assertEquals(100L, response.getId());
        assertEquals(openSession.getId(), response.getCashSessionId());
        assertEquals(movementType, response.getMovementType());
        assertEquals(new BigDecimal("10.00"), response.getAmount());
        verify(auditLogService).log(any(User.class), anyString(), anyString(), anyString(), anyString(), any(), any());
    }

    @Test
    void shouldRejectInternalCashMovementTypeFromPublicEndpoint() {
        CashMovementRequest request = CashMovementRequest.builder()
                .movementType("OPENING_FLOAT")
                .amount(new BigDecimal("10.00"))
                .build();

        assertThrows(BadRequestException.class,
                () -> cashMovementService.createCashMovement(request, "cashier@brownpos.com"));
    }

    @Test
    void shouldForbidCashierFromAddingMovementToAnotherCashiersSession() {
        User otherCashier = User.builder().id(99L).name("Other").email("other@brownpos.com").build();
        CashSession otherSession = CashSession.builder()
                .id(55L)
                .cashier(otherCashier)
                .status(CashSessionStatus.OPEN)
                .openingAmount(new BigDecimal("50.00"))
                .build();
        when(cashSessionRepository.findById(55L)).thenReturn(Optional.of(otherSession));

        CashMovementRequest request = CashMovementRequest.builder()
                .cashSessionId(55L)
                .movementType("CASH_IN")
                .amount(new BigDecimal("10.00"))
                .build();

        assertThrows(ForbiddenException.class,
                () -> cashMovementService.createCashMovement(request, "cashier@brownpos.com"));
    }
}
