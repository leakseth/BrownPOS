package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.CategoryRequest;
import com.brownpos.backend.dto.CategoryDeleteResponse;
import com.brownpos.backend.dto.CategoryResponse;
import com.brownpos.backend.entity.Category;
import com.brownpos.backend.entity.StatusType;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.mapper.CategoryMapper;
import com.brownpos.backend.repository.CategoryRepository;
import com.brownpos.backend.repository.ProductRepository;
import com.brownpos.backend.service.CategoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CategoryServiceImpl implements CategoryService {

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final CategoryMapper categoryMapper;

    @Override
    public List<CategoryResponse> getAllCategories() {
        return categoryRepository.findAll()
                .stream()
                .map(categoryMapper::toResponse)
                .toList();
    }

    @Override
    public CategoryResponse getCategoryById(Long id) {
        Category category = findCategory(id);
        return categoryMapper.toResponse(category);
    }

    @Override
    @Transactional
    public CategoryResponse createCategory(CategoryRequest request) {
        categoryRepository.findByNameIgnoreCase(request.getName().trim())
                .ifPresent(c -> {
                    throw new BadRequestException("Category name already exists.");
                });

        Category category = new Category();
        category.setName(request.getName().trim());
        category.setDescription(request.getDescription());
        category.setStatus(resolveStatus(request.getStatus()));

        return categoryMapper.toResponse(categoryRepository.save(category));
    }

    @Override
    @Transactional
    public CategoryResponse updateCategory(Long id, CategoryRequest request) {
        Category category = findCategory(id);

        if (StringUtils.hasText(request.getName())
                && !category.getName().equalsIgnoreCase(request.getName().trim())) {
            categoryRepository.findByNameIgnoreCase(request.getName().trim())
                    .ifPresent(existing -> {
                        throw new BadRequestException("Category name already exists.");
                    });
            category.setName(request.getName().trim());
        }

        category.setDescription(request.getDescription());
        category.setStatus(resolveStatus(request.getStatus()));

        return categoryMapper.toResponse(categoryRepository.save(category));
    }

    @Override
    @Transactional
    public CategoryDeleteResponse deleteCategory(Long id) {
        Category category = findCategory(id);
        if (productRepository.existsByCategoryId(category.getId())) {
            category.setStatus(StatusType.INACTIVE);
            categoryRepository.save(category);
            return CategoryDeleteResponse.builder()
                    .categoryId(category.getId())
                    .action("DEACTIVATED")
                    .status(category.getStatus().name())
                    .message("Category is used by products, so it was deactivated instead of deleted.")
                    .build();
        }

        categoryRepository.delete(category);
        return CategoryDeleteResponse.builder()
                .categoryId(id)
                .action("DELETED")
                .status("DELETED")
                .message("Category deleted successfully.")
                .build();
    }

    private Category findCategory(Long id) {
        return categoryRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Category not found with ID: " + id));
    }

    private StatusType resolveStatus(String statusValue) {
        if (!StringUtils.hasText(statusValue)) {
            return StatusType.ACTIVE;
        }
        try {
            return StatusType.valueOf(statusValue.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new BadRequestException("Status must be ACTIVE or INACTIVE.");
        }
    }
}
