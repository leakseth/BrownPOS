package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.CashMovementResponse;
import com.brownpos.backend.dto.CashSessionResponse;
import com.brownpos.backend.dto.CloseCashSessionRequest;
import com.brownpos.backend.dto.OpenCashSessionRequest;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.entity.CashMovement;
import com.brownpos.backend.entity.CashMovementType;
import com.brownpos.backend.entity.CashSession;
import com.brownpos.backend.entity.CashSessionStatus;
import com.brownpos.backend.entity.RoleName;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.ForbiddenException;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.repository.CashMovementRepository;
import com.brownpos.backend.repository.CashSessionRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.AuditLogService;
import com.brownpos.backend.service.CashSessionService;
import com.brownpos.backend.service.StoreSettingService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CashSessionServiceImpl implements CashSessionService {

    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ofPattern("yyyyMMdd");

    private final CashSessionRepository cashSessionRepository;
    private final CashMovementRepository cashMovementRepository;
    private final UserRepository userRepository;
    private final AuditLogService auditLogService;
    private final StoreSettingService storeSettingService;

    @Override
    @Transactional
    public CashSessionResponse openSession(OpenCashSessionRequest request, String cashierEmail) {
        User cashier = findUser(cashierEmail);
        cashSessionRepository.findByCashierIdAndStatus(cashier.getId(), CashSessionStatus.OPEN)
                .ifPresent(existing -> {
                    throw new BadRequestException("Cashier already has an open cash session.");
                });

        CashSession session = CashSession.builder()
                .sessionNumber("TMP-" + UUID.randomUUID())
                .cashier(cashier)
                .openingAmount(request.getOpeningAmount().setScale(2, RoundingMode.HALF_UP))
                .expectedAmount(request.getOpeningAmount().setScale(2, RoundingMode.HALF_UP))
                .status(CashSessionStatus.OPEN)
                .openingNote(request.getOpeningNote())
                .openedBy(cashier)
                .build();
        session = cashSessionRepository.save(session);
        session.setSessionNumber("CS-" + LocalDateTime.now().format(DATE_FORMATTER) + "-" + String.format("%06d", session.getId()));
        session = cashSessionRepository.save(session);

        CashMovement openingFloat = CashMovement.builder()
                .cashSession(session)
                .movementType(CashMovementType.OPENING_FLOAT)
                .amount(session.getOpeningAmount())
                .referenceType("CASH_SESSION")
                .referenceId(session.getId())
                .description("Opening cash float")
                .createdBy(cashier)
                .build();
        cashMovementRepository.save(openingFloat);

        auditLogService.log(
                cashier,
                "CASH_SESSION_OPEN",
                "CASH_SESSION",
                String.valueOf(session.getId()),
                "Opened cash session " + session.getSessionNumber(),
                null,
                null
        );

        return toResponse(session, List.of(openingFloat));
    }

    @Override
    @Transactional
    public CashSessionResponse closeSession(Long cashSessionId, CloseCashSessionRequest request, String cashierEmail) {
        User actor = findUser(cashierEmail);
        CashSession session = cashSessionRepository.findById(cashSessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Cash session not found with ID: " + cashSessionId));

        if (session.getStatus() != CashSessionStatus.OPEN) {
            throw new BadRequestException("Cash session is already closed.");
        }
        if (actor.getRole().getName() != RoleName.ADMIN && !session.getCashier().getId().equals(actor.getId())) {
            throw new ForbiddenException("You are not allowed to close this cash session.");
        }

        BigDecimal expected = calculateExpectedAmount(session);
        BigDecimal closing = request.getClosingAmount().setScale(2, RoundingMode.HALF_UP);
        BigDecimal difference = closing.subtract(expected).setScale(2, RoundingMode.HALF_UP);

        session.setExpectedAmount(expected);
        session.setClosingAmount(closing);
        session.setDifferenceAmount(difference);
        session.setClosingNote(request.getClosingNote());
        session.setClosedBy(actor);
        session.setClosedAt(LocalDateTime.now());
        session.setStatus(CashSessionStatus.CLOSED);
        session = cashSessionRepository.save(session);

        auditLogService.log(
                actor,
                "CASH_SESSION_CLOSE",
                "CASH_SESSION",
                String.valueOf(session.getId()),
                "Closed cash session " + session.getSessionNumber(),
                null,
                null
        );

        List<CashMovement> movements = cashMovementRepository.findCashMovements(
                session.getId(),
                null,
                null,
                null,
                Pageable.unpaged()
        ).getContent();
        return toResponse(session, movements);
    }

    @Override
    @Transactional(readOnly = true)
    public CashSessionResponse getCurrentSession(String cashierEmail) {
        User cashier = findUser(cashierEmail);
        CashSession session = cashSessionRepository.findByCashierIdAndStatus(cashier.getId(), CashSessionStatus.OPEN)
                .orElseThrow(() -> new ResourceNotFoundException("No open cash session found for this cashier."));
        List<CashMovement> movements = cashMovementRepository.findCashMovements(
                session.getId(),
                null,
                null,
                null,
                Pageable.unpaged()
        ).getContent();
        boolean hideExpected = isBlindForUser(cashier);
        return toResponse(session, movements, hideExpected);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CashSessionResponse> getSessions(Pageable pageable, Long cashierId, String status, LocalDateTime from, LocalDateTime to) {
        return getSessions(pageable, cashierId, status, from, to, false);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CashSessionResponse> getSessions(Pageable pageable, Long cashierId, String status, LocalDateTime from, LocalDateTime to, boolean hideOpenExpected) {
        CashSessionStatus parsedStatus = null;
        if (StringUtils.hasText(status)) {
            try {
                parsedStatus = CashSessionStatus.valueOf(status.trim().toUpperCase());
            } catch (IllegalArgumentException ex) {
                throw new BadRequestException("Invalid cash session status: " + status);
            }
        }
        Page<CashSession> page = cashSessionRepository.findCashSessions(cashierId, parsedStatus, from, to, pageable);
        Page<CashSessionResponse> mapped = page.map(session -> toResponse(session, List.of(), hideOpenExpected));
        return PageResponse.from(mapped);
    }

    @Override
    @Transactional(readOnly = true)
    public CashSession findOpenSessionByCashier(User cashier) {
        return cashSessionRepository.findByCashierIdAndStatus(cashier.getId(), CashSessionStatus.OPEN).orElse(null);
    }

    @Override
    @Transactional
    public void recordCashSaleIfApplicable(CashSession cashSession, BigDecimal cashAmount, User actor, Long saleId) {
        if (cashSession == null || cashAmount == null || cashAmount.compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }
        CashMovement movement = CashMovement.builder()
                .cashSession(cashSession)
                .movementType(CashMovementType.SALE_CASH_IN)
                .amount(cashAmount.setScale(2, RoundingMode.HALF_UP))
                .referenceType("SALE")
                .referenceId(saleId)
                .description("Cash received from sale")
                .createdBy(actor)
                .build();
        cashMovementRepository.save(movement);
    }

    @Override
    @Transactional
    public void recordCashRefundIfApplicable(CashSession cashSession, BigDecimal cashAmount, User actor, Long saleId, String description) {
        if (cashAmount == null || cashAmount.compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }
        CashSession targetSession = resolveOpenSessionForCashRefund(cashSession, actor);
        if (targetSession == null) {
            return;
        }
        CashMovement movement = CashMovement.builder()
                .cashSession(targetSession)
                .movementType(CashMovementType.REFUND)
                .amount(cashAmount.setScale(2, RoundingMode.HALF_UP))
                .referenceType("SALE")
                .referenceId(saleId)
                .description(description)
                .createdBy(actor)
                .build();
        cashMovementRepository.save(movement);
    }

    private CashSession resolveOpenSessionForCashRefund(CashSession originalSession, User actor) {
        if (originalSession != null && originalSession.getStatus() == CashSessionStatus.OPEN) {
            return originalSession;
        }
        // Never mutate an already closed cash session; record cash-out on the actor's currently open session if any.
        if (actor != null && actor.getId() != null) {
            return findOpenSessionByCashier(actor);
        }
        return null;
    }

    private BigDecimal calculateExpectedAmount(CashSession session) {
        BigDecimal opening = session.getOpeningAmount() == null ? BigDecimal.ZERO : session.getOpeningAmount();
        List<CashMovement> movements = cashMovementRepository.findByCashSessionIdOrderByCreatedAtAsc(session.getId());
        BigDecimal netFromMovements = movements.stream()
                .map(this::toSignedAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return opening.add(netFromMovements).setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal toSignedAmount(CashMovement movement) {
        CashMovementType type = movement.getMovementType();
        BigDecimal amount = movement.getAmount() == null ? BigDecimal.ZERO : movement.getAmount();

        if (type == CashMovementType.SALE_CASH_IN
                || type == CashMovementType.MANUAL_IN
                || type == CashMovementType.CASH_IN) {
            return amount.abs();
        }

        if (type == CashMovementType.REFUND
                || type == CashMovementType.REFUND_CASH_OUT
                || type == CashMovementType.MANUAL_OUT
                || type == CashMovementType.CASH_OUT) {
            return amount.abs().negate();
        }

        if (type == CashMovementType.ADJUSTMENT) {
            // ADJUSTMENT supports signed values:
            // positive means cash increase, negative means cash decrease.
            return amount;
        }

        return BigDecimal.ZERO;
    }

    private boolean isBlindForUser(User user) {
        boolean isAdmin = user != null && user.getRole() != null && user.getRole().getName() == RoleName.ADMIN;
        return !isAdmin && storeSettingService != null && storeSettingService.isBlindCashCloseEnabled();
    }

    private CashSessionResponse toResponse(CashSession session, List<CashMovement> movements) {
        return toResponse(session, movements, false);
    }

    private CashSessionResponse toResponse(CashSession session, List<CashMovement> movements, boolean hideOpenExpected) {
        List<CashMovementResponse> movementResponses = movements.stream().map(this::toMovementResponse).toList();
        BigDecimal expectedAmount;
        if (session.getStatus() == CashSessionStatus.OPEN) {
            expectedAmount = hideOpenExpected ? null : calculateExpectedAmount(session);
        } else {
            expectedAmount = session.getExpectedAmount();
        }

        return CashSessionResponse.builder()
                .id(session.getId())
                .sessionNumber(session.getSessionNumber())
                .cashierId(session.getCashier().getId())
                .cashierName(session.getCashier().getName())
                .openingAmount(session.getOpeningAmount())
                .closingAmount(session.getClosingAmount())
                .expectedAmount(expectedAmount)
                .differenceAmount(session.getDifferenceAmount())
                .status(session.getStatus().name())
                .openedAt(session.getOpenedAt())
                .closedAt(session.getClosedAt())
                .openingNote(session.getOpeningNote())
                .closingNote(session.getClosingNote())
                .cashMovements(movementResponses)
                .build();
    }

    private CashMovementResponse toMovementResponse(CashMovement movement) {
        return CashMovementResponse.builder()
                .id(movement.getId())
                .cashSessionId(movement.getCashSession().getId())
                .movementType(movement.getMovementType().name())
                .amount(movement.getAmount())
                .referenceType(movement.getReferenceType())
                .referenceId(movement.getReferenceId())
                .description(movement.getDescription())
                .createdById(movement.getCreatedBy().getId())
                .createdByName(movement.getCreatedBy().getName())
                .createdAt(movement.getCreatedAt())
                .build();
    }

    private User findUser(String email) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));
    }
}
