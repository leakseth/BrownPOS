package com.brownpos.backend.service.impl;

import com.brownpos.backend.dto.ProductRequest;
import com.brownpos.backend.dto.ProductResponse;
import com.brownpos.backend.dto.PageResponse;
import com.brownpos.backend.entity.Category;
import com.brownpos.backend.entity.Product;
import com.brownpos.backend.entity.StatusType;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.mapper.ProductMapper;
import com.brownpos.backend.repository.CategoryRepository;
import com.brownpos.backend.repository.ProductRepository;
import com.brownpos.backend.service.ProductService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ProductServiceImpl implements ProductService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final ProductMapper productMapper;

    @Override
    public PageResponse<ProductResponse> getProducts(int page, int size, String keyword, Long categoryId, String status) {
        StatusType statusType = resolveStatusNullable(status);
        String normalizedKeyword = StringUtils.hasText(keyword) ? keyword.trim() : null;

        Page<Product> result = productRepository.findProducts(
                normalizedKeyword,
                categoryId,
                statusType,
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdDate"))
        );

        Page<ProductResponse> mapped = result.map(productMapper::toResponse);
        return PageResponse.from(mapped);
    }

    @Override
    public List<ProductResponse> getAllProducts(String keyword) {
        List<Product> products;
        if (StringUtils.hasText(keyword)) {
            products = productRepository.findByNameContainingIgnoreCaseOrSkuContainingIgnoreCase(keyword.trim(), keyword.trim());
        } else {
            products = productRepository.findAll();
        }
        return products.stream().map(productMapper::toResponse).toList();
    }

    @Override
    public ProductResponse getProductById(Long id) {
        Product product = findProduct(id);
        return productMapper.toResponse(product);
    }

    @Override
    @Transactional
    public ProductResponse createProduct(ProductRequest request) {
        productRepository.findBySku(request.getSku().trim())
                .ifPresent(product -> {
                    throw new BadRequestException("SKU already exists.");
                });
        validateUniqueBarcode(request.getBarcode(), null);

        Category category = findCategory(request.getCategoryId());
        Product product = buildProductFromRequest(new Product(), request, category);
        return productMapper.toResponse(productRepository.save(product));
    }

    @Override
    @Transactional
    public ProductResponse updateProduct(Long id, ProductRequest request) {
        Product product = findProduct(id);

        if (!product.getSku().equals(request.getSku().trim())) {
            productRepository.findBySku(request.getSku().trim())
                    .ifPresent(existing -> {
                        throw new BadRequestException("SKU already exists.");
                    });
        }
        validateUniqueBarcode(request.getBarcode(), id);

        Category category = findCategory(request.getCategoryId());
        Product updated = buildProductFromRequest(product, request, category);
        return productMapper.toResponse(productRepository.save(updated));
    }

    @Override
    @Transactional
    public void deleteProduct(Long id) {
        Product product = findProduct(id);
        productRepository.delete(product);
    }

    @Override
    public List<ProductResponse> getLowStockProducts(Integer threshold) {
        int value = (threshold == null || threshold < 0) ? 5 : threshold;
        return productRepository.findByStockQuantityLessThanEqual(value)
                .stream()
                .map(productMapper::toResponse)
                .toList();
    }

    private Product buildProductFromRequest(Product product, ProductRequest request, Category category) {
        product.setName(request.getName().trim());
        product.setCategory(category);
        product.setPrice(request.getPrice());
        product.setCostPrice(request.getCostPrice());
        product.setStockQuantity(request.getStockQuantity());
        product.setReorderLevel(request.getReorderLevel() == null ? 5 : request.getReorderLevel());
        product.setSku(request.getSku().trim());
        product.setBarcode(normalizeOptionalText(request.getBarcode()));
        product.setDescription(normalizeOptionalText(request.getDescription()));
        product.setImageUrl(normalizeOptionalText(request.getImageUrl()));
        product.setStatus(resolveStatus(request.getStatus()));
        return product;
    }

    private void validateUniqueBarcode(String rawBarcode, Long currentProductId) {
        String normalized = normalizeOptionalText(rawBarcode);
        if (normalized == null) {
            return;
        }
        productRepository.findByBarcode(normalized)
                .filter(existing -> currentProductId == null || !existing.getId().equals(currentProductId))
                .ifPresent(existing -> {
                    throw new BadRequestException("Barcode already exists.");
                });
    }

    private String normalizeOptionalText(String value) {
        if (!StringUtils.hasText(value)) {
            return null;
        }
        return value.trim();
    }

    private Product findProduct(Long id) {
        return productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with ID: " + id));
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

    private StatusType resolveStatusNullable(String statusValue) {
        if (!StringUtils.hasText(statusValue)) {
            return null;
        }
        return resolveStatus(statusValue);
    }
}
