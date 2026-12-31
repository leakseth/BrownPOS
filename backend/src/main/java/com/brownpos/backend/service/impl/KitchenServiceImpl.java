package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.SaleResponse;
import com.brownpos.backend.entity.FulfillmentStatus;
import com.brownpos.backend.entity.Sale;
import com.brownpos.backend.entity.SaleStatus;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.mapper.SaleMapper;
import com.brownpos.backend.repository.SaleRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.AuditLogService;
import com.brownpos.backend.service.KitchenService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class KitchenServiceImpl implements KitchenService {

    private final SaleRepository saleRepository;
    private final UserRepository userRepository;
    private final SaleMapper saleMapper;
    private final AuditLogService auditLogService;

    @Override
    @Transactional(readOnly = true)
    public List<SaleResponse> getKitchenOrders(boolean includeCompleted) {
        LocalDateTime since = includeCompleted
                ? LocalDate.now().atStartOfDay()
                : LocalDateTime.now().minusHours(24);
        List<FulfillmentStatus> statuses = includeCompleted
                ? List.of(FulfillmentStatus.NEW, FulfillmentStatus.PREPARING, FulfillmentStatus.READY, FulfillmentStatus.COMPLETED)
                : List.of(FulfillmentStatus.NEW, FulfillmentStatus.PREPARING, FulfillmentStatus.READY);

        return saleRepository.findKitchenOrders(statuses, since)
                .stream()
                .map(saleMapper::toResponse)
                .toList();
    }

    @Override
    @Transactional
    public SaleResponse updateFulfillmentStatus(Long saleId, String statusValue, String actorEmail) {
        User actor = userRepository.findByEmailIgnoreCase(actorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + actorEmail));

        Sale sale = saleRepository.findById(saleId)
                .orElseThrow(() -> new ResourceNotFoundException("Sale not found with ID: " + saleId));

        if (sale.getStatus() == SaleStatus.VOIDED) {
            throw new BadRequestException("Cannot update kitchen status for a voided sale.");
        }

        FulfillmentStatus nextStatus = parseStatus(statusValue);
        sale.setFulfillmentStatus(nextStatus);
        if (nextStatus == FulfillmentStatus.COMPLETED) {
            sale.setFulfilledAt(LocalDateTime.now());
        } else {
            sale.setFulfilledAt(null);
        }

        Sale saved = saleRepository.save(sale);

        auditLogService.log(
                actor,
                "KITCHEN_STATUS_UPDATE",
                "SALE",
                String.valueOf(saved.getId()),
                "Updated kitchen status for " + saved.getOrderNumber() + " to " + nextStatus.name(),
                null,
                null
        );

        return saleMapper.toResponse(saved);
    }

    private FulfillmentStatus parseStatus(String value) {
        if (value == null || value.isBlank()) {
            throw new BadRequestException("Fulfillment status is required.");
        }
        try {
            return FulfillmentStatus.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Invalid fulfillment status: " + value);
        }
    }
}
