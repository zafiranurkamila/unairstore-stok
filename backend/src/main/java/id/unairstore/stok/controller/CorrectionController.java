package id.unairstore.stok.controller;

import id.unairstore.stok.dto.Dtos.CorrectionResponse;
import id.unairstore.stok.dto.Dtos.ReviewRequest;
import id.unairstore.stok.security.SecurityUtils;
import id.unairstore.stok.service.CorrectionService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** Admin: daftar permintaan koreksi dari staff, lalu setujui atau tolak. */
@RestController
@RequestMapping("/api/corrections")
public class CorrectionController {

    private final CorrectionService correctionService;

    public CorrectionController(CorrectionService correctionService) {
        this.correctionService = correctionService;
    }

    @GetMapping("/pending")
    public List<CorrectionResponse> pending() {
        return correctionService.pending(SecurityUtils.currentUser());
    }

    /** Koreksi milikku yang sudah disetujui atau ditolak admin. */
    @GetMapping("/mine")
    public List<CorrectionResponse> mine() {
        return correctionService.mine(SecurityUtils.currentUser());
    }

    @GetMapping("/pending/count")
    public Map<String, Long> countPending() {
        return Map.of("count", correctionService.countPending(SecurityUtils.currentUser()));
    }

    @PostMapping("/{id}/approve")
    public CorrectionResponse approve(@PathVariable Long id, @Valid @RequestBody(required = false) ReviewRequest req) {
        return correctionService.approve(id, req == null ? null : req.note(), SecurityUtils.currentUser());
    }

    @PostMapping("/{id}/reject")
    public CorrectionResponse reject(@PathVariable Long id, @Valid @RequestBody(required = false) ReviewRequest req) {
        return correctionService.reject(id, req == null ? null : req.note(), SecurityUtils.currentUser());
    }
}
