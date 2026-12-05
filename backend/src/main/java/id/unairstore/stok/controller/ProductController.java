package id.unairstore.stok.controller;

import id.unairstore.stok.dto.Dtos.ProductRequest;
import id.unairstore.stok.dto.Dtos.ProductResponse;
import id.unairstore.stok.service.ProductImageService;
import id.unairstore.stok.service.ProductService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductService productService;
    private final ProductImageService imageService;

    public ProductController(ProductService productService, ProductImageService imageService) {
        this.productService = productService;
        this.imageService = imageService;
    }

    @GetMapping
    public List<ProductResponse> list(@RequestParam(defaultValue = "false") boolean includeInactive,
                                      @RequestParam(required = false) Long storeId) {
        return productService.list(includeInactive, storeId);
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

    /** Upload foto barang (admin). Frontend sudah mengecilkan foto sebelum dikirim. */
    @PostMapping(value = "/{id}/image", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ProductResponse uploadImage(@PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return imageService.upload(id, file);
    }

    /** Foto hasil upload. Terbuka tanpa login supaya bisa dipakai langsung di tag img. */
    @GetMapping("/{id}/image")
    public ResponseEntity<byte[]> image(@PathVariable Long id) {
        return imageService.get(id)
                .map(img -> ResponseEntity.ok()
                        .contentType(MediaType.parseMediaType(img.contentType()))
                        .cacheControl(CacheControl.maxAge(Duration.ofDays(30)).cachePublic())
                        .body(img.data()))
                .orElse(ResponseEntity.notFound().build());
    }

    /** Nonaktifkan/aktifkan barang. Barang tidak dihapus supaya riwayat stoknya tetap ada. */
    @PatchMapping("/{id}/active")
    public ProductResponse setActive(@PathVariable Long id, @RequestBody Map<String, Boolean> body) {
        return productService.setActive(id, Boolean.TRUE.equals(body.get("active")));
    }
}
