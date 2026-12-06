package id.unairstore.stok.service;

import id.unairstore.stok.dto.Dtos.CorrectionRequest;
import id.unairstore.stok.dto.Dtos.CorrectionResponse;
import id.unairstore.stok.dto.Dtos.MovementResponse;
import id.unairstore.stok.exception.ApiException;
import id.unairstore.stok.model.AppUser;
import id.unairstore.stok.model.MovementCorrection;
import id.unairstore.stok.model.MovementCorrection.Status;
import id.unairstore.stok.model.MovementType;
import id.unairstore.stok.model.Product;
import id.unairstore.stok.model.StockMovement;
import id.unairstore.stok.model.StoreStock;
import id.unairstore.stok.repository.AppUserRepository;
import id.unairstore.stok.repository.MovementCorrectionRepository;
import id.unairstore.stok.repository.ProductRepository;
import id.unairstore.stok.repository.StockMovementRepository;
import id.unairstore.stok.security.CurrentUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * Koreksi transaksi yang salah catat.
 * - Catatan (keterangan) boleh langsung diubah oleh yang mencatat, karena tidak mengubah stok.
 * - Jumlah atau pembatalan mengubah stok, jadi staff harus minta izin admin dulu.
 *   Admin yang mengoreksi langsung diterapkan.
 * Riwayat lama tidak dihapus: koreksi dicatat sebagai baris baru berjenis KOREKSI.
 */
@Service
public class CorrectionService {

    private final StockMovementRepository movementRepository;
    private final MovementCorrectionRepository correctionRepository;
    private final ProductRepository productRepository;
    private final AppUserRepository userRepository;
    private final StoreStockService storeStock;

