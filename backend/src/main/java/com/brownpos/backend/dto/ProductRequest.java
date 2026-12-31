package com.brownpos.backend.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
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
public class ProductRequest {

    @NotBlank(message = "Product name is required.")
    private String name;

    @NotNull(message = "Category ID is required.")
    private Long categoryId;

    @NotNull(message = "Price is required.")
    @DecimalMin(value = "0.0", inclusive = false, message = "Price must be greater than 0.")
    private BigDecimal price;

    @PositiveOrZero(message = "Cost price cannot be negative.")
    private BigDecimal costPrice;

    @NotNull(message = "Stock quantity is required.")
    @PositiveOrZero(message = "Stock quantity cannot be negative.")
    private Integer stockQuantity;

    @PositiveOrZero(message = "Reorder level cannot be negative.")
    private Integer reorderLevel;

    @NotBlank(message = "SKU or barcode is required.")
    private String sku;

    private String barcode;
    private String description;
    private String imageUrl;

    private String status;
}
