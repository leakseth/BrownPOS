package com.brownpos.backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ModifierGroupResponse {

    private Long id;
    private String name;
    private String selectionType;
    private Boolean required;
    private Integer sortOrder;
    private String status;
    private List<Long> categoryIds;
    private List<String> categoryNames;
    private List<ModifierOptionResponse> options;
}
