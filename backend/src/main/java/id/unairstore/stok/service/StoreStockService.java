package id.unairstore.stok.service;

import id.unairstore.stok.exception.ApiException;
import id.unairstore.stok.model.Product;
import id.unairstore.stok.model.Store;
import id.unairstore.stok.model.StoreStock;
import id.unairstore.stok.repository.ProductRepository;
import id.unairstore.stok.repository.StoreRepository;
import id.unairstore.stok.repository.StoreStockRepository;
import id.unairstore.stok.security.CurrentUser;
import org.springframework.jdbc.core.JdbcTemplate;
import id.unairstore.stok.dto.Dtos.StockLocation;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Stok per toko. Kolom stok di tabel products tetap dipakai sebagai total semua toko,
 * dan selalu diperbarui bersamaan lewat setStock() di bawah.
 */
@Service
public class StoreStockService {

    private final StoreStockRepository storeStockRepository;
    private final StoreRepository storeRepository;
    private final ProductRepository productRepository;
    private final JdbcTemplate jdbc;

    public StoreStockService(StoreStockRepository storeStockRepository, StoreRepository storeRepository,
                             ProductRepository productRepository, JdbcTemplate jdbc) {
        this.storeStockRepository = storeStockRepository;
        this.storeRepository = storeRepository;
        this.productRepository = productRepository;
        this.jdbc = jdbc;
    }

    /**
     * Toko yang dipakai untuk transaksi: staff yang ditempatkan di satu toko selalu tokonya sendiri.
     * Admin dan staff semua toko harus memilih tokonya.
     */
    public Store resolveStore(Long requested, CurrentUser current) {
        boolean free = current.isAdmin() || current.storeId() == null;
        Long id = free ? requested : current.storeId();
        if (id == null) {
            throw ApiException.badRequest("Pilih toko terlebih dahulu");
        }
        Store store = storeRepository.findById(id).orElseThrow(() -> ApiException.notFound("Toko tidak ditemukan"));
        if (!store.isActive()) {
            throw ApiException.badRequest("Toko " + store.getName() + " sudah tidak aktif");
        }
        return store;
    }

    public Store find(Long storeId) {
        return storeRepository.findById(storeId).orElseThrow(() -> ApiException.notFound("Toko tidak ditemukan"));
    }

    /** Kunci barang dan stoknya di toko ini (urutan kunci selalu barang dulu supaya tidak deadlock). */
    public StoreStock lock(Long productId, Long storeId) {
        productRepository.findByIdForUpdate(productId)
                .orElseThrow(() -> ApiException.notFound("Barang tidak ditemukan"));
        jdbc.update("insert into store_stock (product_id, store_id) values (?, ?) on conflict (product_id, store_id) do nothing",
                productId, storeId);
        return storeStockRepository.findForUpdate(productId, storeId).orElseThrow();
    }

    /** Ubah stok di toko dan ikut perbarui total di barang. */
    public void setStock(StoreStock s, int gudang, int display) {
        Product p = s.getProduct();
        p.setStockGudang(p.getStockGudang() + (gudang - s.getStockGudang()));
        p.setStockDisplay(p.getStockDisplay() + (display - s.getStockDisplay()));
        s.setStockGudang(gudang);
        s.setStockDisplay(display);
    }

    /** Stok semua barang di satu toko: productId -> {gudang, display}. */
    public Map<Long, int[]> stockOf(Long storeId) {
        Map<Long, int[]> out = new HashMap<>();
        for (StoreStock s : storeStockRepository.findByStore(storeId)) {
            out.put(s.getProduct().getId(), new int[]{s.getStockGudang(), s.getStockDisplay()});
        }
        return out;
    }

    @Transactional(readOnly = true)
    public List<StockLocation> locations() {
        return storeStockRepository.findNonZero().stream()
                .map(s -> new StockLocation(s.getProduct().getId(), s.getStore().getId(), s.getStore().getName(),
                        s.getStockGudang(), s.getStockDisplay()))
                .toList();
    }

    public List<Store> activeStores() {
        return storeRepository.findByActiveTrueOrderBySortOrderAscNameAsc();
    }
}
