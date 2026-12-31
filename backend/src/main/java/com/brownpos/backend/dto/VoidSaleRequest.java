package com.brownpos.backend.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VoidSaleRequest {

    @NotBlank(message = "Void reason is required.")
    private String reason;

    @Builder.Default
    private Boolean returnStock = true;

    private String managerPin;
}
