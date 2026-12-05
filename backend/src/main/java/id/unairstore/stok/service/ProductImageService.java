package id.unairstore.stok.service;

import id.unairstore.stok.dto.Dtos.ProductResponse;
import id.unairstore.stok.exception.ApiException;
import id.unairstore.stok.model.Product;
import id.unairstore.stok.repository.ProductRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Menyimpan foto barang hasil upload di tabel product_images (kolom bytea). */
@Service
public class ProductImageService {

    public static final long MAX_BYTES = 2 * 1024 * 1024;
    private static final Set<String> ALLOWED = Set.of("image/jpeg", "image/png", "image/webp");

    public record ImageData(String contentType, byte[] data) {
    }

    private final JdbcTemplate jdbc;
    private final ProductRepository productRepository;

    public ProductImageService(JdbcTemplate jdbc, ProductRepository productRepository) {
        this.jdbc = jdbc;
        this.productRepository = productRepository;
    }

    @Transactional
    public ProductResponse upload(Long productId, MultipartFile file) {
        Product p = productRepository.findById(productId)
                .orElseThrow(() -> ApiException.notFound("Barang tidak ditemukan"));
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Pilih foto terlebih dahulu");
        }
        String type = file.getContentType();
        if (type == null || !ALLOWED.contains(type)) {
            throw ApiException.badRequest("Foto harus berformat JPG, PNG, atau WEBP");
        }
        if (file.getSize() > MAX_BYTES) {
            throw ApiException.badRequest("Ukuran foto terlalu besar (maksimal 2 MB)");
        }
        byte[] data;
        try {
            data = file.getBytes();
        } catch (IOException e) {
            throw ApiException.badRequest("Foto gagal dibaca, coba lagi");
        }
        jdbc.update("""
                insert into product_images (product_id, content_type, data, updated_at)
                values (?, ?, ?, now())
                on conflict (product_id) do update
                set content_type = excluded.content_type, data = excluded.data, updated_at = now()
                """, productId, type, data);
        // ?v= membuat browser mengambil foto baru, bukan versi lama dari cache
        p.setImageUrl("/api/products/" + productId + "/image?v=" + System.currentTimeMillis());
        return ProductResponse.from(p);
    }

    @Transactional(readOnly = true)
    public Optional<ImageData> get(Long productId) {
        List<ImageData> rows = jdbc.query(
                "select content_type, data from product_images where product_id = ?",
                (rs, i) -> new ImageData(rs.getString(1), rs.getBytes(2)), productId);
        return rows.stream().findFirst();
    }
}
