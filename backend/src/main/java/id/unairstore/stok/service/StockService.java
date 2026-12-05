package id.unairstore.stok.service;

import id.unairstore.stok.dto.Dtos.MovementRequest;
import id.unairstore.stok.dto.Dtos.MovementResponse;
import id.unairstore.stok.dto.Dtos.PageResponse;
import id.unairstore.stok.dto.Dtos.ResetRequest;
import id.unairstore.stok.dto.Dtos.ResetResponse;
import id.unairstore.stok.exception.ApiException;
import id.unairstore.stok.model.AppUser;
import id.unairstore.stok.model.MovementCorrection;
import id.unairstore.stok.model.MovementType;
import id.unairstore.stok.model.Product;
import id.unairstore.stok.model.StockMovement;
import id.unairstore.stok.repository.AppUserRepository;
import id.unairstore.stok.repository.MovementCorrectionRepository;
import id.unairstore.stok.repository.ProductRepository;
import id.unairstore.stok.repository.StockMovementRepository;
import id.unairstore.stok.security.CurrentUser;
import jakarta.persistence.criteria.Predicate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class StockService {

    private final ProductRepository productRepository;
    private final StockMovementRepository movementRepository;
    private final AppUserRepository userRepository;
    private final MovementCorrectionRepository correctionRepository;
    private final ZoneId zone;

    public StockService(ProductRepository productRepository, StockMovementRepository movementRepository,
                        AppUserRepository userRepository, MovementCorrectionRepository correctionRepository,
                        @Value("${app.timezone}") String timezone) {
        this.productRepository = productRepository;
        this.movementRepository = movementRepository;
        this.userRepository = userRepository;
        this.correctionRepository = correctionRepository;
        this.zone = ZoneId.of(timezone);
    }

    /**
     * Mencatat satu perubahan stok. Baris barang dikunci selama transaksi supaya
     * stok tetap benar walaupun beberapa staff input bersamaan.
     */
    @Transactional
    public MovementResponse record(MovementRequest req, CurrentUser current) {
        Product p = productRepository.findByIdForUpdate(req.productId())
                .orElseThrow(() -> ApiException.notFound("Barang tidak ditemukan"));
        if (!p.isActive()) {
            throw ApiException.badRequest("Barang " + p.getName() + " sudah tidak aktif");
        }

        int gudang = p.getStockGudang();
        int display = p.getStockDisplay();
        int qty;

        if (req.type() == MovementType.STOK_OPNAME) {
            if (!current.isAdmin()) {
                throw ApiException.forbidden("Stok opname hanya bisa dilakukan admin");
            }
            if (req.countGudang() == null || req.countDisplay() == null) {
                throw ApiException.badRequest("Isi hasil hitung stok gudang dan display");
            }
            if (req.note() == null || req.note().isBlank()) {
                throw ApiException.badRequest("Stok opname wajib diberi catatan/alasan");
            }
            // quantity = total selisih (dalam unit) antara catatan sistem dan hitungan fisik
            qty = Math.abs(req.countGudang() - gudang) + Math.abs(req.countDisplay() - display);
            gudang = req.countGudang();
            display = req.countDisplay();
        } else {
            if (req.quantity() == null) {
                throw ApiException.badRequest("Jumlah wajib diisi");
            }
            qty = req.quantity();
            switch (req.type()) {
                case MASUK -> gudang += qty;
                case PINDAH_DISPLAY -> {
                    requireEnough(gudang, qty, "gudang", p);
                    gudang -= qty;
                    display += qty;
                }
                case KEMBALI_GUDANG -> {
                    requireEnough(display, qty, "display", p);
                    display -= qty;
                    gudang += qty;
                }
                case TERJUAL -> {
                    requireEnough(display, qty, "display", p);
                    display -= qty;
                }
                case RUSAK_GUDANG -> {
                    requireEnough(gudang, qty, "gudang", p);
                    gudang -= qty;
                }
                case RUSAK_DISPLAY -> {
                    requireEnough(display, qty, "display", p);
                    display -= qty;
                }
                default -> throw ApiException.badRequest("Jenis transaksi tidak dikenal");
            }
        }

        p.setStockGudang(gudang);
        p.setStockDisplay(display);

        AppUser user = userRepository.getReferenceById(current.id());
        StockMovement m = new StockMovement();
        m.setProduct(p);
        m.setUser(user);
        m.setType(req.type());
        m.setQuantity(qty);
        m.setGudangAfter(gudang);
        m.setDisplayAfter(display);
        m.setNote(req.note() == null || req.note().isBlank() ? null : req.note().trim());
        m = movementRepository.save(m);

        return new MovementResponse(m.getId(), m.getCreatedAt(), m.getType(), m.getQuantity(),
                gudang, display, m.getNote(), p.getId(), p.getSku(), p.getName(),
                p.getImageUrl(), current.id(), current.fullName(), false, null, null, null, false);
    }

    /**
     * Admin: jadikan stok semua barang 0 (gudang dan display).
     * Tidak menghapus riwayat: setiap barang yang berubah dicatat sebagai STOK_OPNAME.
     */
    @Transactional
    public ResetResponse resetAll(ResetRequest req, CurrentUser current) {
        if (!current.isAdmin()) {
            throw ApiException.forbidden("Kamu tidak punya akses untuk aksi ini");
        }
        if (!"RESET".equals(req.confirm() == null ? "" : req.confirm().trim().toUpperCase())) {
            throw ApiException.badRequest("Ketik RESET untuk konfirmasi");
        }
        String reason = req.reason() == null || req.reason().isBlank() ? null : req.reason().trim();
        String note = "Reset semua stok ke 0" + (reason == null ? "" : ": " + reason);
        AppUser user = userRepository.getReferenceById(current.id());
        int changed = 0;
        long units = 0;
        for (Product listed : productRepository.findAll()) {
            if (listed.getStockGudang() == 0 && listed.getStockDisplay() == 0) continue;
            Product p = productRepository.findByIdForUpdate(listed.getId()).orElseThrow();
            int qty = p.getStockGudang() + p.getStockDisplay();
            if (qty == 0) continue;
            p.setStockGudang(0);
            p.setStockDisplay(0);
            StockMovement m = new StockMovement();
            m.setProduct(p);
            m.setUser(user);
            m.setType(MovementType.STOK_OPNAME);
            m.setQuantity(qty);
            m.setGudangAfter(0);
            m.setDisplayAfter(0);
            m.setNote(note.length() > 255 ? note.substring(0, 255) : note);
            movementRepository.save(m);
            changed++;
            units += qty;
        }
        return new ResetResponse(changed, units);
    }

    @Transactional(readOnly = true)
    public PageResponse<MovementResponse> search(Long productId, MovementType type, Long userId,
                                                 LocalDate from, LocalDate to, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 200);
        Page<StockMovement> result = movementRepository.findAll(
                filter(productId, type, userId, from, to),
                PageRequest.of(Math.max(page, 0), safeSize, Sort.by(Sort.Direction.DESC, "createdAt", "id")));
        // status koreksi terakhir tiap baris, diambil sekaligus dalam satu query
        Map<Long, MovementCorrection> last = new HashMap<>();
        List<Long> ids = result.getContent().stream().map(StockMovement::getId).toList();
        if (!ids.isEmpty()) {
            for (MovementCorrection c : correctionRepository.findByMovement_IdInOrderByCreatedAtDesc(ids)) {
                last.putIfAbsent(c.getMovement().getId(), c);
            }
        }
        return new PageResponse<>(result.getContent().stream()
                .map(m -> MovementResponse.from(m, last.get(m.getId()))).toList(),
                result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    /** Untuk export laporan: semua baris sesuai filter (dibatasi 10.000 baris). */
    @Transactional(readOnly = true)
    public List<MovementResponse> export(Long productId, MovementType type, Long userId,
                                         LocalDate from, LocalDate to) {
        return movementRepository.findAll(filter(productId, type, userId, from, to),
                        Sort.by(Sort.Direction.DESC, "createdAt", "id"))
                .stream().limit(10_000).map(MovementResponse::from).toList();
    }

    private Specification<StockMovement> filter(Long productId, MovementType type, Long userId,
                                                LocalDate from, LocalDate to) {
        return (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            if (productId != null) ps.add(cb.equal(root.get("product").get("id"), productId));
            if (type != null) ps.add(cb.equal(root.get("type"), type));
            if (userId != null) ps.add(cb.equal(root.get("user").get("id"), userId));
            if (from != null) {
                ps.add(cb.greaterThanOrEqualTo(root.get("createdAt"), from.atStartOfDay(zone).toOffsetDateTime()));
            }
            if (to != null) {
                ps.add(cb.lessThan(root.get("createdAt"), to.plusDays(1).atStartOfDay(zone).toOffsetDateTime()));
            }
            return cb.and(ps.toArray(new Predicate[0]));
        };
    }

    private static void requireEnough(int available, int qty, String location, Product p) {
        if (qty > available) {
            throw ApiException.badRequest("Stok " + location + " " + p.getName() + " hanya " + available
                    + ", tidak cukup untuk " + qty);
        }
    }
}
