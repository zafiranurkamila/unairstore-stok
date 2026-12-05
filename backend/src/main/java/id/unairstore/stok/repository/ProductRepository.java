package id.unairstore.stok.repository;

import id.unairstore.stok.model.Product;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {

    boolean existsBySkuIgnoreCase(String sku);

    boolean existsBySkuIgnoreCaseAndIdNot(String sku, Long id);

    Optional<Product> findFirstByBarcode(String barcode);

    List<Product> findAllByOrderByActiveDescNameAsc();

    List<Product> findByActiveTrueOrderByNameAsc();

    /** Mengunci baris barang supaya dua staff yang input bersamaan tidak membuat stok kacau. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.id = :id")
    Optional<Product> findByIdForUpdate(@Param("id") Long id);

    @Query("select distinct p.category from Product p order by p.category")
    List<String> findCategories();
}
