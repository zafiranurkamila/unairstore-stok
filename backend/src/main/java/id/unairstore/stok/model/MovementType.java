package id.unairstore.stok.model;

/**
 * Jenis perubahan stok.
 * Contoh alur: barang datang 100 (MASUK) -> 50 ditaruh di display (PINDAH_DISPLAY)
 * -> gudang tersisa 50, display 50.
 */
public enum MovementType {
    /** Barang datang dari supplier/produksi, menambah stok gudang. */
    MASUK,
    /** Barang dipindah dari gudang ke display. */
    PINDAH_DISPLAY,
    /** Barang dikembalikan dari display ke gudang. */
    KEMBALI_GUDANG,
    /** Barang terjual, mengurangi stok display. */
    TERJUAL,
    /** Barang rusak/hilang di gudang. */
    RUSAK_GUDANG,
    /** Barang rusak/hilang di display. */
    RUSAK_DISPLAY,
    /** Penyesuaian hasil hitung fisik (khusus admin). */
    STOK_OPNAME,
    /** Perbaikan transaksi yang salah catat, dibuat otomatis setelah disetujui admin. */
    KOREKSI,
    /** Barang dikirim dari gudang toko ini ke toko lain. */
    TRANSFER_KELUAR,
    /** Barang diterima di gudang toko ini dari toko lain. */
    TRANSFER_MASUK,
    /** Barang keluar dari gudang untuk pesanan (mis. pesanan sivitas di gudang pusat). */
    PESANAN
}