    public CorrectionService(StockMovementRepository movementRepository,
                             MovementCorrectionRepository correctionRepository,
                             ProductRepository productRepository, AppUserRepository userRepository,
                             StoreStockService storeStock) {
        this.storeStock = storeStock;
        this.movementRepository = movementRepository;
        this.correctionRepository = correctionRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public MovementResponse updateNote(Long movementId, String note, CurrentUser current) {
        StockMovement m = findMovement(movementId);
        requireOwnerOrAdmin(m, current);
        m.setNote(note == null || note.isBlank() ? null : note.trim());
        return MovementResponse.from(m);
    }

    @Transactional
    public CorrectionResponse request(Long movementId, CorrectionRequest req, CurrentUser current) {
        StockMovement m = findMovement(movementId);
        if (m.getType() == MovementType.STOK_OPNAME || m.getType() == MovementType.KOREKSI
                || m.getType() == MovementType.TRANSFER_KELUAR || m.getType() == MovementType.TRANSFER_MASUK) {
            throw ApiException.badRequest("Stok opname, koreksi, dan kiriman antar toko tidak bisa dikoreksi. Lakukan stok opname kalau perlu.");
        }
        requireOwnerOrAdmin(m, current);
        if (m.isCorrected()) {
            throw ApiException.conflict("Transaksi ini sudah pernah dikoreksi");
        }
        if (correctionRepository.existsByMovement_IdAndStatus(m.getId(), Status.PENDING)) {
            throw ApiException.conflict("Transaksi ini masih menunggu izin admin");
        }
        if (req.newQuantity() == m.getQuantity()) {
            throw ApiException.badRequest("Jumlah baru sama dengan jumlah sebelumnya");
        }

        MovementCorrection c = new MovementCorrection();
        c.setMovement(m);
        c.setRequestedBy(userRepository.getReferenceById(current.id()));
        c.setNewQuantity(req.newQuantity());
        c.setReason(req.reason().trim());
        if (current.managesStore(m.getStore().getId())) {
            // admin toko ini tidak perlu minta izin ke dirinya sendiri
            apply(c, current, null);
        }
        return CorrectionResponse.from(correctionRepository.save(c));
    }

    @Transactional(readOnly = true)
    public List<CorrectionResponse> mine(CurrentUser current) {
        return correctionRepository.findTop10ByRequestedBy_IdAndStatusInOrderByReviewedAtDesc(
                        current.id(), List.of(Status.APPROVED, Status.REJECTED)).stream()
                .map(CorrectionResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<CorrectionResponse> pending(CurrentUser current) {
        requireAdmin(current);
        return correctionRepository.findByStatusOrderByCreatedAtAsc(Status.PENDING).stream()
                .filter(c -> current.managesStore(c.getMovement().getStore().getId()))
                .map(CorrectionResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public long countPending(CurrentUser current) {
        requireAdmin(current);
        if (current.isCentralAdmin()) {
            return correctionRepository.countByStatus(Status.PENDING);
        }
        return correctionRepository.findByStatusOrderByCreatedAtAsc(Status.PENDING).stream()
                .filter(c -> current.managesStore(c.getMovement().getStore().getId())).count();
    }

    @Transactional
    public CorrectionResponse approve(Long id, String note, CurrentUser current) {
        requireAdmin(current);
        MovementCorrection c = findPending(id);
        requireStore(c, current);
        apply(c, current, note);
        return CorrectionResponse.from(c);
    }

    @Transactional
    public CorrectionResponse reject(Long id, String note, CurrentUser current) {
        requireAdmin(current);
        MovementCorrection c = findPending(id);
        requireStore(c, current);
        c.setStatus(Status.REJECTED);
        c.setReviewedBy(userRepository.getReferenceById(current.id()));
        c.setReviewedAt(OffsetDateTime.now());
        c.setReviewNote(note == null || note.isBlank() ? null : note.trim());
        return CorrectionResponse.from(c);
    }

    /** Terapkan koreksi ke stok dan catat baris KOREKSI di riwayat. */
    private void apply(MovementCorrection c, CurrentUser reviewer, String reviewNote) {
        StockMovement m = c.getMovement();
        if (m.isCorrected()) {
            throw ApiException.conflict("Transaksi ini sudah pernah dikoreksi");
        }
        StoreStock ss = storeStock.lock(m.getProduct().getId(), m.getStore().getId());
        Product p = ss.getProduct();

        int[] before = effect(m.getType(), m.getQuantity());
        int[] after = effect(m.getType(), c.getNewQuantity());
        int dg = after[0] - before[0];
        int dd = after[1] - before[1];
        int gudang = ss.getStockGudang() + dg;
        int display = ss.getStockDisplay() + dd;
        if (gudang < 0 || display < 0) {
            boolean g = gudang < 0;
            throw ApiException.badRequest("Koreksi tidak bisa diterapkan: stok " + (g ? "gudang" : "display")
                    + " " + p.getName() + " sekarang tinggal " + (g ? ss.getStockGudang() : ss.getStockDisplay())
                    + ". Cek lagi stoknya atau lakukan stok opname.");
        }
        storeStock.setStock(ss, gudang, display);

        String what = c.getNewQuantity() == 0
                ? label(m.getType()) + " " + m.getQuantity() + " pcs dibatalkan"
                : label(m.getType()) + " " + m.getQuantity() + " jadi " + c.getNewQuantity() + " pcs";
        String note = "Koreksi: " + what + ". Alasan: " + c.getReason()
                + (reviewer.id().equals(c.getRequestedBy().getId()) ? "" : ". Disetujui " + reviewer.fullName());

        StockMovement k = new StockMovement();
        k.setProduct(p);
        k.setStore(m.getStore());
        k.setUser(c.getRequestedBy());
        k.setType(MovementType.KOREKSI);
        k.setQuantity(Math.abs(dg) + Math.abs(dd));
        k.setGudangAfter(gudang);
        k.setDisplayAfter(display);
        k.setCorrectsId(m.getId());
        k.setNote(note.length() > 255 ? note.substring(0, 252) + "..." : note);
        movementRepository.save(k);

        m.setCorrected(true);
        AppUser admin = userRepository.getReferenceById(reviewer.id());
        c.setStatus(Status.APPROVED);
        c.setReviewedBy(admin);
        c.setReviewedAt(OffsetDateTime.now());
        c.setReviewNote(reviewNote == null || reviewNote.isBlank() ? null : reviewNote.trim());
    }

    /** Pengaruh satu transaksi ke stok: {perubahan gudang, perubahan display}. */
    private static int[] effect(MovementType type, int q) {
        return switch (type) {
            case MASUK -> new int[]{q, 0};
            case PINDAH_DISPLAY -> new int[]{-q, q};
            case KEMBALI_GUDANG -> new int[]{q, -q};
            case TERJUAL, RUSAK_DISPLAY -> new int[]{0, -q};
            case RUSAK_GUDANG, PESANAN -> new int[]{-q, 0};
            default -> throw ApiException.badRequest("Jenis transaksi ini tidak bisa dikoreksi");
        };
    }

    private static String label(MovementType type) {
        return switch (type) {
            case MASUK -> "Barang masuk";
            case PINDAH_DISPLAY -> "Pindah ke display";
            case KEMBALI_GUDANG -> "Kembali ke gudang";
            case TERJUAL -> "Terjual";
            case RUSAK_GUDANG -> "Rusak di gudang";
            case RUSAK_DISPLAY -> "Rusak di display";
            case STOK_OPNAME -> "Stok opname";
            case KOREKSI -> "Koreksi";
            case TRANSFER_KELUAR -> "Kirim ke toko lain";
            case TRANSFER_MASUK -> "Terima dari toko lain";
            case PESANAN -> "Pesanan keluar";
        };
    }

    private StockMovement findMovement(Long id) {
        return movementRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Transaksi tidak ditemukan"));
    }

    private MovementCorrection findPending(Long id) {
        MovementCorrection c = correctionRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Permintaan koreksi tidak ditemukan"));
        if (c.getStatus() != Status.PENDING) {
            throw ApiException.conflict("Permintaan koreksi ini sudah diproses");
        }
        return c;
    }

    private static void requireStore(MovementCorrection c, CurrentUser current) {
        if (!current.managesStore(c.getMovement().getStore().getId())) {
            throw ApiException.forbidden("Koreksi ini milik toko lain, hanya admin toko itu atau admin pusat yang bisa memutuskan");
        }
    }

    private static void requireOwnerOrAdmin(StockMovement m, CurrentUser current) {
        if (m.getUser().getId().equals(current.id()) || current.managesStore(m.getStore().getId())) {
            return;
        }
        throw ApiException.forbidden(current.isAdmin()
                ? "Transaksi ini milik toko lain"
                : "Kamu hanya bisa mengubah transaksi yang kamu catat sendiri");
    }

    private static void requireAdmin(CurrentUser current) {
        if (!current.isAdmin()) {
            throw ApiException.forbidden("Kamu tidak punya akses untuk aksi ini");
        }
    }
}
