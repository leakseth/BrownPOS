package com.brownpos.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SetPinRequest {

    @NotBlank(message = "Manager PIN is required.")
    @Pattern(regexp = "^\\d{4,6}$", message = "Manager PIN must be 4 to 6 numeric digits.")
    private String pin;
}
