package com.brownpos.backend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RefundRequest {

    @NotBlank(message = "Refund reason is required.")
    private String reason;

    @NotEmpty(message = "At least one refund item is required.")
    @Valid
    private List<RefundItemRequest> items;

    private String managerPin;
}
