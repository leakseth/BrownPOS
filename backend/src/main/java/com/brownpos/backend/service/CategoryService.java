package com.brownpos.backend.service;

import com.brownpos.backend.dto.CategoryRequest;
import com.brownpos.backend.dto.CategoryDeleteResponse;
import com.brownpos.backend.dto.CategoryResponse;

import java.util.List;

public interface CategoryService {
    List<CategoryResponse> getAllCategories();

    CategoryResponse getCategoryById(Long id);

    CategoryResponse createCategory(CategoryRequest request);

    CategoryResponse updateCategory(Long id, CategoryRequest request);

    CategoryDeleteResponse deleteCategory(Long id);
}
