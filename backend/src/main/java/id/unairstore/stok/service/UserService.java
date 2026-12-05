package id.unairstore.stok.service;

import id.unairstore.stok.dto.Dtos.CreateUserRequest;
import id.unairstore.stok.dto.Dtos.UpdateUserRequest;
import id.unairstore.stok.dto.Dtos.UserResponse;
import id.unairstore.stok.exception.ApiException;
import id.unairstore.stok.model.AppUser;
import id.unairstore.stok.model.Role;
import id.unairstore.stok.repository.AppUserRepository;
import id.unairstore.stok.repository.StockMovementRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class UserService {

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final StockMovementRepository movementRepository;

    public UserService(AppUserRepository userRepository, PasswordEncoder passwordEncoder,
                       StockMovementRepository movementRepository) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.movementRepository = movementRepository;
    }

    /**
     * Hapus akun permanen. Hanya boleh kalau akun belum pernah mencatat stok,
     * supaya riwayat tetap utuh. Akun yang sudah punya catatan cukup dinonaktifkan.
     */
    @Transactional
    public void delete(Long id, Long currentUserId) {
        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("User tidak ditemukan"));
        if (user.getId().equals(currentUserId)) {
            throw ApiException.badRequest("Kamu tidak bisa menghapus akunmu sendiri");
        }
        long records = movementRepository.countByUser_Id(id);
        if (records > 0) {
            throw ApiException.conflict("Akun " + user.getFullName() + " sudah mencatat " + records
                    + " transaksi stok, jadi tidak bisa dihapus agar riwayat tetap lengkap. Nonaktifkan saja akunnya.");
        }
        userRepository.delete(user);
    }

    @Transactional(readOnly = true)
    public List<UserResponse> list() {
        return userRepository.findAllByOrderByActiveDescFullNameAsc().stream().map(UserResponse::from).toList();
    }

    @Transactional
    public UserResponse create(CreateUserRequest req) {
        String username = req.username().trim().toLowerCase();
        if (userRepository.existsByUsernameIgnoreCase(username)) {
            throw ApiException.conflict("Username \"" + username + "\" sudah dipakai");
        }
        AppUser user = new AppUser();
        user.setUsername(username);
        user.setFullName(req.fullName().trim());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setRole(req.role());
        user.setActive(true);
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public UserResponse update(Long id, UpdateUserRequest req, Long currentUserId) {
        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("User tidak ditemukan"));
        boolean self = user.getId().equals(currentUserId);
        if (self && (!req.active() || req.role() != Role.ADMIN)) {
            throw ApiException.badRequest("Kamu tidak bisa menonaktifkan atau menurunkan peran akunmu sendiri");
        }
        user.setFullName(req.fullName().trim());
        user.setRole(req.role());
        user.setActive(req.active());
        if (req.newPassword() != null && !req.newPassword().isBlank()) {
            if (req.newPassword().length() < 6) {
                throw ApiException.badRequest("Password baru minimal 6 karakter");
            }
            user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        }
        return UserResponse.from(user);
    }
}
