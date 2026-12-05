package id.unairstore.stok.controller;

import id.unairstore.stok.dto.Dtos.ProductRequest;
import id.unairstore.stok.dto.Dtos.ProductResponse;
import id.unairstore.stok.service.ProductService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping
    public List<ProductResponse> list(@RequestParam(defaultValue = "false") boolean includeInactive) {
        return productService.list(includeInactive);
    }

    @GetMapping("/categories")
    public List<String> categories() {
        return productService.categories();
    }

    @GetMapping("/{id}")
    public ProductResponse get(@PathVariable Long id) {
        return productService.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProductResponse create(@Valid @RequestBody ProductRequest req) {
        return productService.create(req);
    }

    @PutMapping("/{id}")
    public ProductResponse update(@PathVariable Long id, @Valid @RequestBody ProductRequest req) {
        return productService.update(id, req);
    }

    /** Nonaktifkan/aktifkan barang. Barang tidak dihapus supaya riwayat stoknya tetap ada. */
    @PatchMapping("/{id}/active")
    public ProductResponse setActive(@PathVariable Long id, @RequestBody Map<String, Boolean> body) {
        return productService.setActive(id, Boolean.TRUE.equals(body.get("active")));
    }
}
