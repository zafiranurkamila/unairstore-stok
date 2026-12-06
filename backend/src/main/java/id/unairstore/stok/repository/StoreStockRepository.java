package id.unairstore.stok.repository;

import id.unairstore.stok.model.StoreStock;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface StoreStockRepository extends JpaRepository<StoreStock, Long> {

    /** Kunci baris stok barang di satu toko selama transaksi. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from StoreStock s where s.product.id = :productId and s.store.id = :storeId")
    Optional<StoreStock> findForUpdate(@Param("productId") Long productId, @Param("storeId") Long storeId);

    @Query("select s from StoreStock s where s.store.id = :storeId")
    List<StoreStock> findByStore(@Param("storeId") Long storeId);

    @Query("select s from StoreStock s join fetch s.store where s.stockGudang > 0 or s.stockDisplay > 0 " +
           "order by s.store.sortOrder, s.store.name")
    List<StoreStock> findNonZero();
}
