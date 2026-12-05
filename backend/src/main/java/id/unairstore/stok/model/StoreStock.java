package id.unairstore.stok.model;

import jakarta.persistence.*;

/** Stok satu barang di satu toko. */
@Entity
@Table(name = "store_stock")
public class StoreStock {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id", nullable = false)
    private Product product;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "store_id", nullable = false)
    private Store store;

    @Column(name = "stock_gudang", nullable = false)
    private int stockGudang;

    @Column(name = "stock_display", nullable = false)
    private int stockDisplay;

    public Long getId() { return id; }
    public Product getProduct() { return product; }
    public Store getStore() { return store; }
    public int getStockGudang() { return stockGudang; }
    public void setStockGudang(int stockGudang) { this.stockGudang = stockGudang; }
    public int getStockDisplay() { return stockDisplay; }
    public void setStockDisplay(int stockDisplay) { this.stockDisplay = stockDisplay; }
}
