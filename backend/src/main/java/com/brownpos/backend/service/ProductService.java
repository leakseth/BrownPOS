package com.brownpos.backend.service;

import com.brownpos.backend.dto.ProductRequest;
import com.brownpos.backend.dto.ProductResponse;
import com.brownpos.backend.dto.PageResponse;

import java.util.List;

public interface ProductService {
    PageResponse<ProductResponse> getProducts(int page, int size, String keyword, Long categoryId, String status);

    List<ProductResponse> getAllProducts(String keyword);

    ProductResponse getProductById(Long id);

    ProductResponse createProduct(ProductRequest request);

    ProductResponse updateProduct(Long id, ProductRequest request);

    void deleteProduct(Long id);

    List<ProductResponse> getLowStockProducts(Integer threshold);
}
