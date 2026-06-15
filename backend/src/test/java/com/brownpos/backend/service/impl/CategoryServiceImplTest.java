package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.CategoryDeleteResponse;
import com.brownpos.backend.entity.Category;
import com.brownpos.backend.entity.StatusType;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.mapper.CategoryMapper;
import com.brownpos.backend.repository.CategoryRepository;
import com.brownpos.backend.repository.ProductRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CategoryServiceImplTest {

    @Mock
    private CategoryRepository categoryRepository;

    @Mock
    private ProductRepository productRepository;

    @Mock
    private CategoryMapper categoryMapper;

    @InjectMocks
    private CategoryServiceImpl categoryService;

    @Test
    void shouldDeactivateCategoryWhenProductsStillReferenceIt() {
        Category category = Category.builder()
                .id(10L)
                .name("Beverages")
                .status(StatusType.ACTIVE)
                .build();

        when(categoryRepository.findById(10L)).thenReturn(Optional.of(category));
        when(productRepository.existsByCategoryId(10L)).thenReturn(true);

        CategoryDeleteResponse response = categoryService.deleteCategory(10L);

        assertEquals("DEACTIVATED", response.getAction());
        assertEquals("INACTIVE", response.getStatus());
        assertEquals("Category is used by products, so it was deactivated instead of deleted.", response.getMessage());
        verify(categoryRepository).save(category);
        verify(categoryRepository, never()).delete(any(Category.class));
    }

    @Test
    void shouldHardDeleteCategoryWhenNoProductsReferenceIt() {
        Category category = Category.builder()
                .id(11L)
                .name("Accessories")
                .status(StatusType.ACTIVE)
                .build();

        when(categoryRepository.findById(11L)).thenReturn(Optional.of(category));
        when(productRepository.existsByCategoryId(11L)).thenReturn(false);

        CategoryDeleteResponse response = categoryService.deleteCategory(11L);

        assertEquals("DELETED", response.getAction());
        assertEquals("DELETED", response.getStatus());
        assertEquals("Category deleted successfully.", response.getMessage());
        verify(categoryRepository).delete(category);
        verify(categoryRepository, never()).save(any(Category.class));
    }

    @Test
    void shouldThrowNotFoundWhenCategoryDoesNotExist() {
        when(categoryRepository.findById(999L)).thenReturn(Optional.empty());

        assertThrows(ResourceNotFoundException.class, () -> categoryService.deleteCategory(999L));
    }
}
