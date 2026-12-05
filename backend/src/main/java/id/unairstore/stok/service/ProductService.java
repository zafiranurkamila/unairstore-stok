package id.unairstore.stok.service;

import id.unairstore.stok.dto.Dtos.ProductRequest;
import id.unairstore.stok.dto.Dtos.ProductResponse;
import id.unairstore.stok.exception.ApiException;
import id.unairstore.stok.model.Product;
import id.unairstore.stok.repository.ProductRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final StoreStockService storeStock;

    public ProductService(ProductRepository productRepository, StoreStockService storeStock) {
        this.productRepository = productRepository;
        this.storeStock = storeStock;
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> list(boolean includeInactive, Long storeId) {
        List<Product> products = includeInactive
                ? productRepository.findAllByOrderByActiveDescNameAsc()
                : productRepository.findByActiveTrueOrderByNameAsc();
        if (storeId == null) {
            return products.stream().map(ProductResponse::from).toList();
        }
        // stok di satu toko saja
        Map<Long, int[]> stock = storeStock.stockOf(storeId);
        return products.stream().map(p -> {
            int[] s = stock.getOrDefault(p.getId(), new int[]{0, 0});
            return ProductResponse.from(p, s[0], s[1]);
        }).toList();
    }

    @Transactional(readOnly = true)
    public ProductResponse get(Long id) {
        return ProductResponse.from(find(id));
    }

    @Transactional(readOnly = true)
    public List<String> categories() {
        return productRepository.findCategories();
    }

    /** Barang baru selalu mulai dengan stok 0; stok awal dicatat lewat transaksi MASUK. */
    @Transactional
    public ProductResponse create(ProductRequest req) {
        String sku = normalizeSku(req.sku());
        if (productRepository.existsBySkuIgnoreCase(sku)) {
            throw ApiException.conflict("Kode barang " + sku + " sudah dipakai");
        }
        Product p = new Product();
        checkBarcode(req.barcode(), null);
        apply(p, req, sku);
        return ProductResponse.from(productRepository.save(p));
    }

    @Transactional
    public ProductResponse update(Long id, ProductRequest req) {
        Product p = find(id);
        String sku = normalizeSku(req.sku());
        if (productRepository.existsBySkuIgnoreCaseAndIdNot(sku, id)) {
            throw ApiException.conflict("Kode barang " + sku + " sudah dipakai");
        }
        checkBarcode(req.barcode(), id);
        apply(p, req, sku);
        return ProductResponse.from(p);
    }

    private void checkBarcode(String raw, Long selfId) {
        String b = normalizeBarcode(raw);
        if (b == null) return;
        productRepository.findFirstByBarcode(b)
                .filter(other -> !other.getId().equals(selfId))
                .ifPresent(other -> {
                    throw ApiException.conflict("Barcode " + b + " sudah dipakai " + other.getName());
                });
    }

    @Transactional
    public ProductResponse setActive(Long id, boolean active) {
        Product p = find(id);
        p.setActive(active);
        return ProductResponse.from(p);
    }

    private Product find(Long id) {
        return productRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("Barang tidak ditemukan"));
    }

    private static void apply(Product p, ProductRequest req, String sku) {
        p.setSku(sku);
        p.setName(req.name().trim());
        p.setCategory(req.category().trim());
        p.setPrice(req.price());
        p.setMinStock(req.minStock());
        p.setBarcode(normalizeBarcode(req.barcode()));
    }

    private static String normalizeBarcode(String barcode) {
        if (barcode == null || barcode.isBlank()) return null;
        return barcode.trim();
    }

    private static String normalizeSku(String sku) {
        return sku.trim().toUpperCase();
    }
}
