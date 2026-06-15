package com.brownpos.backend.mapper;

import com.brownpos.backend.dto.CategoryResponse;
import com.brownpos.backend.entity.Category;
import org.springframework.stereotype.Component;

@Component
public class CategoryMapper {

    public CategoryResponse toResponse(Category category) {
        return CategoryResponse.builder()
                .id(category.getId())
                .name(category.getName())
                .description(category.getDescription())
                .status(category.getStatus().name())
                .createdDate(category.getCreatedDate())
                .build();
    }
}
