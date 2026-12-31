package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.CheckoutItemRequest;
import com.brownpos.backend.dto.CheckoutRequest;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.dto.RefundItemRequest;
import com.brownpos.backend.dto.RefundItemResponse;
import com.brownpos.backend.dto.RefundRequest;
import com.brownpos.backend.dto.RefundResponse;
import com.brownpos.backend.dto.SaleResponse;
import com.brownpos.backend.dto.VoidSaleRequest;
import com.brownpos.backend.entity.CashSession;
import com.brownpos.backend.entity.Customer;
import com.brownpos.backend.entity.DiscountType;
import com.brownpos.backend.entity.FulfillmentStatus;
import com.brownpos.backend.entity.OrderType;
import com.brownpos.backend.entity.Payment;
import com.brownpos.backend.entity.PaymentMethod;
import com.brownpos.backend.entity.PaymentStatus;
import com.brownpos.backend.entity.PaymentTransaction;
import com.brownpos.backend.entity.Product;
import com.brownpos.backend.entity.Refund;
import com.brownpos.backend.entity.RefundItem;
import com.brownpos.backend.entity.RefundStatus;
import com.brownpos.backend.entity.RoleName;
import com.brownpos.backend.entity.Sale;
import com.brownpos.backend.entity.SaleItem;
import com.brownpos.backend.entity.SaleStatus;
import com.brownpos.backend.entity.User;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.ForbiddenException;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.mapper.SaleMapper;
import com.brownpos.backend.repository.CashSessionRepository;
import com.brownpos.backend.repository.CashMovementRepository;
import com.brownpos.backend.repository.CustomerRepository;
import com.brownpos.backend.repository.HeldOrderRepository;
import com.brownpos.backend.repository.RefundRepository;
import com.brownpos.backend.repository.SaleRepository;
import com.brownpos.backend.repository.UserRepository;
import com.brownpos.backend.service.AuditLogService;
import com.brownpos.backend.service.CashSessionService;
import com.brownpos.backend.service.InventoryMovementService;
import com.brownpos.backend.service.OrderNumberService;
import com.brownpos.backend.service.PaymentService;
import com.brownpos.backend.service.PricingService;
import com.brownpos.backend.service.SaleService;
import com.brownpos.backend.service.StockService;
import com.brownpos.backend.service.StoreSettingService;
import com.brownpos.backend.service.model.PricingSummary;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class SaleServiceImpl implements SaleService {

    private final SaleRepository saleRepository;
    private final CustomerRepository customerRepository;
    private final UserRepository userRepository;
    private final RefundRepository refundRepository;
    private final CashSessionRepository cashSessionRepository;
    private final CashMovementRepository cashMovementRepository;
    private final HeldOrderRepository heldOrderRepository;
    private final ModifierPricingResolver modifierPricingResolver;
    private final SaleMapper saleMapper;
    private final StockService stockService;
    private final PricingService pricingService;
    private final PaymentService paymentService;
    private final InventoryMovementService inventoryMovementService;
    private final OrderNumberService orderNumberService;
    private final AuditLogService auditLogService;
    private final CashSessionService cashSessionService;
    private final StoreSettingService storeSettingService;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public SaleResponse checkout(CheckoutRequest request, String cashierEmail) {
        User cashier = findUser(cashierEmail);
        Customer customer = findCustomerNullable(request.getCustomerId());
        CashSession cashSession = resolveCashSession(request.getCashSessionId(), cashier);

        Map<Product, Integer> productQuantities = new HashMap<>();
        List<LineItem> lineItems = new ArrayList<>();
        List<PricingService.PricedLine> pricedLines = new ArrayList<>();

        for (CheckoutItemRequest itemRequest : request.getItems()) {
            Product product = stockService.getActiveProductForSale(itemRequest.getProductId());
            int totalRequestedQty = productQuantities.merge(product, itemRequest.getQuantity(), Integer::sum);
            stockService.ensureStock(product, totalRequestedQty);
            String itemNote = StringUtils.hasText(itemRequest.getItemNote()) ? itemRequest.getItemNote().trim() : null;
            if (itemNote != null && itemNote.length() > 255) {
                itemNote = itemNote.substring(0, 255);
            }
            ModifierPricingResolver.ResolvedModifiers resolvedModifiers =
                    modifierPricingResolver.resolve(itemRequest.getModifierOptionIds());
            BigDecimal effectiveUnitPrice = product.getPrice()
                    .add(resolvedModifiers.priceDelta())
                    .setScale(2, RoundingMode.HALF_UP);

            lineItems.add(new LineItem(
                    product,
                    itemRequest.getQuantity(),
                    itemNote,
                    effectiveUnitPrice,
                    resolvedModifiers.summary(),
                    resolvedModifiers.priceDelta()
            ));
            pricedLines.add(new PricingService.PricedLine(effectiveUnitPrice, itemRequest.getQuantity()));
        }

        OrderType orderType = parseOrderType(request.getOrderType());
        DiscountType discountType = parseDiscountType(request.getDiscountType());
        String tableNumber = normalizeOptionalText(request.getTableNumber(), 30);
        Integer queueNumber = nextDailyQueueNumber();

        PricingSummary pricing = pricingService.calculateLines(pricedLines, request.getTaxRate(), request.getDiscount(), discountType);
        List<PaymentTransaction> transactions = paymentService.buildTransactions(request, cashier, pricing.getTotal());
        PaymentMethod primaryPaymentMethod = transactions.get(0).getPaymentMethod();

        Sale sale = Sale.builder()
                .orderNumber("TMP-" + UUID.randomUUID())
                .customer(customer)
                .soldBy(cashier)
                .cashSession(cashSession)
                .subtotal(pricing.getSubtotal())
                .tax(pricing.getTax())
                .discount(pricing.getDiscount())
                .total(pricing.getTotal())
                .status(SaleStatus.COMPLETED)
                .paymentMethod(primaryPaymentMethod)
                .orderType(orderType)
                .tableNumber(tableNumber)
                .queueNumber(queueNumber)
                .fulfillmentStatus(FulfillmentStatus.NEW)
                .note(normalizeOptionalText(request.getNote(), 255))
                .build();

        sale = saleRepository.save(sale);
        orderNumberService.assignSaleOrderNumber(sale);

        for (LineItem lineItem : lineItems) {
            Product product = lineItem.product();
            int quantity = lineItem.quantity();
            int stockBefore = product.getStockQuantity();
            stockService.decreaseStock(product, quantity);
            int stockAfter = product.getStockQuantity();

            SaleItem saleItem = SaleItem.builder()
                    .sale(sale)
                    .product(product)
                    .productNameSnapshot(product.getName())
                    .price(lineItem.effectiveUnitPrice())
                    .quantity(quantity)
                    .refundedQuantity(0)
                    .lineTotal(lineItem.effectiveUnitPrice().multiply(BigDecimal.valueOf(quantity)).setScale(2, RoundingMode.HALF_UP))
                    .itemNote(lineItem.itemNote())
                    .modifiersSummary(lineItem.modifiersSummary())
                    .modifiersPriceDelta(lineItem.modifiersPriceDelta())
                    .costPriceSnapshot(product.getCostPrice() != null
                            ? product.getCostPrice().setScale(2, RoundingMode.HALF_UP)
                            : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP))
                    .build();
            sale.addItem(saleItem);

            inventoryMovementService.recordSaleOut(product, quantity, stockBefore, stockAfter, sale, cashier);
        }

        for (PaymentTransaction transaction : transactions) {
            sale.addPaymentTransaction(transaction);
        }

        Payment payment = paymentService.buildPayment(sale, transactions, pricing.getTotal());
        sale.setPayment(payment);
        sale.setPaidAmount(payment.getPaidAmount());
        sale.setChangeAmount(payment.getChangeAmount());
        sale = saleRepository.save(sale);

        BigDecimal cashCollected = calculateNetCashCollected(sale);
        cashSessionService.recordCashSaleIfApplicable(cashSession, cashCollected, cashier, sale.getId());

        if (request.getHeldOrderId() != null && heldOrderRepository.existsById(request.getHeldOrderId())) {
            heldOrderRepository.deleteById(request.getHeldOrderId());
        }

        auditLogService.log(
                cashier,
                "SALE_CHECKOUT",
                "SALE",
                String.valueOf(sale.getId()),
                "Created sale " + sale.getOrderNumber(),
                null,
                null
        );

        return saleMapper.toResponse(sale);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<SaleResponse> getSales(Pageable pageable,
                                               LocalDateTime from,
                                               LocalDateTime to,
                                               Long cashierId,
                                               String paymentMethod,
                                               String status) {
        PaymentMethod parsedPaymentMethod = parsePaymentMethodNullable(paymentMethod);
        SaleStatus parsedStatus = parseSaleStatusNullable(status);

        Page<Sale> page = saleRepository.findSales(from, to, cashierId, parsedPaymentMethod, parsedStatus, pageable);
        Page<SaleResponse> mapped = page.map(saleMapper::toResponse);
        return PageResponse.from(mapped);
    }

    @Override
    @Transactional(readOnly = true)
    public List<SaleResponse> getAllSales() {
        return saleRepository.findAll()
                .stream()
                .sorted((a, b) -> b.getSaleDate().compareTo(a.getSaleDate()))
                .map(saleMapper::toResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public SaleResponse getSaleById(Long saleId) {
        return saleMapper.toResponse(findSale(saleId));
    }

    @Override
    @Transactional
    public SaleResponse voidSale(Long saleId, VoidSaleRequest request, String cashierEmail) {
        User actor = findUser(cashierEmail);
        Sale sale = findSale(saleId);

        if (sale.getStatus() == SaleStatus.VOIDED) {
            throw new BadRequestException("Sale is already voided.");
        }
        if (sale.getStatus() == SaleStatus.REFUNDED) {
            throw new BadRequestException("Refunded sale cannot be voided.");
        }
        if (sale.getStatus() == SaleStatus.PARTIALLY_REFUNDED) {
            throw new BadRequestException("Partially refunded sale cannot be voided.");
        }

        User approver = verifyManagerPinIfRequired(actor, request.getManagerPin());

        if (Boolean.TRUE.equals(request.getReturnStock())) {
            for (SaleItem item : sale.getItems()) {
                int stockBefore = item.getProduct().getStockQuantity();
                stockService.increaseStock(item.getProduct(), item.getQuantity());
                int stockAfter = item.getProduct().getStockQuantity();
                inventoryMovementService.recordVoidRestore(
                        item.getProduct(),
                        item.getQuantity(),
                        stockBefore,
                        stockAfter,
                        sale,
                        actor,
                        request.getReason()
                );
            }
        }

        BigDecimal cashRefundAmount = calculateCashRefundAmount(
                sale,
                sale.getTotal().subtract(sale.getRefundedTotal()).max(BigDecimal.ZERO)
        );
        cashSessionService.recordCashRefundIfApplicable(
                sale.getCashSession(),
                cashRefundAmount,
                actor,
                sale.getId(),
                "Cash out for void sale"
        );

        sale.setStatus(SaleStatus.VOIDED);
        sale.setFulfillmentStatus(FulfillmentStatus.COMPLETED);
        sale.setVoidReason(request.getReason());
        sale.setVoidedAt(LocalDateTime.now());
        if (sale.getPayment() != null) {
            sale.getPayment().setPaymentStatus(PaymentStatus.CANCELLED);
        }
        if (sale.getPaymentTransactions() != null) {
            for (PaymentTransaction tx : sale.getPaymentTransactions()) {
                tx.setPaymentStatus(PaymentStatus.CANCELLED);
            }
        }
        sale = saleRepository.save(sale);

        String approvalNote = approver != null ? " (Approved by Manager: " + approver.getName() + ")" : "";
        auditLogService.log(
                actor,
                "SALE_VOID",
                "SALE",
                String.valueOf(sale.getId()),
                "Voided sale " + sale.getOrderNumber() + ". Reason: " + request.getReason() + approvalNote,
                null,
                null
        );

        return saleMapper.toResponse(sale);
    }

    @Override
    @Transactional
    public RefundResponse refundSale(Long saleId, RefundRequest request, String cashierEmail) {
        User actor = findUser(cashierEmail);
        Sale sale = findSale(saleId);

        if (sale.getStatus() == SaleStatus.VOIDED) {
            throw new BadRequestException("Voided sale cannot be refunded.");
        }
        if (sale.getStatus() == SaleStatus.REFUNDED) {
            throw new BadRequestException("Sale is already fully refunded.");
        }

        User approver = verifyManagerPinIfRequired(actor, request.getManagerPin());

        Refund refund = Refund.builder()
                .refundNumber("TMP-" + UUID.randomUUID())
                .sale(sale)
                .customer(sale.getCustomer())
                .reason(request.getReason())
                .refundedBy(actor)
                .refundTotal(BigDecimal.ZERO)
                .status(RefundStatus.COMPLETED)
                .build();
        refund = refundRepository.save(refund);
        orderNumberService.assignRefundNumber(refund);

        BigDecimal itemsGrossSubtotal = BigDecimal.ZERO;
        for (RefundItemRequest itemRequest : request.getItems()) {
            SaleItem saleItem = findSaleItem(sale, itemRequest.getSaleItemId());

            int refundableQuantity = saleItem.getQuantity() - saleItem.getRefundedQuantity();
            if (itemRequest.getQuantity() > refundableQuantity) {
                throw new BadRequestException("Refund quantity exceeds available quantity for sale item ID: " + saleItem.getId());
            }

            BigDecimal lineTotal = saleItem.getPrice()
                    .multiply(BigDecimal.valueOf(itemRequest.getQuantity()))
                    .setScale(2, RoundingMode.HALF_UP);

            RefundItem refundItem = RefundItem.builder()
                    .refund(refund)
                    .saleItem(saleItem)
                    .product(saleItem.getProduct())
                    .quantity(itemRequest.getQuantity())
                    .unitPrice(saleItem.getPrice())
                    .lineTotal(lineTotal)
                    .returnToStock(itemRequest.getReturnToStock() == null || itemRequest.getReturnToStock())
                    .reason(itemRequest.getReason())
                    .build();
            refund.addItem(refundItem);

            saleItem.setRefundedQuantity(saleItem.getRefundedQuantity() + itemRequest.getQuantity());
            itemsGrossSubtotal = itemsGrossSubtotal.add(lineTotal);

            if (refundItem.getReturnToStock()) {
                int stockBefore = saleItem.getProduct().getStockQuantity();
                stockService.increaseStock(saleItem.getProduct(), itemRequest.getQuantity());
                int stockAfter = saleItem.getProduct().getStockQuantity();
                inventoryMovementService.recordRefundIn(
                        saleItem.getProduct(),
                        itemRequest.getQuantity(),
                        stockBefore,
                        stockAfter,
                        sale,
                        actor,
                        request.getReason()
                );
            }
        }

        boolean fullyRefunded = sale.getItems().stream().allMatch(item -> item.getRefundedQuantity() >= item.getQuantity());
        BigDecimal refundTotal = calculateEffectiveRefundTotal(sale, itemsGrossSubtotal, fullyRefunded);
        refund.setRefundTotal(refundTotal);

        sale.setRefundedTotal(sale.getRefundedTotal().add(refund.getRefundTotal()).setScale(2, RoundingMode.HALF_UP));
        sale.setStatus(fullyRefunded ? SaleStatus.REFUNDED : SaleStatus.PARTIALLY_REFUNDED);
        refund.setStatus(fullyRefunded ? RefundStatus.COMPLETED : RefundStatus.PARTIAL);

        refund = refundRepository.save(refund);
        saleRepository.save(sale);

        BigDecimal cashRefund = calculateCashRefundAmount(sale, refund.getRefundTotal());
        cashSessionService.recordCashRefundIfApplicable(
                sale.getCashSession(),
                cashRefund,
                actor,
                sale.getId(),
                "Cash out for refund " + refund.getRefundNumber()
        );

        String approvalNote = approver != null ? " (Approved by Manager: " + approver.getName() + ")" : "";
        auditLogService.log(
                actor,
                "SALE_REFUND",
                "SALE",
                String.valueOf(sale.getId()),
                "Refunded sale " + sale.getOrderNumber() + " with refund " + refund.getRefundNumber() + approvalNote,
                null,
                null
        );

        return toRefundResponse(refund);
    }

    private Sale findSale(Long saleId) {
        return saleRepository.findById(saleId)
                .orElseThrow(() -> new ResourceNotFoundException("Sale not found with ID: " + saleId));
    }

    private Customer findCustomerNullable(Long customerId) {
        if (customerId == null) {
            return null;
        }
        return customerRepository.findById(customerId)
                .orElseThrow(() -> new ResourceNotFoundException("Customer not found with ID: " + customerId));
    }

    private User findUser(String email) {
        return userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with email: " + email));
    }

    private CashSession resolveCashSession(Long cashSessionId, User cashier) {
        if (cashSessionId != null) {
            CashSession session = cashSessionRepository.findById(cashSessionId)
                    .orElseThrow(() -> new ResourceNotFoundException("Cash session not found with ID: " + cashSessionId));
            if (session.getStatus() != com.brownpos.backend.entity.CashSessionStatus.OPEN) {
                throw new BadRequestException("Cash session is not open.");
            }
            boolean isAdmin = cashier.getRole() != null && cashier.getRole().getName() == RoleName.ADMIN;
            if (!isAdmin && session.getCashier() != null && !session.getCashier().getId().equals(cashier.getId())) {
                throw new ForbiddenException("You are not allowed to checkout using another cashier's cash session.");
            }
            return session;
        }
        return cashSessionService.findOpenSessionByCashier(cashier);
    }

    private PaymentMethod parsePaymentMethodNullable(String paymentMethod) {
        if (!StringUtils.hasText(paymentMethod)) {
            return null;
        }
        return paymentService.resolvePaymentMethod(paymentMethod);
    }

    private SaleStatus parseSaleStatusNullable(String status) {
        if (!StringUtils.hasText(status)) {
            return null;
        }
        try {
            return SaleStatus.valueOf(status.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Invalid sale status: " + status);
        }
    }

    private SaleItem findSaleItem(Sale sale, Long saleItemId) {
        return sale.getItems().stream()
                .filter(item -> item.getId().equals(saleItemId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Sale item not found with ID: " + saleItemId));
    }

    private RefundResponse toRefundResponse(Refund refund) {
        List<RefundItemResponse> items = refund.getItems().stream()
                .map(item -> RefundItemResponse.builder()
                        .id(item.getId())
                        .saleItemId(item.getSaleItem().getId())
                        .productId(item.getProduct().getId())
                        .productName(item.getProduct().getName())
                        .quantity(item.getQuantity())
                        .unitPrice(item.getUnitPrice())
                        .lineTotal(item.getLineTotal())
                        .returnToStock(item.getReturnToStock())
                        .reason(item.getReason())
                        .build())
                .toList();

        return RefundResponse.builder()
                .id(refund.getId())
                .refundNumber(refund.getRefundNumber())
                .saleId(refund.getSale().getId())
                .customerId(refund.getCustomer() != null ? refund.getCustomer().getId() : null)
                .refundTotal(refund.getRefundTotal())
                .status(refund.getStatus().name())
                .reason(refund.getReason())
                .refundDate(refund.getRefundDate())
                .refundedById(refund.getRefundedBy().getId())
                .refundedByName(refund.getRefundedBy().getName())
                .items(items)
                .build();
    }

    private BigDecimal calculateEffectiveRefundTotal(Sale sale, BigDecimal itemsGrossSubtotal, boolean fullyRefunded) {
        BigDecimal saleTotal = sale.getTotal() == null ? BigDecimal.ZERO : sale.getTotal();
        BigDecimal alreadyRefunded = sale.getRefundedTotal() == null ? BigDecimal.ZERO : sale.getRefundedTotal();
        BigDecimal remainingRefundable = saleTotal.subtract(alreadyRefunded).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        if (fullyRefunded) {
            return remainingRefundable;
        }

        BigDecimal saleSubtotal = sale.getSubtotal() == null ? BigDecimal.ZERO : sale.getSubtotal();
        if (saleSubtotal.compareTo(BigDecimal.ZERO) <= 0) {
            return itemsGrossSubtotal.min(remainingRefundable).setScale(2, RoundingMode.HALF_UP);
        }

        // Pro-rate sale-level tax and discount across refunded items so partial/full refunds align with sale.total.
        BigDecimal proportionalRefund = itemsGrossSubtotal
                .multiply(saleTotal)
                .divide(saleSubtotal, 2, RoundingMode.HALF_UP);
        return proportionalRefund.min(remainingRefundable).setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal calculateNetCashCollected(Sale sale) {
        return sale.getPaymentTransactions().stream()
                .filter(tx -> tx.getPaymentMethod() == PaymentMethod.CASH)
                .map(tx -> tx.getAmount().subtract(tx.getChangeAmount() == null ? BigDecimal.ZERO : tx.getChangeAmount()))
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
    }

    private BigDecimal calculateCashRefundAmount(Sale sale, BigDecimal requestedRefundTotal) {
        BigDecimal normalizedRequest = requestedRefundTotal == null
                ? BigDecimal.ZERO
                : requestedRefundTotal.setScale(2, RoundingMode.HALF_UP);
        if (normalizedRequest.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }

        // We refund cash only up to the cash actually collected from the original sale.
        // This prevents mixed-payment refunds from over-deducting the cash drawer.
        BigDecimal totalCashCollected = calculateNetCashCollected(sale);

        // Sum already-recorded cash refunds for this sale to avoid double cash-out on multiple refunds.
        BigDecimal alreadyRefundedCash = cashMovementRepository.sumByReferenceAndTypes(
                "SALE",
                sale.getId(),
                List.of(com.brownpos.backend.entity.CashMovementType.REFUND, com.brownpos.backend.entity.CashMovementType.REFUND_CASH_OUT)
        );

        BigDecimal remainingCashRefundable = totalCashCollected.subtract(alreadyRefundedCash).setScale(2, RoundingMode.HALF_UP);
        if (remainingCashRefundable.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }
        return normalizedRequest.min(remainingCashRefundable).setScale(2, RoundingMode.HALF_UP);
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

    private Integer nextDailyQueueNumber() {
        LocalDate today = LocalDate.now();
        Integer currentMax = saleRepository.findMaxQueueNumberBetween(
                today.atStartOfDay(),
                today.atTime(LocalTime.MAX)
        );
        return (currentMax == null ? 0 : currentMax) + 1;
    }

    private User verifyManagerPinIfRequired(User actor, String rawPin) {
        if (actor == null || (actor.getRole() != null && actor.getRole().getName() == RoleName.ADMIN)) {
            return null;
        }
        if (!storeSettingService.isManagerPinRequired()) {
            return null;
        }
        if (!StringUtils.hasText(rawPin)) {
            throw new ForbiddenException("Manager PIN is required to approve this action.");
        }
        String trimmedPin = rawPin.trim();
        List<User> adminsWithPin = userRepository.findByRoleNameAndActiveTrueAndPinHashIsNotNull(RoleName.ADMIN);
        for (User admin : adminsWithPin) {
            if (passwordEncoder.matches(trimmedPin, admin.getPinHash())) {
                return admin;
            }
        }
        throw new ForbiddenException("Invalid Manager PIN.");
    }

    private String normalizeOptionalText(String value, int maxLen) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() > maxLen ? trimmed.substring(0, maxLen) : trimmed;
    }

    private record LineItem(
            Product product,
            int quantity,
            String itemNote,
            BigDecimal effectiveUnitPrice,
            String modifiersSummary,
            BigDecimal modifiersPriceDelta
    ) {
    }
}
