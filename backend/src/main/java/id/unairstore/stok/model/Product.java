package id.unairstore.stok.model;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Entity
@Table(name = "products")
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
    private String sku;

    @Column(nullable = false, length = 150)
    private String name;

    @Column(nullable = false, length = 60)
    private String category;

    @Column(nullable = false, precision = 12, scale = 0)
    private BigDecimal price = BigDecimal.ZERO;

    @Column(name = "min_stock", nullable = false)
    private int minStock = 5;

    @Column(name = "stock_gudang", nullable = false)
    private int stockGudang;

    @Column(name = "stock_display", nullable = false)
    private int stockDisplay;

    @Column(nullable = false)
    private boolean active = true;

    /** Alamat foto: "/products/SKU.jpg" (bawaan katalog) atau "/api/products/{id}/image?v=..." (hasil upload). */
    @Column(name = "image_url", length = 500)
    private String imageUrl;

    /** Barcode pabrik (EAN/UPC) kalau barangnya sudah punya. Boleh kosong. */
    @Column(unique = true, length = 64)
    private String barcode;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    @PrePersist
    void onCreate() {
        createdAt = OffsetDateTime.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = OffsetDateTime.now();
    }

    public int getTotalStock() {
        return stockGudang + stockDisplay;
    }

    public boolean isLowStock() {
        return getTotalStock() <= minStock;
    }

    public Long getId() { return id; }
    public String getSku() { return sku; }
    public void setSku(String sku) { this.sku = sku; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public BigDecimal getPrice() { return price; }
    public void setPrice(BigDecimal price) { this.price = price; }
    public int getMinStock() { return minStock; }
    public void setMinStock(int minStock) { this.minStock = minStock; }
    public int getStockGudang() { return stockGudang; }
    public void setStockGudang(int stockGudang) { this.stockGudang = stockGudang; }
    public int getStockDisplay() { return stockDisplay; }
    public void setStockDisplay(int stockDisplay) { this.stockDisplay = stockDisplay; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }
    public String getBarcode() { return barcode; }
    public void setBarcode(String barcode) { this.barcode = barcode; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}
