package id.unairstore.stok.controller;

import id.unairstore.stok.repository.ProductRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * Endpoint publik untuk UptimeRobot / cron-job.org (ping tiap 5 menit).
 * - Menjaga server Render tidak tidur.
 * - Ikut membaca database supaya project Supabase tidak di-pause.
 */
@RestController
public class PingController {

    private final ProductRepository productRepository;

    public PingController(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @GetMapping("/api/ping")
    public Map<String, Object> ping() {
        long products = productRepository.count();
        return Map.of("status", "ok", "products", products, "time", OffsetDateTime.now().toString());
    }
}
