package id.unairstore.stok.controller;

import id.unairstore.stok.dto.Dtos.CorrectionRequest;
import id.unairstore.stok.dto.Dtos.CorrectionResponse;
import id.unairstore.stok.dto.Dtos.MovementRequest;
import id.unairstore.stok.dto.Dtos.NoteRequest;
import id.unairstore.stok.dto.Dtos.ResetRequest;
import id.unairstore.stok.dto.Dtos.ResetResponse;
import id.unairstore.stok.dto.Dtos.TransferRequest;
import id.unairstore.stok.dto.Dtos.MovementDetail;
import id.unairstore.stok.dto.Dtos.MovementResponse;
import id.unairstore.stok.dto.Dtos.PageResponse;
import id.unairstore.stok.model.MovementType;
import id.unairstore.stok.security.SecurityUtils;
import id.unairstore.stok.service.CorrectionService;
import id.unairstore.stok.service.MovementPhotoService;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;
import java.time.Duration;
import id.unairstore.stok.service.StockService;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/movements")
public class MovementController {

    private final StockService stockService;
    private final CorrectionService correctionService;
    private final MovementPhotoService photoService;

    public MovementController(StockService stockService, CorrectionService correctionService,
                              MovementPhotoService photoService) {
        this.stockService = stockService;
        this.correctionService = correctionService;
        this.photoService = photoService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MovementResponse record(@Valid @RequestBody MovementRequest req) {
        return stockService.record(req, SecurityUtils.currentUser());
    }

    @PostMapping("/transfer")
    @ResponseStatus(HttpStatus.CREATED)
    public MovementResponse transfer(@Valid @RequestBody TransferRequest req) {
        return stockService.transfer(req, SecurityUtils.currentUser());
    }

    @PostMapping("/reset-all")
    public ResetResponse resetAll(@Valid @RequestBody ResetRequest req) {
        return stockService.resetAll(req, SecurityUtils.currentUser());
    }

    /** Upload bukti foto (opsional) untuk transaksi yang baru dicatat. */
    @PostMapping(value = "/{id}/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public MovementResponse uploadPhoto(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return photoService.upload(id, file, SecurityUtils.currentUser());
    }

    /** Bukti foto hanya bisa dilihat user yang sudah login. */
    @GetMapping("/{id}/photo")
    public ResponseEntity<byte[]> photo(@PathVariable Long id) {
        return photoService.get(id)
                .map(img -> ResponseEntity.ok()
                        .contentType(MediaType.parseMediaType(img.contentType()))
                        .cacheControl(CacheControl.maxAge(Duration.ofDays(7)).cachePrivate())
                        .body(img.data()))
                .orElse(ResponseEntity.notFound().build());
    }

    /** Ubah catatan saja (tidak mengubah stok), boleh langsung tanpa izin admin. */
    @PatchMapping("/{id}/note")
    public MovementResponse updateNote(@PathVariable Long id, @Valid @RequestBody NoteRequest req) {
        return correctionService.updateNote(id, req.note(), SecurityUtils.currentUser());
    }

    /** Ajukan koreksi jumlah / pembatalan. Staff: menunggu izin admin. Admin: langsung diterapkan. */
    @PostMapping("/{id}/corrections")
    @ResponseStatus(HttpStatus.CREATED)
    public CorrectionResponse requestCorrection(@PathVariable Long id, @Valid @RequestBody CorrectionRequest req) {
        return correctionService.request(id, req, SecurityUtils.currentUser());
    }

    /** Rincian satu transaksi, dibuka dari Riwayat atau notifikasi. */
    @GetMapping("/{id:[0-9]+}")
    public MovementDetail detail(@PathVariable Long id) {
        return stockService.detail(id);
    }

    @GetMapping
    public PageResponse<MovementResponse> search(
            @RequestParam(required = false) Long productId,
            @RequestParam(required = false) MovementType type,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) Long storeId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size) {
        return stockService.search(productId, type, userId, storeId, from, to, page, size);
    }

    @GetMapping("/export")
    public List<MovementResponse> export(
            @RequestParam(required = false) Long productId,
            @RequestParam(required = false) MovementType type,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) Long storeId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return stockService.export(productId, type, userId, storeId, from, to);
    }
}
