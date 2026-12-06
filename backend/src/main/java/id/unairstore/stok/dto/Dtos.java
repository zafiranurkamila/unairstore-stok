package id.unairstore.stok.dto;

import id.unairstore.stok.model.AppUser;
import id.unairstore.stok.model.MovementType;
import id.unairstore.stok.model.MovementCorrection;
import id.unairstore.stok.model.Product;
import id.unairstore.stok.model.Role;
import id.unairstore.stok.model.StockMovement;
import id.unairstore.stok.model.Store;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/** Semua objek request/response API dikumpulkan di sini. */
public final class Dtos {

    private Dtos() {
    }

    // ---------- Auth ----------

    public record LoginRequest(
            @NotBlank(message = "Username wajib diisi") String username,
            @NotBlank(message = "Password wajib diisi") String password) {
    }

    public record LoginResponse(String token, UserResponse user) {
    }

    // ---------- User ----------

    public record UserResponse(Long id, String username, String fullName, Role role, boolean active,
                               OffsetDateTime createdAt, Long storeId, String storeName) {
        public static UserResponse from(AppUser u) {
            return new UserResponse(u.getId(), u.getUsername(), u.getFullName(), u.getRole(), u.isActive(),
                    u.getCreatedAt(), u.getStore() == null ? null : u.getStore().getId(),
                    u.getStore() == null ? null : u.getStore().getName());
        }
    }

    // ---------- Store ----------

    /** Stok satu barang di satu lokasi (dipakai untuk "barang ini ada di mana saja"). */
    public record StockLocation(Long productId, Long storeId, String storeName, int stockGudang, int stockDisplay) {
    }

    public record StoreResponse(Long id, String code, String name) {
        public static StoreResponse from(Store s) {
            return new StoreResponse(s.getId(), s.getCode(), s.getName());
        }
    }

    public record CreateUserRequest(
            @NotBlank(message = "Username wajib diisi")
            @Pattern(regexp = "^[a-zA-Z0-9._]{3,50}$",
                    message = "Username 3-50 karakter: huruf, angka, titik, atau underscore")
            String username,
            @NotBlank(message = "Nama lengkap wajib diisi") @Size(max = 100) String fullName,
            @NotBlank(message = "Password wajib diisi")
            @Size(min = 6, max = 72, message = "Password minimal 6 karakter") String password,
            @NotNull(message = "Peran wajib dipilih") Role role,
            /* wajib untuk staff, boleh kosong untuk admin */
            Long storeId) {
    }

    public record UpdateUserRequest(
            @NotBlank(message = "Nama lengkap wajib diisi") @Size(max = 100) String fullName,
            @NotNull(message = "Peran wajib dipilih") Role role,
            @NotNull Boolean active,
            /* kosongkan kalau tidak mengganti password */
            @Size(max = 72) String newPassword,
            Long storeId) {
    }

    public record UpdateProfileRequest(
            @NotBlank(message = "Nama lengkap wajib diisi")
            @Size(max = 100, message = "Nama lengkap maksimal 100 karakter") String fullName) {
    }

    public record ChangePasswordRequest(
            @NotBlank(message = "Password lama wajib diisi") String oldPassword,
            @NotBlank(message = "Password baru wajib diisi")
            @Size(min = 6, max = 72, message = "Password baru minimal 6 karakter") String newPassword) {
    }

    // ---------- Product ----------

    public record ProductRequest(
            @NotBlank(message = "Kode barang (SKU) wajib diisi") @Size(max = 40) String sku,
            @NotBlank(message = "Nama barang wajib diisi") @Size(max = 150) String name,
            @NotBlank(message = "Kategori wajib diisi") @Size(max = 60) String category,
            @NotNull(message = "Harga wajib diisi") @DecimalMin(value = "0", message = "Harga tidak boleh minus")
            BigDecimal price,
            @NotNull(message = "Batas stok minimum wajib diisi") @Min(value = 0, message = "Stok minimum tidak boleh minus")
            Integer minStock,
            @Size(max = 64, message = "Barcode maksimal 64 karakter")
            @Pattern(regexp = "^[!-~]*$", message = "Barcode tidak boleh berisi spasi atau huruf khusus")
            String barcode) {
    }

    public record ProductResponse(Long id, String sku, String name, String category, BigDecimal price,
                                  int minStock, int stockGudang, int stockDisplay, int totalStock,
                                  boolean lowStock, boolean active, String imageUrl, String barcode,
                                  OffsetDateTime updatedAt) {
        /** Stok total semua toko. */
        public static ProductResponse from(Product p) {
            return from(p, p.getStockGudang(), p.getStockDisplay());
        }

        /** Stok di satu toko. */
        public static ProductResponse from(Product p, int gudang, int display) {
            int total = gudang + display;
            return new ProductResponse(p.getId(), p.getSku(), p.getName(), p.getCategory(), p.getPrice(),
                    p.getMinStock(), gudang, display, total,
                    total <= p.getMinStock(), p.isActive(), p.getImageUrl(), p.getBarcode(), p.getUpdatedAt());
        }
    }

    // ---------- Stock movement ----------

