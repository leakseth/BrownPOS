package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.HeldOrderItemDto;
import com.brownpos.backend.dto.HeldOrderRequest;
import com.brownpos.backend.dto.HeldOrderResponse;
import com.brownpos.backend.entity.Customer;
import com.brownpos.backend.entity.DiscountType;
import com.brownpos.backend.entity.HeldOrder;
import com.brownpos.backend.entity.OrderType;
import com.brownpos.backend.entity.Product;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.repository.CustomerRepository;
import com.brownpos.backend.repository.HeldOrderRepository;
import com.brownpos.backend.repository.ProductRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.AuditLogService;
import com.brownpos.backend.service.HeldOrderService;
import com.brownpos.backend.service.PricingService;
import com.brownpos.backend.service.model.PricingSummary;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class HeldOrderServiceImpl implements HeldOrderService {

    private static final TypeReference<List<HeldOrderItemDto>> ITEMS_TYPE = new TypeReference<>() {};

    private final HeldOrderRepository heldOrderRepository;
    private final ProductRepository productRepository;
    private final CustomerRepository customerRepository;
    private final UserRepository userRepository;
    private final PricingService pricingService;
    private final ModifierPricingResolver modifierPricingResolver;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;

    @Override
    @Transactional(readOnly = true)
    public List<HeldOrderResponse> getAllHeldOrders() {
        return heldOrderRepository.findAllByOrderByUpdatedAtDesc()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Override
    @Transactional
    public HeldOrderResponse createHeldOrder(HeldOrderRequest request, String actorEmail) {
        User actor = findUser(actorEmail);
        Customer customer = request.getCustomerId() == null
                ? null
                : customerRepository.findById(request.getCustomerId())
                        .orElseThrow(() -> new ResourceNotFoundException("Customer not found with ID: " + request.getCustomerId()));

        OrderType orderType = parseOrderType(request.getOrderType());
        DiscountType discountType = parseDiscountType(request.getDiscountType());
        String tableNumber = normalizeText(request.getTableNumber(), 30);

        List<PricingService.PricedLine> pricedLines = new ArrayList<>();
        List<HeldOrderItemDto> normalizedItems = new ArrayList<>();
        int totalItems = 0;

        for (HeldOrderItemDto item : request.getItems()) {
            Product product = productRepository.findById(item.getProductId())
                    .orElseThrow(() -> new ResourceNotFoundException("Product not found with ID: " + item.getProductId()));
            int qty = item.getQuantity();
            totalItems += qty;

            ModifierPricingResolver.ResolvedModifiers resolved =
                    modifierPricingResolver.resolve(item.getModifierOptionIds());
            BigDecimal effectiveUnitPrice = product.getPrice()
                    .add(resolved.priceDelta())
                    .setScale(2, RoundingMode.HALF_UP);
            pricedLines.add(new PricingService.PricedLine(effectiveUnitPrice, qty));

            normalizedItems.add(HeldOrderItemDto.builder()
                    .productId(product.getId())
                    .name(product.getName())
                    .sku(product.getSku())
                    .price(product.getPrice())
                    .quantity(qty)
                    .itemNote(normalizeText(item.getItemNote(), 255))
                    .modifierOptionIds(resolved.optionIds())
                    .modifiersSummary(resolved.summary())
                    .modifiersPriceDelta(resolved.priceDelta())
                    .build());
        }

        BigDecimal taxRate = request.getTaxRate() == null ? BigDecimal.ZERO : request.getTaxRate().setScale(2, RoundingMode.HALF_UP);
        BigDecimal discountValue = request.getDiscountValue() == null ? BigDecimal.ZERO : request.getDiscountValue().setScale(2, RoundingMode.HALF_UP);
        PricingSummary pricing = pricingService.calculateLines(pricedLines, taxRate, discountValue, discountType);

        String resolvedLabel = resolveLabel(request.getLabel(), orderType, tableNumber, customer);
        String itemsJson = serializeItems(normalizedItems);

        HeldOrder heldOrder = HeldOrder.builder()
                .label(resolvedLabel)
                .orderType(orderType)
                .tableNumber(tableNumber)
                .customer(customer)
                .taxRate(taxRate)
                .discountType(discountType)
                .discountValue(discountValue)
                .note(normalizeText(request.getNote(), 255))
                .itemsJson(itemsJson)
                .totalItems(totalItems)
                .estimatedTotal(pricing.getTotal())
                .createdBy(actor)
                .build();

        heldOrder = heldOrderRepository.save(heldOrder);

        auditLogService.log(
                actor,
                "HELD_ORDER_CREATE",
                "HELD_ORDER",
                String.valueOf(heldOrder.getId()),
                "Parked order '" + heldOrder.getLabel() + "' (" + totalItems + " items)",
                null,
                null
        );

        return toResponse(heldOrder);
    }

    @Override
    @Transactional
    public void deleteHeldOrder(Long id, String actorEmail) {
        User actor = findUser(actorEmail);
        HeldOrder heldOrder = heldOrderRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Held order not found with ID: " + id));
        heldOrderRepository.delete(heldOrder);

        auditLogService.log(
                actor,
                "HELD_ORDER_DELETE",
                "HELD_ORDER",
                String.valueOf(id),
                "Removed held order '" + heldOrder.getLabel() + "'",
                null,
                null
        );
    }

    private User findUser(String email) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));
    }

    private OrderType parseOrderType(String value) {
        if (!StringUtils.hasText(value)) {
            return OrderType.TAKEAWAY;
        }
        try {
            return OrderType.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Invalid order type: " + value);
        }
    }

    private DiscountType parseDiscountType(String value) {
        if (!StringUtils.hasText(value)) {
            return DiscountType.FIXED;
        }
        try {
            return DiscountType.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Invalid discount type: " + value);
        }
    }

    private String resolveLabel(String rawLabel, OrderType orderType, String tableNumber, Customer customer) {
        String custom = normalizeText(rawLabel, 100);
        if (custom != null) {
            return custom;
        }
        if (orderType == OrderType.DINE_IN && tableNumber != null) {
            return "Table " + tableNumber;
        }
        if (customer != null && StringUtils.hasText(customer.getName())) {
            return customer.getName().trim();
        }
        return switch (orderType) {
            case DINE_IN -> "Dine-in Tab";
            case DELIVERY -> "Delivery Order";
            case TAKEAWAY -> "Takeaway Order";
        };
    }

    private String normalizeText(String value, int maxLen) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() > maxLen ? trimmed.substring(0, maxLen) : trimmed;
    }

    private String serializeItems(List<HeldOrderItemDto> items) {
        try {
            return objectMapper.writeValueAsString(items);
        } catch (JsonProcessingException ex) {
            throw new BadRequestException("Failed to serialize held order items.");
        }
    }

    private List<HeldOrderItemDto> deserializeItems(String json) {
        if (!StringUtils.hasText(json)) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, ITEMS_TYPE);
        } catch (JsonProcessingException ex) {
            return List.of();
        }
    }

    private HeldOrderResponse toResponse(HeldOrder heldOrder) {
        return HeldOrderResponse.builder()
                .id(heldOrder.getId())
                .label(heldOrder.getLabel())
                .orderType(heldOrder.getOrderType().name())
                .tableNumber(heldOrder.getTableNumber())
                .customerId(heldOrder.getCustomer() != null ? heldOrder.getCustomer().getId() : null)
                .customerName(heldOrder.getCustomer() != null ? heldOrder.getCustomer().getName() : "Walk-in Customer")
                .taxRate(heldOrder.getTaxRate())
                .discountType(heldOrder.getDiscountType().name())
                .discountValue(heldOrder.getDiscountValue())
                .note(heldOrder.getNote())
                .items(deserializeItems(heldOrder.getItemsJson()))
                .totalItems(heldOrder.getTotalItems())
                .estimatedTotal(heldOrder.getEstimatedTotal())
                .createdById(heldOrder.getCreatedBy() != null ? heldOrder.getCreatedBy().getId() : null)
                .createdByName(heldOrder.getCreatedBy() != null ? heldOrder.getCreatedBy().getName() : null)
                .createdAt(heldOrder.getCreatedAt())
                .updatedAt(heldOrder.getUpdatedAt())
                .build();
    }
}
