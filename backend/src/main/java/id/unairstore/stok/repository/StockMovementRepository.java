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
    @EntityGraph(attributePaths = {"product", "user"})
    Page<StockMovement> findAll(Specification<StockMovement> spec, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"product", "user"})
    List<StockMovement> findAll(Specification<StockMovement> spec, org.springframework.data.domain.Sort sort);

    @EntityGraph(attributePaths = {"product", "user"})
    List<StockMovement> findTop10ByOrderByCreatedAtDesc();

    long countByCreatedAtGreaterThanEqual(OffsetDateTime from);

    long countByUser_Id(Long userId);

    @Query("select coalesce(sum(m.quantity), 0) from StockMovement m " +
           "where m.type = :type and m.createdAt >= :from")
    long sumQuantityByTypeSince(@Param("type") MovementType type, @Param("from") OffsetDateTime from);
}
