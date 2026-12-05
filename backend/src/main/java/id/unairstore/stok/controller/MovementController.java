package id.unairstore.stok.controller;

import id.unairstore.stok.dto.Dtos.MovementRequest;
import id.unairstore.stok.dto.Dtos.MovementResponse;
import id.unairstore.stok.dto.Dtos.PageResponse;
import id.unairstore.stok.model.MovementType;
import id.unairstore.stok.security.SecurityUtils;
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

    public MovementController(StockService stockService) {
        this.stockService = stockService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MovementResponse record(@Valid @RequestBody MovementRequest req) {
        return stockService.record(req, SecurityUtils.currentUser());
    }

    @GetMapping
    public PageResponse<MovementResponse> search(
            @RequestParam(required = false) Long productId,
            @RequestParam(required = false) MovementType type,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size) {
        return stockService.search(productId, type, userId, from, to, page, size);
    }

    @GetMapping("/export")
    public List<MovementResponse> export(
            @RequestParam(required = false) Long productId,
            @RequestParam(required = false) MovementType type,
            @RequestParam(required = false) Long userId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return stockService.export(productId, type, userId, from, to);
    }
}
