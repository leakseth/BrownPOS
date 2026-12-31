package com.brownpos.backend.repository;

import com.brownpos.backend.entity.Product;
import com.brownpos.backend.entity.StatusType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface ProductRepository extends JpaRepository<Product, Long> {
    List<Product> findByNameContainingIgnoreCaseOrSkuContainingIgnoreCase(String nameKeyword, String skuKeyword);

    Optional<Product> findBySku(String sku);

    Optional<Product> findByBarcode(String barcode);

    List<Product> findByStockQuantityLessThanEqual(Integer stockQuantity);

    @Query("""
            SELECT COUNT(p) FROM Product p
            WHERE p.status = com.brownpos.backend.entity.StatusType.ACTIVE
              AND p.stockQuantity <= p.reorderLevel
            """)
    long countLowStockProducts();

    @Query("""
            SELECT p FROM Product p
            WHERE (:keyword IS NULL OR LOWER(p.name) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR LOWER(p.sku) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR LOWER(COALESCE(p.barcode, '')) LIKE LOWER(CONCAT('%', :keyword, '%')))
              AND (:categoryId IS NULL OR p.category.id = :categoryId)
              AND (:status IS NULL OR p.status = :status)
            """)
    Page<Product> findProducts(
            @Param("keyword") String keyword,
            @Param("categoryId") Long categoryId,
            @Param("status") StatusType status,
            Pageable pageable
    );

    long countByStatus(StatusType status);

    boolean existsByCategoryId(Long categoryId);
}
