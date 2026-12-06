package id.unairstore.stok.service;

import id.unairstore.stok.dto.Dtos.CorrectionResponse;
import id.unairstore.stok.dto.Dtos.MovementDetail;
import id.unairstore.stok.dto.Dtos.MovementRequest;
import id.unairstore.stok.dto.Dtos.MovementResponse;
import id.unairstore.stok.dto.Dtos.PageResponse;
import id.unairstore.stok.dto.Dtos.ResetRequest;
import id.unairstore.stok.dto.Dtos.ResetResponse;
import id.unairstore.stok.dto.Dtos.TransferRequest;
import id.unairstore.stok.exception.ApiException;
import id.unairstore.stok.model.AppUser;
import id.unairstore.stok.model.MovementCorrection;
import id.unairstore.stok.model.MovementType;
import id.unairstore.stok.model.Product;
import id.unairstore.stok.model.StockMovement;
import id.unairstore.stok.model.Store;
import id.unairstore.stok.model.StoreStock;
import id.unairstore.stok.repository.AppUserRepository;
import id.unairstore.stok.repository.MovementCorrectionRepository;
import id.unairstore.stok.repository.ProductRepository;
import id.unairstore.stok.repository.StockMovementRepository;
import id.unairstore.stok.repository.StoreStockRepository;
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
    private final StoreStockService storeStock;
    private final StoreStockRepository storeStockRepository;
    private final ZoneId zone;

    public StockService(ProductRepository productRepository, StockMovementRepository movementRepository,
                        AppUserRepository userRepository, MovementCorrectionRepository correctionRepository,
                        StoreStockService storeStock, StoreStockRepository storeStockRepository,
                        @Value("${app.timezone}") String timezone) {
        this.storeStock = storeStock;
        this.storeStockRepository = storeStockRepository;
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
        Store store = storeStock.resolveStore(req.storeId(), current);
        StoreStock ss = storeStock.lock(req.productId(), store.getId());
        Product p = ss.getProduct();
        if (!p.isActive()) {
            throw ApiException.badRequest("Barang " + p.getName() + " sudah tidak aktif");
        }

        int gudang = ss.getStockGudang();
        int display = ss.getStockDisplay();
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
                case RUSAK_GUDANG, PESANAN -> {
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

        storeStock.setStock(ss, gudang, display);
        StockMovement m = save(p, store, current, req.type(), qty, gudang, display, req.note());
        return MovementResponse.from(m);
    }

    /**
     * Kirim barang dari gudang satu toko ke gudang toko lain.
     * Dicatat dua baris: TRANSFER_KELUAR di toko asal dan TRANSFER_MASUK di toko tujuan.
     */
    @Transactional
    public MovementResponse transfer(TransferRequest req, CurrentUser current) {
        Store from = storeStock.resolveStore(req.fromStoreId(), current);
        Store to = storeStock.find(req.toStoreId());
        if (from.getId().equals(to.getId())) {
            throw ApiException.badRequest("Toko tujuan harus berbeda dengan toko asal");
        }
        if (!to.isActive()) {
            throw ApiException.badRequest("Toko " + to.getName() + " sudah tidak aktif");
        }
        int qty = req.quantity();
        // kunci selalu urut id toko supaya dua transfer berlawanan arah tidak saling menunggu
        boolean fromFirst = from.getId() < to.getId();
        StoreStock first = storeStock.lock(req.productId(), fromFirst ? from.getId() : to.getId());
        StoreStock second = storeStock.lock(req.productId(), fromFirst ? to.getId() : from.getId());
        StoreStock src = fromFirst ? first : second;
        StoreStock dst = fromFirst ? second : first;
        Product p = src.getProduct();
        if (!p.isActive()) {
            throw ApiException.badRequest("Barang " + p.getName() + " sudah tidak aktif");
        }
        requireEnough(src.getStockGudang(), qty, "gudang " + from.getName(), p);

        String extra = req.note() == null || req.note().isBlank() ? "" : ". " + req.note().trim();
        storeStock.setStock(src, src.getStockGudang() - qty, src.getStockDisplay());
        StockMovement out = save(p, from, current, MovementType.TRANSFER_KELUAR, qty,
                src.getStockGudang(), src.getStockDisplay(), "Dikirim ke " + to.getName() + extra);
        storeStock.setStock(dst, dst.getStockGudang() + qty, dst.getStockDisplay());
        save(p, to, current, MovementType.TRANSFER_MASUK, qty,
                dst.getStockGudang(), dst.getStockDisplay(), "Diterima dari " + from.getName() + extra);
        return MovementResponse.from(out);
    }

    private StockMovement save(Product p, Store store, CurrentUser current, MovementType type, int qty,
                               int gudang, int display, String note) {
        StockMovement m = new StockMovement();
        m.setProduct(p);
        m.setStore(store);
        m.setUser(userRepository.getReferenceById(current.id()));
        m.setType(type);
        m.setQuantity(qty);
        m.setGudangAfter(gudang);
        m.setDisplayAfter(display);
        String n = note == null || note.isBlank() ? null : note.trim();
        m.setNote(n != null && n.length() > 255 ? n.substring(0, 255) : n);
        return movementRepository.save(m);
    }

    /**
     * Admin: jadikan stok semua barang di semua toko 0 (gudang dan display).
     * Tidak menghapus riwayat: setiap stok yang berubah dicatat sebagai STOK_OPNAME.
     */
    @Transactional
    public ResetResponse resetAll(ResetRequest req, CurrentUser current) {
        if (!current.isCentralAdmin()) {
            throw ApiException.forbidden("Reset semua stok hanya bisa dilakukan admin pusat");
        }
        if (!"RESET".equals(req.confirm() == null ? "" : req.confirm().trim().toUpperCase())) {
            throw ApiException.badRequest("Ketik RESET untuk konfirmasi");
        }
        String reason = req.reason() == null || req.reason().isBlank() ? null : req.reason().trim();
        String note = "Reset semua stok ke 0" + (reason == null ? "" : ": " + reason);
        java.util.Set<Long> products = new java.util.HashSet<>();
        long units = 0;
        for (StoreStock listed : storeStockRepository.findNonZero()) {
            StoreStock ss = storeStock.lock(listed.getProduct().getId(), listed.getStore().getId());
            int qty = ss.getStockGudang() + ss.getStockDisplay();
            if (qty == 0) continue;
            storeStock.setStock(ss, 0, 0);
            save(ss.getProduct(), ss.getStore(), current, MovementType.STOK_OPNAME, qty, 0, 0, note);
            products.add(ss.getProduct().getId());
            units += qty;
        }
        return new ResetResponse(products.size(), units);
    }

    @Transactional(readOnly = true)
    public MovementDetail detail(Long id) {
        StockMovement m = movementRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Transaksi tidak ditemukan"));
        List<MovementCorrection> corrections = correctionRepository.findByMovement_IdInOrderByCreatedAtDesc(List.of(id));
        MovementResponse original = m.getCorrectsId() == null ? null
                : movementRepository.findById(m.getCorrectsId()).map(MovementResponse::from).orElse(null);
        List<MovementResponse> fixes = movementRepository.findByCorrectsIdOrderByCreatedAtAsc(id).stream()
                .map(MovementResponse::from).toList();
        return new MovementDetail(
                MovementResponse.from(m, corrections.isEmpty() ? null : corrections.get(0)),
                corrections.stream().map(CorrectionResponse::from).toList(),
                original, fixes);
    }

    @Transactional(readOnly = true)
    public PageResponse<MovementResponse> search(Long productId, MovementType type, Long userId, Long storeId,
                                                 LocalDate from, LocalDate to, int page, int size) {
        int safeSize = Math.min(Math.max(size, 1), 200);
        Page<StockMovement> result = movementRepository.findAll(
                filter(productId, type, userId, storeId, from, to),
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
    public List<MovementResponse> export(Long productId, MovementType type, Long userId, Long storeId,
                                         LocalDate from, LocalDate to) {
        return movementRepository.findAll(filter(productId, type, userId, storeId, from, to),
                        Sort.by(Sort.Direction.DESC, "createdAt", "id"))
                .stream().limit(10_000).map(MovementResponse::from).toList();
    }

    private Specification<StockMovement> filter(Long productId, MovementType type, Long userId, Long storeId,
                                                LocalDate from, LocalDate to) {
        return (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            if (productId != null) ps.add(cb.equal(root.get("product").get("id"), productId));
            if (type != null) ps.add(cb.equal(root.get("type"), type));
            if (userId != null) ps.add(cb.equal(root.get("user").get("id"), userId));
            if (storeId != null) ps.add(cb.equal(root.get("store").get("id"), storeId));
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
