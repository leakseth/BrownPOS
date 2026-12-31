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
public class ModifierGroupRequest {

    @NotBlank(message = "Modifier group name is required.")
    private String name;

    private String selectionType;

    private Boolean required;

    private Integer sortOrder;

    private String status;

    private List<Long> categoryIds;

    @NotEmpty(message = "Modifier group must contain at least one option.")
    @Valid
    private List<ModifierOptionRequest> options;
}
