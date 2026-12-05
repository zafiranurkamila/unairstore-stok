package id.unairstore.stok.model;

import jakarta.persistence.*;

import java.time.OffsetDateTime;

@Entity
@Table(name = "stock_movements")
public class StockMovement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private AppUser user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "store_id", nullable = false)
    private Store store;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MovementType type;

    @Column(nullable = false)
    private int quantity;

    @Column(name = "gudang_after", nullable = false)
    private int gudangAfter;

    @Column(name = "display_after", nullable = false)
    private int displayAfter;

    @Column(length = 255)
    private String note;

    /** true kalau transaksi ini sudah dikoreksi (ada baris KOREKSI yang menunjuk ke sini). */
    @Column(nullable = false)
    private boolean corrected;

    /** Pada baris KOREKSI: id transaksi yang dikoreksi. */
    @Column(name = "corrects_id")
    private Long correctsId;

    /** Ada bukti foto (disimpan di tabel movement_photos). */
    @Column(name = "has_photo", nullable = false)
    private boolean hasPhoto;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @PrePersist
    void onCreate() {
        createdAt = OffsetDateTime.now();
    }

    public Long getId() { return id; }
    public Product getProduct() { return product; }
    public void setProduct(Product product) { this.product = product; }
    public AppUser getUser() { return user; }
    public void setUser(AppUser user) { this.user = user; }
    public Store getStore() { return store; }
    public void setStore(Store store) { this.store = store; }
    public MovementType getType() { return type; }
    public void setType(MovementType type) { this.type = type; }
    public int getQuantity() { return quantity; }
    public void setQuantity(int quantity) { this.quantity = quantity; }
    public int getGudangAfter() { return gudangAfter; }
    public void setGudangAfter(int gudangAfter) { this.gudangAfter = gudangAfter; }
    public int getDisplayAfter() { return displayAfter; }
    public void setDisplayAfter(int displayAfter) { this.displayAfter = displayAfter; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public boolean isCorrected() { return corrected; }
    public void setCorrected(boolean corrected) { this.corrected = corrected; }
    public Long getCorrectsId() { return correctsId; }
    public void setCorrectsId(Long correctsId) { this.correctsId = correctsId; }
    public boolean isHasPhoto() { return hasPhoto; }
    public void setHasPhoto(boolean hasPhoto) { this.hasPhoto = hasPhoto; }
}
