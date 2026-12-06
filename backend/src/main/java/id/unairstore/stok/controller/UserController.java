package id.unairstore.stok.controller;

import id.unairstore.stok.dto.Dtos.CreateUserRequest;
import id.unairstore.stok.dto.Dtos.UpdateUserRequest;
import id.unairstore.stok.dto.Dtos.UserResponse;
import id.unairstore.stok.security.SecurityUtils;
import id.unairstore.stok.service.UserService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Kelola akun staff. Hanya admin (diatur di SecurityConfig). */
@RestController
@RequestMapping("/api/users")
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping
    public List<UserResponse> list() {
        return userService.list(SecurityUtils.currentUser());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse create(@Valid @RequestBody CreateUserRequest req) {
        return userService.create(req, SecurityUtils.currentUser());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        userService.delete(id, SecurityUtils.currentUser());
    }

    @PutMapping("/{id}")
    public UserResponse update(@PathVariable Long id, @Valid @RequestBody UpdateUserRequest req) {
        return userService.update(id, req, SecurityUtils.currentUser());
    }
}
