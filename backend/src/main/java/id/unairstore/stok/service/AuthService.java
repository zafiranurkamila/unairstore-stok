package id.unairstore.stok.service;

import id.unairstore.stok.dto.Dtos.ChangePasswordRequest;
import id.unairstore.stok.dto.Dtos.LoginRequest;
import id.unairstore.stok.dto.Dtos.LoginResponse;
import id.unairstore.stok.dto.Dtos.UpdateProfileRequest;
import id.unairstore.stok.dto.Dtos.UserResponse;
import id.unairstore.stok.exception.ApiException;
import id.unairstore.stok.model.AppUser;
import id.unairstore.stok.repository.AppUserRepository;
import id.unairstore.stok.security.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(AppUserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest req) {
        AppUser user = userRepository.findByUsernameIgnoreCase(req.username().trim())
                .filter(u -> passwordEncoder.matches(req.password(), u.getPasswordHash()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Username atau password salah"));
        if (!user.isActive()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Akun ini sudah dinonaktifkan, hubungi admin");
        }
        return new LoginResponse(jwtService.generateToken(user), UserResponse.from(user));
    }

    @Transactional(readOnly = true)
    public UserResponse me(Long userId) {
        return userRepository.findById(userId)
                .map(UserResponse::from)
                .orElseThrow(() -> ApiException.notFound("User tidak ditemukan"));
    }

    @Transactional
    public UserResponse updateProfile(Long userId, UpdateProfileRequest req) {
        AppUser user = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("User tidak ditemukan"));
        user.setFullName(req.fullName().trim());
        return UserResponse.from(user);
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest req) {
        AppUser user = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("User tidak ditemukan"));
        if (!passwordEncoder.matches(req.oldPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("Password lama salah");
        }
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
    }
}
