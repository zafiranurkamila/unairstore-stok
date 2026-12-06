package id.unairstore.stok.service;

import id.unairstore.stok.dto.Dtos.CreateUserRequest;
import id.unairstore.stok.dto.Dtos.UpdateUserRequest;
import id.unairstore.stok.dto.Dtos.UserResponse;
import id.unairstore.stok.exception.ApiException;
import id.unairstore.stok.model.AppUser;
import id.unairstore.stok.model.Role;
import id.unairstore.stok.model.Store;
import id.unairstore.stok.repository.AppUserRepository;
import id.unairstore.stok.repository.StockMovementRepository;
import id.unairstore.stok.repository.StoreRepository;
import id.unairstore.stok.security.CurrentUser;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class UserService {

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final StockMovementRepository movementRepository;
    private final StoreRepository storeRepository;

    public UserService(AppUserRepository userRepository, PasswordEncoder passwordEncoder,
                       StockMovementRepository movementRepository, StoreRepository storeRepository) {
        this.storeRepository = storeRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.movementRepository = movementRepository;
    }

    /**
     * Hapus akun permanen. Hanya boleh kalau akun belum pernah mencatat stok,
     * supaya riwayat tetap utuh. Akun yang sudah punya catatan cukup dinonaktifkan.
     */
    @Transactional
    public void delete(Long id, CurrentUser current) {
        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("User tidak ditemukan"));
        requireManage(user, current);
        if (user.getId().equals(current.id())) {
            throw ApiException.badRequest("Kamu tidak bisa menghapus akunmu sendiri");
        }
        long records = movementRepository.countByUser_Id(id);
        if (records > 0) {
            throw ApiException.conflict("Akun " + user.getFullName() + " sudah mencatat " + records
                    + " transaksi stok, jadi tidak bisa dihapus agar riwayat tetap lengkap. Nonaktifkan saja akunnya.");
        }
        userRepository.delete(user);
    }

    /**
     * Toko tempat akun bertugas. Kosong berarti semua toko.
     * Admin toko hanya bisa menempatkan akun di tokonya sendiri.
     */
    private Store storeFor(Long storeId, CurrentUser current) {
        if (!current.isCentralAdmin()) {
            return storeRepository.getReferenceById(current.storeId());
        }
        if (storeId == null) {
            return null;
        }
        return storeRepository.findById(storeId).orElseThrow(() -> ApiException.notFound("Toko tidak ditemukan"));
    }

    /** Admin pusat mengurus semua akun, admin toko hanya akun di tokonya. */
    private static void requireManage(AppUser user, CurrentUser current) {
        if (current.isCentralAdmin()) {
            return;
        }
        Long userStore = user.getStore() == null ? null : user.getStore().getId();
        if (userStore == null || !userStore.equals(current.storeId())) {
            throw ApiException.forbidden("Akun ini bukan di tokomu, hanya admin pusat yang bisa mengubahnya");
        }
    }

    @Transactional(readOnly = true)
    public List<UserResponse> list(CurrentUser current) {
        return userRepository.findAllByOrderByActiveDescFullNameAsc().stream()
                .filter(u -> current.isCentralAdmin()
                        || (u.getStore() != null && u.getStore().getId().equals(current.storeId())))
                .map(UserResponse::from).toList();
    }

    @Transactional
    public UserResponse create(CreateUserRequest req, CurrentUser current) {
        String username = req.username().trim().toLowerCase();
        if (userRepository.existsByUsernameIgnoreCase(username)) {
            throw ApiException.conflict("Username \"" + username + "\" sudah dipakai");
        }
        AppUser user = new AppUser();
        user.setUsername(username);
        user.setFullName(req.fullName().trim());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setRole(req.role());
        user.setStore(storeFor(req.storeId(), current));
        user.setActive(true);
        return UserResponse.from(userRepository.save(user));
    }

    @Transactional
    public UserResponse update(Long id, UpdateUserRequest req, CurrentUser current) {
        AppUser user = userRepository.findById(id)
                .orElseThrow(() -> ApiException.notFound("User tidak ditemukan"));
        requireManage(user, current);
        boolean self = user.getId().equals(current.id());
        if (self && (!req.active() || req.role() != Role.ADMIN)) {
            throw ApiException.badRequest("Kamu tidak bisa menonaktifkan atau menurunkan peran akunmu sendiri");
        }
        user.setFullName(req.fullName().trim());
        user.setRole(req.role());
        // toko akun sendiri tidak diubah lewat sini, supaya admin pusat tidak terkunci di satu toko
        if (!self) {
            user.setStore(storeFor(req.storeId(), current));
        }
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
