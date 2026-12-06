package id.unairstore.stok.repository;

import id.unairstore.stok.model.MovementType;
import id.unairstore.stok.model.StockMovement;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.List;

public interface StockMovementRepository
        extends JpaRepository<StockMovement, Long>, JpaSpecificationExecutor<StockMovement> {

    @Override
    @EntityGraph(attributePaths = {"product", "user", "store"})
    Page<StockMovement> findAll(Specification<StockMovement> spec, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"product", "user", "store"})
    List<StockMovement> findAll(Specification<StockMovement> spec, org.springframework.data.domain.Sort sort);

    @EntityGraph(attributePaths = {"product", "user", "store"})
    List<StockMovement> findTop10ByOrderByCreatedAtDesc();

    @EntityGraph(attributePaths = {"product", "user", "store"})
    List<StockMovement> findTop10ByStore_IdOrderByCreatedAtDesc(Long storeId);

    /** Transaksi koreksi yang memperbaiki transaksi tertentu. */
    @EntityGraph(attributePaths = {"product", "user", "store"})
    List<StockMovement> findByCorrectsIdOrderByCreatedAtAsc(Long correctsId);

    long countByCreatedAtGreaterThanEqual(OffsetDateTime from);

    long countByStore_IdAndCreatedAtGreaterThanEqual(Long storeId, OffsetDateTime from);

    long countByUser_Id(Long userId);

    @Query("select coalesce(sum(m.quantity), 0) from StockMovement m " +
           "where m.type = :type and m.createdAt >= :from")
    long sumQuantityByTypeSince(@Param("type") MovementType type, @Param("from") OffsetDateTime from);

    @Query("select coalesce(sum(m.quantity), 0) from StockMovement m " +
           "where m.type = :type and m.createdAt >= :from and m.store.id = :storeId")
    long sumQuantityByTypeSinceInStore(@Param("type") MovementType type, @Param("from") OffsetDateTime from,
                                       @Param("storeId") Long storeId);
}
