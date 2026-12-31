package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.ProductRequest;
import com.brownpos.backend.dto.ProductResponse;
import com.brownpos.backend.entity.Category;
import com.brownpos.backend.entity.Product;
import com.brownpos.backend.entity.StatusType;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.mapper.ProductMapper;
import com.brownpos.backend.repository.CategoryRepository;
import com.brownpos.backend.repository.ProductRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ProductServiceImplTest {

    @Mock
    private ProductRepository productRepository;
    @Mock
    private CategoryRepository categoryRepository;

    private ProductServiceImpl productService;
    private Category coffeeCategory;

    @BeforeEach
    void setUp() {
        productService = new ProductServiceImpl(productRepository, categoryRepository, new ProductMapper());
        coffeeCategory = Category.builder().id(1L).name("Coffee").status(StatusType.ACTIVE).build();
    }

    @Test
    void createProductShouldPersistBarcodeDescriptionAndImageUrl() {
        when(productRepository.findBySku("COF-LATTE-01")).thenReturn(Optional.empty());
        when(productRepository.findByBarcode("8850001112223")).thenReturn(Optional.empty());
        when(categoryRepository.findById(1L)).thenReturn(Optional.of(coffeeCategory));
        when(productRepository.save(any(Product.class))).thenAnswer(inv -> {
            Product p = inv.getArgument(0);
            p.setId(42L);
            return p;
        });

        ProductResponse response = productService.createProduct(
                ProductRequest.builder()
                        .name("Iced Latte")
                        .categoryId(1L)
                        .sku("COF-LATTE-01")
                        .barcode("8850001112223")
                        .description("Double shot espresso with cold milk")
                        .imageUrl("https://example.com/latte.jpg")
                        .price(new BigDecimal("3.75"))
                        .stockQuantity(30)
                        .reorderLevel(5)
                        .status("ACTIVE")
                        .build()
        );

        assertEquals(42L, response.getId());
        assertEquals("8850001112223", response.getBarcode());
        assertEquals("Double shot espresso with cold milk", response.getDescription());
        assertEquals("https://example.com/latte.jpg", response.getImageUrl());
    }

    @Test
    void createProductShouldRejectDuplicateBarcode() {
        when(productRepository.findBySku("COF-NEW")).thenReturn(Optional.empty());
        when(productRepository.findByBarcode("8850001112223"))
                .thenReturn(Optional.of(Product.builder().id(99L).sku("COF-OLD").barcode("8850001112223").build()));

        assertThrows(
                BadRequestException.class,
                () -> productService.createProduct(
                        ProductRequest.builder()
                                .name("Duplicate Barcode")
                                .categoryId(1L)
                                .sku("COF-NEW")
                                .barcode("8850001112223")
                                .price(new BigDecimal("3.00"))
                                .stockQuantity(10)
                                .build()
                )
        );
    }
}
