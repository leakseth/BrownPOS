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
public class UpdateFulfillmentStatusRequest {

    @NotBlank(message = "Fulfillment status is required.")
    private String fulfillmentStatus;
}
