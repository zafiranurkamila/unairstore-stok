package id.unairstore.stok.service;

import id.unairstore.stok.dto.Dtos.DashboardResponse;
import id.unairstore.stok.dto.Dtos.MovementResponse;
import id.unairstore.stok.dto.Dtos.ProductResponse;
import id.unairstore.stok.model.MovementType;
import id.unairstore.stok.model.Product;
import id.unairstore.stok.repository.ProductRepository;
import id.unairstore.stok.repository.StockMovementRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

@Service
public class DashboardService {

    private final ProductRepository productRepository;
    private final StockMovementRepository movementRepository;
    private final StoreStockService storeStock;
    private final ZoneId zone;

    public DashboardService(ProductRepository productRepository, StockMovementRepository movementRepository,
                            StoreStockService storeStock, @Value("${app.timezone}") String timezone) {
        this.storeStock = storeStock;
        this.productRepository = productRepository;
        this.movementRepository = movementRepository;
        this.zone = ZoneId.of(timezone);
    }

    @Transactional(readOnly = true)
    /** Ringkasan satu toko, atau semua toko kalau storeId kosong. */
    public DashboardResponse summary(Long storeId) {
        Map<Long, int[]> stock = storeId == null ? null : storeStock.stockOf(storeId);
        List<ProductResponse> products = productRepository.findByActiveTrueOrderByNameAsc().stream()
                .map(p -> {
                    if (stock == null) return ProductResponse.from(p);
                    int[] s = stock.getOrDefault(p.getId(), new int[]{0, 0});
                    return ProductResponse.from(p, s[0], s[1]);
                }).toList();
        long gudang = products.stream().mapToLong(ProductResponse::stockGudang).sum();
        long display = products.stream().mapToLong(ProductResponse::stockDisplay).sum();
        BigDecimal value = products.stream()
                .map(p -> p.price().multiply(BigDecimal.valueOf(p.totalStock())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<ProductResponse> lowStock = products.stream()
                .filter(ProductResponse::lowStock)
                .sorted(Comparator.comparingInt(ProductResponse::totalStock))
                .toList();

        OffsetDateTime startOfToday = LocalDate.now(zone).atStartOfDay(zone).toOffsetDateTime();
        List<MovementResponse> recent = (storeId == null
                ? movementRepository.findTop10ByOrderByCreatedAtDesc()
                : movementRepository.findTop10ByStore_IdOrderByCreatedAtDesc(storeId)).stream()
                .map(MovementResponse::from).toList();

        return new DashboardResponse(
                products.size(), gudang, display, value, lowStock.size(),
                storeId == null
                        ? movementRepository.countByCreatedAtGreaterThanEqual(startOfToday)
                        : movementRepository.countByStore_IdAndCreatedAtGreaterThanEqual(storeId, startOfToday),
                storeId == null
                        ? movementRepository.sumQuantityByTypeSince(MovementType.TERJUAL, startOfToday)
                        : movementRepository.sumQuantityByTypeSinceInStore(MovementType.TERJUAL, startOfToday, storeId),
                storeId == null
                        ? movementRepository.sumQuantityByTypeSince(MovementType.MASUK, startOfToday)
                        : movementRepository.sumQuantityByTypeSinceInStore(MovementType.MASUK, startOfToday, storeId),
                lowStock.stream().limit(10).toList(),
                recent);
    }
}
