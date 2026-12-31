package com.brownpos.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateUserRequest {

    @NotBlank(message = "Name is required.")
    private String name;

    @NotBlank(message = "Role is required.")
    private String role;

    @NotNull(message = "Active flag is required.")
    private Boolean active;
}
