package id.unairstore.stok.service;

import id.unairstore.stok.dto.Dtos.MovementResponse;
import id.unairstore.stok.exception.ApiException;
import id.unairstore.stok.model.StockMovement;
import id.unairstore.stok.repository.StockMovementRepository;
import id.unairstore.stok.security.CurrentUser;
import id.unairstore.stok.service.ProductImageService.ImageData;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Bukti foto transaksi (opsional), mis. foto nota/kiriman saat barang masuk. */
@Service
public class MovementPhotoService {

    private static final Set<String> ALLOWED = Set.of("image/jpeg", "image/png", "image/webp");

    private final JdbcTemplate jdbc;
    private final StockMovementRepository movementRepository;

    public MovementPhotoService(JdbcTemplate jdbc, StockMovementRepository movementRepository) {
        this.jdbc = jdbc;
        this.movementRepository = movementRepository;
    }

    @Transactional
    public MovementResponse upload(Long movementId, MultipartFile file, CurrentUser current) {
        StockMovement m = movementRepository.findById(movementId)
                .orElseThrow(() -> ApiException.notFound("Transaksi tidak ditemukan"));
        if (!current.isAdmin() && !m.getUser().getId().equals(current.id())) {
            throw ApiException.forbidden("Kamu hanya bisa mengubah transaksi yang kamu catat sendiri");
        }
        if (file == null || file.isEmpty()) {
            throw ApiException.badRequest("Pilih foto terlebih dahulu");
        }
        String type = file.getContentType();
        if (type == null || !ALLOWED.contains(type)) {
            throw ApiException.badRequest("Foto harus berformat JPG, PNG, atau WEBP");
        }
        if (file.getSize() > ProductImageService.MAX_BYTES) {
            throw ApiException.badRequest("Ukuran foto terlalu besar (maksimal 2 MB)");
        }
        byte[] data;
        try {
            data = file.getBytes();
        } catch (IOException e) {
            throw ApiException.badRequest("Foto gagal dibaca, coba lagi");
        }
        jdbc.update("""
                insert into movement_photos (movement_id, content_type, data)
                values (?, ?, ?)
                on conflict (movement_id) do update
                set content_type = excluded.content_type, data = excluded.data, created_at = now()
                """, movementId, type, data);
        m.setHasPhoto(true);
        return MovementResponse.from(m);
    }

    @Transactional(readOnly = true)
    public Optional<ImageData> get(Long movementId) {
        List<ImageData> rows = jdbc.query(
                "select content_type, data from movement_photos where movement_id = ?",
                (rs, i) -> new ImageData(rs.getString(1), rs.getBytes(2)), movementId);
        return rows.stream().findFirst();
    }
}
