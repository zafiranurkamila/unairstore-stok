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

@Service
public class DashboardService {

    private final ProductRepository productRepository;
    private final StockMovementRepository movementRepository;
    private final ZoneId zone;

    public DashboardService(ProductRepository productRepository, StockMovementRepository movementRepository,
                            @Value("${app.timezone}") String timezone) {
        this.productRepository = productRepository;
        this.movementRepository = movementRepository;
        this.zone = ZoneId.of(timezone);
    }

    @Transactional(readOnly = true)
    public DashboardResponse summary() {
        List<Product> products = productRepository.findByActiveTrueOrderByNameAsc();
        long gudang = products.stream().mapToLong(Product::getStockGudang).sum();
        long display = products.stream().mapToLong(Product::getStockDisplay).sum();
        BigDecimal value = products.stream()
                .map(p -> p.getPrice().multiply(BigDecimal.valueOf(p.getTotalStock())))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<ProductResponse> lowStock = products.stream()
                .filter(Product::isLowStock)
                .sorted(Comparator.comparingInt(Product::getTotalStock))
                .map(ProductResponse::from)
                .toList();

        OffsetDateTime startOfToday = LocalDate.now(zone).atStartOfDay(zone).toOffsetDateTime();
        List<MovementResponse> recent = movementRepository.findTop10ByOrderByCreatedAtDesc().stream()
                .map(MovementResponse::from).toList();

        return new DashboardResponse(
                products.size(), gudang, display, value, lowStock.size(),
                movementRepository.countByCreatedAtGreaterThanEqual(startOfToday),
                movementRepository.sumQuantityByTypeSince(MovementType.TERJUAL, startOfToday),
                movementRepository.sumQuantityByTypeSince(MovementType.MASUK, startOfToday),
                lowStock.stream().limit(10).toList(),
                recent);
    }
}
