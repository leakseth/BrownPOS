package com.brownpos.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ModifierOptionRequest {

    private Long id;

    @NotBlank(message = "Option name is required.")
    private String name;

    @PositiveOrZero(message = "Price delta cannot be negative.")
    private BigDecimal priceDelta;

    private Boolean isDefault;

    private Integer sortOrder;

    private String status;
}
