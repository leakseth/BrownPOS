package com.brownpos.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ModifierOptionResponse {

    private Long id;
    private String name;
    private BigDecimal priceDelta;
    private Boolean isDefault;
    private Integer sortOrder;
    private String status;
}
