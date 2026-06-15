package com.brownpos.backend.service.impl;

import com.brownpos.backend.entity.Product;
import com.brownpos.backend.entity.StatusType;
import com.brownpos.backend.exception.BadRequestException;
import com.brownpos.backend.exception.ResourceNotFoundException;
import com.brownpos.backend.repository.ProductRepository;
import com.brownpos.backend.service.StockService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class StockServiceImpl implements StockService {

    private final ProductRepository productRepository;

    @Override
    public Product getActiveProductForSale(Long productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with ID: " + productId));

        if (product.getStatus() != StatusType.ACTIVE) {
            throw new BadRequestException("Product is not active: " + product.getName());
        }
        return product;
    }

    @Override
    public void ensureStock(Product product, int quantity) {
        if (quantity <= 0) {
            throw new BadRequestException("Quantity must be greater than zero.");
        }
        if (product.getStockQuantity() < quantity) {
            throw new BadRequestException("Not enough stock for product: " + product.getName());
        }
    }

    @Override
    public void decreaseStock(Product product, int quantity) {
        ensureStock(product, quantity);
        product.setStockQuantity(product.getStockQuantity() - quantity);
        productRepository.save(product);
    }

    @Override
    public void increaseStock(Product product, int quantity) {
        if (quantity <= 0) {
            throw new BadRequestException("Quantity must be greater than zero.");
        }
        product.setStockQuantity(product.getStockQuantity() + quantity);
        productRepository.save(product);
    }

    @Override
    public void adjustStock(Product product, int quantityDelta) {
        int next = product.getStockQuantity() + quantityDelta;
        if (next < 0) {
            throw new BadRequestException("Stock adjustment would make inventory negative for product: " + product.getName());
        }
        product.setStockQuantity(next);
        productRepository.save(product);
    }
}
