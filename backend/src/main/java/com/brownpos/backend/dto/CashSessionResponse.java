package com.brownpos.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CashSessionResponse {

    private Long id;
    private String sessionNumber;
    private Long cashierId;
    private String cashierName;
    private BigDecimal openingAmount;
    private BigDecimal closingAmount;
    private BigDecimal expectedAmount;
    private BigDecimal differenceAmount;
    private String status;
    private LocalDateTime openedAt;
    private LocalDateTime closedAt;
    private String openingNote;
    private String closingNote;
    private List<CashMovementResponse> cashMovements;
}
