package id.unairstore.stok.controller;

import id.unairstore.stok.dto.Dtos.ChangePasswordRequest;
import id.unairstore.stok.dto.Dtos.LoginRequest;
import id.unairstore.stok.dto.Dtos.LoginResponse;
import id.unairstore.stok.dto.Dtos.UpdateProfileRequest;
import id.unairstore.stok.dto.Dtos.UserResponse;
import id.unairstore.stok.security.SecurityUtils;
import id.unairstore.stok.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest req) {
        return authService.login(req);
    }

    @GetMapping("/me")
    public UserResponse me() {
        return authService.me(SecurityUtils.currentUser().id());
    }

    @PutMapping("/me")
    public UserResponse updateProfile(@Valid @RequestBody UpdateProfileRequest req) {
        return authService.updateProfile(SecurityUtils.currentUser().id(), req);
    }

    @PostMapping("/change-password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody ChangePasswordRequest req) {
        authService.changePassword(SecurityUtils.currentUser().id(), req);
        return ResponseEntity.noContent().build();
    }
}
