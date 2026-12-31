package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.CashMovementRequest;
import com.brownpos.backend.dto.CashMovementResponse;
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
import com.brownpos.backend.service.CashMovementService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class CashMovementServiceImpl implements CashMovementService {

    private final CashMovementRepository cashMovementRepository;
    private final CashSessionRepository cashSessionRepository;
    private final UserRepository userRepository;
    private final AuditLogService auditLogService;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CashMovementResponse> getCashMovements(Pageable pageable,
                                                               Long cashSessionId,
                                                               String type,
                                                               LocalDateTime from,
                                                               LocalDateTime to) {
        return getCashMovements(pageable, cashSessionId, null, type, from, to);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<CashMovementResponse> getCashMovements(Pageable pageable,
                                                               Long cashSessionId,
                                                               Long cashierId,
                                                               String type,
                                                               LocalDateTime from,
                                                               LocalDateTime to) {
        CashMovementType movementType = parseMovementTypeNullable(type);
        Page<CashMovement> page = cashierId == null
                ? cashMovementRepository.findCashMovements(cashSessionId, movementType, from, to, pageable)
                : cashMovementRepository.findCashMovementsForCashier(cashSessionId, cashierId, movementType, from, to, pageable);
        return PageResponse.from(page.map(this::toResponse));
    }

    @Override
    @Transactional
    public CashMovementResponse createCashMovement(CashMovementRequest request, String actorEmail) {
        User actor = userRepository.findByEmailIgnoreCase(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + actorEmail));

        CashSession session = resolveSession(request, actor);
        CashMovementType movementType = parseMovementType(request.getMovementType());
        validateManualCashMovementType(movementType);
        BigDecimal amount = validateAmount(request.getAmount(), movementType);

        CashMovement movement = CashMovement.builder()
                .cashSession(session)
                .movementType(movementType)
                .amount(amount)
                .referenceType(request.getReferenceType())
                .referenceId(request.getReferenceId())
                .description(request.getDescription())
                .createdBy(actor)
                .build();
        movement = cashMovementRepository.save(movement);

        auditLogService.log(
                actor,
                "CASH_MOVEMENT_CREATE",
                "CASH_MOVEMENT",
                String.valueOf(movement.getId()),
                "Created cash movement " + movementType.name() + " (" + amount + ") for session " + session.getSessionNumber(),
                null,
                null
        );

        return toResponse(movement);
    }

    private CashSession resolveSession(CashMovementRequest request, User actor) {
        if (request.getCashSessionId() != null) {
            CashSession session = cashSessionRepository.findById(request.getCashSessionId())
                    .orElseThrow(() -> new ResourceNotFoundException("Cash session not found with ID: " + request.getCashSessionId()));
            if (session.getStatus() != CashSessionStatus.OPEN) {
                throw new BadRequestException("Cash movement can be created only on an open cash session.");
            }
            boolean isAdmin = actor.getRole() != null && actor.getRole().getName() == RoleName.ADMIN;
            if (!isAdmin && session.getCashier() != null && !session.getCashier().getId().equals(actor.getId())) {
                throw new ForbiddenException("You are not allowed to add cash movements to another cashier's session.");
            }
            return session;
        }

        return cashSessionRepository.findByCashierIdAndStatus(actor.getId(), CashSessionStatus.OPEN)
                .orElseThrow(() -> new BadRequestException("No open cash session found. Provide cashSessionId or open a session first."));
    }

    private CashMovementType parseMovementTypeNullable(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        return parseMovementType(value);
    }

    private CashMovementType parseMovementType(String value) {
        try {
            return CashMovementType.valueOf(value.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Invalid cash movement type: " + value);
        }
    }

    private BigDecimal validateAmount(BigDecimal rawAmount, CashMovementType movementType) {
        BigDecimal amount = rawAmount.setScale(2, RoundingMode.HALF_UP);

        if (movementType == CashMovementType.ADJUSTMENT) {
            if (amount.compareTo(BigDecimal.ZERO) == 0) {
                throw new BadRequestException("ADJUSTMENT amount cannot be zero.");
            }
            return amount;
        }

        if (amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("Amount must be greater than zero.");
        }
        return amount;
    }

    private void validateManualCashMovementType(CashMovementType type) {
        List<CashMovementType> allowedTypes = List.of(
                CashMovementType.CASH_IN,
                CashMovementType.CASH_OUT,
                CashMovementType.REFUND,
                CashMovementType.ADJUSTMENT
        );

        if (!allowedTypes.contains(type)) {
            throw new BadRequestException("Cash movement type is not allowed for manual creation.");
        }
    }

    private CashMovementResponse toResponse(CashMovement movement) {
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
}
