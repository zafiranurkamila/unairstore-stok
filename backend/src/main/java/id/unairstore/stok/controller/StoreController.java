package id.unairstore.stok.controller;

import id.unairstore.stok.dto.Dtos.StockLocation;
import id.unairstore.stok.dto.Dtos.StoreResponse;
import id.unairstore.stok.service.StoreStockService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/stores")
public class StoreController {

    private final StoreStockService storeStockService;

    public StoreController(StoreStockService storeStockService) {
        this.storeStockService = storeStockService;
    }

    /** Semua lokasi yang masih punya stok, per barang. */
    @GetMapping("/stock")
    public List<StockLocation> stockLocations() {
        return storeStockService.locations();
    }

    @GetMapping
    public List<StoreResponse> list() {
        return storeStockService.activeStores().stream().map(StoreResponse::from).toList();
    }
}
