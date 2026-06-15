package com.brownpos.backend.service;

import com.brownpos.backend.entity.Product;

public interface StockService {
    Product getActiveProductForSale(Long productId);

    void ensureStock(Product product, int quantity);

    void decreaseStock(Product product, int quantity);

    void increaseStock(Product product, int quantity);

    void adjustStock(Product product, int quantityDelta);
}
