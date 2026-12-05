package id.unairstore.stok.controller;

import id.unairstore.stok.repository.ProductRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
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

    private static final Logger log = LoggerFactory.getLogger(PingController.class);

    private final ProductRepository productRepository;

    public PingController(ProductRepository productRepository) {
        this.productRepository = productRepository;
    }

    @GetMapping("/api/ping")
    public ResponseEntity<Map<String, Object>> ping() {
        try {
            long products = productRepository.count();
            return ResponseEntity.ok(Map.of("status", "ok", "products", products,
                    "time", OffsetDateTime.now().toString()));
        } catch (Exception e) {
            log.error("Ping gagal membaca database", e);
            return ResponseEntity.status(503).body(Map.of("status", "database_error",
                    "time", OffsetDateTime.now().toString()));
        }
    }
}