    public record MovementRequest(
            @NotNull(message = "Barang wajib dipilih") Long productId,
            @NotNull(message = "Jenis transaksi wajib dipilih") MovementType type,
            /* dipakai semua jenis kecuali STOK_OPNAME */
            @Min(value = 1, message = "Jumlah minimal 1") @Max(value = 100000, message = "Jumlah terlalu besar")
            Integer quantity,
            /* khusus STOK_OPNAME: hasil hitung fisik */
            @Min(value = 0, message = "Stok gudang tidak boleh minus") Integer countGudang,
            @Min(value = 0, message = "Stok display tidak boleh minus") Integer countDisplay,
            @Size(max = 255, message = "Catatan maksimal 255 karakter") String note,
            /* toko tempat transaksi; staff otomatis tokonya sendiri */
            Long storeId) {
    }

    /** Kirim barang dari gudang satu toko ke gudang toko lain. */
    public record TransferRequest(
            @NotNull(message = "Barang wajib dipilih") Long productId,
            Long fromStoreId,
            @NotNull(message = "Toko tujuan wajib dipilih") Long toStoreId,
            @NotNull(message = "Jumlah wajib diisi")
            @Min(value = 1, message = "Jumlah minimal 1") @Max(value = 100000, message = "Jumlah terlalu besar")
            Integer quantity,
            @Size(max = 200, message = "Catatan maksimal 200 karakter") String note) {
    }

    /**
     * correctionStatus: status permintaan koreksi terakhir (PENDING / APPROVED / REJECTED) atau null.
     * correctionNote: alasan admin kalau permintaan koreksinya ditolak.
     */
    public record MovementResponse(Long id, OffsetDateTime createdAt, MovementType type, int quantity,
                                   int gudangAfter, int displayAfter, String note,
                                   Long productId, String productSku, String productName,
                                   String productImageUrl, Long userId, String userName,
                                   boolean corrected, Long correctsId,
                                   String correctionStatus, String correctionNote, boolean hasPhoto,
                                   Long storeId, String storeName) {
        public static MovementResponse from(StockMovement m) {
            return from(m, null);
        }

        public static MovementResponse from(StockMovement m, MovementCorrection last) {
            return new MovementResponse(m.getId(), m.getCreatedAt(), m.getType(), m.getQuantity(),
                    m.getGudangAfter(), m.getDisplayAfter(), m.getNote(),
                    m.getProduct().getId(), m.getProduct().getSku(), m.getProduct().getName(),
                    m.getProduct().getImageUrl(),
                    m.getUser().getId(), m.getUser().getFullName(),
                    m.isCorrected(), m.getCorrectsId(),
                    last == null ? null : last.getStatus().name(),
                    last == null ? null : last.getReviewNote(), m.isHasPhoto(),
                    m.getStore().getId(), m.getStore().getName());
        }
    }

    public record NoteRequest(@Size(max = 255, message = "Catatan maksimal 255 karakter") String note) {
    }

    public record CorrectionRequest(
            @NotNull(message = "Jumlah yang benar wajib diisi")
            @Min(value = 0, message = "Jumlah tidak boleh minus") @Max(value = 100000, message = "Jumlah terlalu besar")
            Integer newQuantity,
            @NotBlank(message = "Alasan koreksi wajib diisi") @Size(max = 200, message = "Alasan maksimal 200 karakter")
            String reason) {
    }

    public record ReviewRequest(@Size(max = 200, message = "Catatan maksimal 200 karakter") String note) {
    }

    /** Rincian satu transaksi: datanya, riwayat koreksinya, dan transaksi yang terkait. */
    public record MovementDetail(MovementResponse movement, List<CorrectionResponse> corrections,
                                 MovementResponse original, List<MovementResponse> fixes) {
    }

    public record CorrectionResponse(Long id, Long movementId, OffsetDateTime movementAt, MovementType type,
                                     int oldQuantity, int newQuantity, String reason, String status,
                                     Long productId, String productSku, String productName, String productImageUrl,
                                     Long requestedById, String requestedByName, String storeName,
                                     String reviewedByName, String reviewNote,
                                     OffsetDateTime createdAt, OffsetDateTime reviewedAt) {
        public static CorrectionResponse from(MovementCorrection c) {
            StockMovement m = c.getMovement();
            return new CorrectionResponse(c.getId(), m.getId(), m.getCreatedAt(), m.getType(),
                    m.getQuantity(), c.getNewQuantity(), c.getReason(), c.getStatus().name(),
                    m.getProduct().getId(), m.getProduct().getSku(), m.getProduct().getName(),
                    m.getProduct().getImageUrl(),
                    c.getRequestedBy().getId(), c.getRequestedBy().getFullName(), m.getStore().getName(),
                    c.getReviewedBy() == null ? null : c.getReviewedBy().getFullName(), c.getReviewNote(),
                    c.getCreatedAt(), c.getReviewedAt());
        }
    }

    public record ResetRequest(
            @NotBlank(message = "Ketik RESET untuk konfirmasi") String confirm,
            @Size(max = 200, message = "Alasan maksimal 200 karakter") String reason) {
    }

    public record ResetResponse(int products, long totalUnits) {
    }

    public record PageResponse<T>(List<T> items, int page, int size, long totalItems, int totalPages) {
    }

    // ---------- Dashboard ----------

    public record DashboardResponse(
            long productCount,
            long totalGudang,
            long totalDisplay,
            BigDecimal stockValue,
            long lowStockCount,
            long movementsToday,
            long soldToday,
            long incomingToday,
            List<ProductResponse> lowStock,
            List<MovementResponse> recentMovements) {
    }
}
