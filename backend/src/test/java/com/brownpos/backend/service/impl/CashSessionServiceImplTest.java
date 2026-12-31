package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.CashSessionResponse;
import com.brownpos.backend.entity.CashMovement;
import com.brownpos.backend.entity.CashMovementType;
import com.brownpos.backend.entity.CashSession;
import com.brownpos.backend.entity.CashSessionStatus;
import com.brownpos.backend.entity.Role;
import com.brownpos.backend.entity.RoleName;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.repository.CashMovementRepository;
import com.brownpos.backend.repository.CashSessionRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.AuditLogService;
import com.brownpos.backend.service.StoreSettingService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CashSessionServiceImplTest {

    @Mock
    private CashSessionRepository cashSessionRepository;
    @Mock
    private CashMovementRepository cashMovementRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private AuditLogService auditLogService;
    @Mock
    private StoreSettingService storeSettingService;

    @InjectMocks
    private CashSessionServiceImpl cashSessionService;

    private User cashier;

    @BeforeEach
    void setUp() {
        cashier = User.builder()
                .id(7L)
                .name("Main Cashier")
                .email("cashier@brownpos.com")
                .role(Role.builder().name(RoleName.CASHIER).build())
                .build();
    }

    @Test
    void getCurrentSessionShouldComputeLiveExpectedAmountFromMovements() {
        CashSession openSession = CashSession.builder()
                .id(10L)
                .sessionNumber("CS-20261231-000010")
                .cashier(cashier)
                .openingAmount(new BigDecimal("100.00"))
                .expectedAmount(new BigDecimal("100.00"))
                .status(CashSessionStatus.OPEN)
                .build();

        List<CashMovement> movements = List.of(
                CashMovement.builder().id(1L).cashSession(openSession).movementType(CashMovementType.OPENING_FLOAT).amount(new BigDecimal("100.00")).createdBy(cashier).build(),
                CashMovement.builder().id(2L).cashSession(openSession).movementType(CashMovementType.SALE_CASH_IN).amount(new BigDecimal("35.50")).createdBy(cashier).build(),
                CashMovement.builder().id(3L).cashSession(openSession).movementType(CashMovementType.CASH_OUT).amount(new BigDecimal("10.00")).createdBy(cashier).build()
        );

        when(userRepository.findByEmailIgnoreCase("cashier@brownpos.com")).thenReturn(Optional.of(cashier));
        when(cashSessionRepository.findByCashierIdAndStatus(7L, CashSessionStatus.OPEN)).thenReturn(Optional.of(openSession));
        when(cashMovementRepository.findCashMovements(eq(10L), any(), any(), any(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(movements));
        when(cashMovementRepository.findByCashSessionIdOrderByCreatedAtAsc(10L)).thenReturn(movements);

        CashSessionResponse response = cashSessionService.getCurrentSession("cashier@brownpos.com");

        assertEquals(new BigDecimal("125.50"), response.getExpectedAmount());
    }

    @Test
    void recordCashRefundShouldNotMutateClosedSessionAndShouldUseActorOpenSession() {
        CashSession closedOriginalSession = CashSession.builder()
                .id(1L)
                .cashier(cashier)
                .status(CashSessionStatus.CLOSED)
                .build();
        CashSession currentOpenSession = CashSession.builder()
                .id(2L)
                .cashier(cashier)
                .status(CashSessionStatus.OPEN)
                .build();

        when(cashSessionRepository.findByCashierIdAndStatus(7L, CashSessionStatus.OPEN))
                .thenReturn(Optional.of(currentOpenSession));

        cashSessionService.recordCashRefundIfApplicable(
                closedOriginalSession,
                new BigDecimal("15.00"),
                cashier,
                99L,
                "Cash out for refund"
        );

        ArgumentCaptor<CashMovement> captor = ArgumentCaptor.forClass(CashMovement.class);
        verify(cashMovementRepository).save(captor.capture());
        assertEquals(2L, captor.getValue().getCashSession().getId());
    }

    @Test
    void recordCashRefundShouldSkipWhenOriginalSessionClosedAndActorHasNoOpenSession() {
        CashSession closedOriginalSession = CashSession.builder()
                .id(1L)
                .cashier(cashier)
                .status(CashSessionStatus.CLOSED)
                .build();

        when(cashSessionRepository.findByCashierIdAndStatus(7L, CashSessionStatus.OPEN))
                .thenReturn(Optional.empty());

        cashSessionService.recordCashRefundIfApplicable(
                closedOriginalSession,
                new BigDecimal("15.00"),
                cashier,
                99L,
                "Cash out for refund"
        );

        verify(cashMovementRepository, never()).save(any());
    }

    @Test
    void getCurrentSessionShouldHideExpectedAmountForCashierWhenBlindCashCloseEnabled() {
        CashSession openSession = CashSession.builder()
                .id(11L)
                .sessionNumber("CS-20261231-000011")
                .cashier(cashier)
                .openingAmount(new BigDecimal("100.00"))
                .expectedAmount(new BigDecimal("150.00"))
                .status(CashSessionStatus.OPEN)
                .build();

        when(storeSettingService.isBlindCashCloseEnabled()).thenReturn(true);
        when(userRepository.findByEmailIgnoreCase("cashier@brownpos.com")).thenReturn(Optional.of(cashier));
        when(cashSessionRepository.findByCashierIdAndStatus(7L, CashSessionStatus.OPEN)).thenReturn(Optional.of(openSession));
        when(cashMovementRepository.findCashMovements(eq(11L), any(), any(), any(), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of()));

        CashSessionResponse response = cashSessionService.getCurrentSession("cashier@brownpos.com");

        assertNull(response.getExpectedAmount());
    }
}
