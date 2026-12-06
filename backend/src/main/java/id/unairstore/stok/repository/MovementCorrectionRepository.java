package id.unairstore.stok.repository;

import id.unairstore.stok.model.MovementCorrection;
import id.unairstore.stok.model.MovementCorrection.Status;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;

public interface MovementCorrectionRepository extends JpaRepository<MovementCorrection, Long> {

    @EntityGraph(attributePaths = {"movement", "movement.product", "movement.user", "movement.store", "requestedBy", "reviewedBy"})
    List<MovementCorrection> findByStatusOrderByCreatedAtAsc(Status status);

    /** Status koreksi terakhir untuk beberapa transaksi sekaligus (dipakai di halaman Riwayat). */
    List<MovementCorrection> findByMovement_IdInOrderByCreatedAtDesc(Collection<Long> movementIds);

    boolean existsByMovement_IdAndStatus(Long movementId, Status status);

    long countByStatus(Status status);

    /** Koreksi milik satu staff yang sudah diputuskan admin, terbaru dulu (untuk notifikasi). */
    @EntityGraph(attributePaths = {"movement", "movement.product", "movement.user", "movement.store", "requestedBy", "reviewedBy"})
    List<MovementCorrection> findTop10ByRequestedBy_IdAndStatusInOrderByReviewedAtDesc(Long userId, Collection<Status> statuses);
}
