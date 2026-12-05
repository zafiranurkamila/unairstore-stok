package id.unairstore.stok.config;

import id.unairstore.stok.model.AppUser;
import id.unairstore.stok.model.Role;
import id.unairstore.stok.repository.AppUserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/**
 * Membuat akun admin pertama dari environment variable ADMIN_USERNAME & ADMIN_PASSWORD,
 * hanya kalau belum ada user sama sekali. Setelah itu akun staff dibuat lewat menu Staff.
 */
@Component
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminBootstrap.class);

    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.username}")
    private String username;
    @Value("${app.admin.password}")
    private String password;
    @Value("${app.admin.full-name}")
    private String fullName;

    public AdminBootstrap(AppUserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        try {
            createFirstAdmin();
        } catch (Exception e) {
            Throwable root = e;
            while (root.getCause() != null) {
                root = root.getCause();
            }
            // Aplikasi tetap jalan supaya error database bisa dibaca di log dan /api/ping
            log.error("KONEKSI DATABASE GAGAL: {} - cek DB_URL, DB_USER, DB_PASSWORD", root.toString());
        }
    }

    private void createFirstAdmin() {
        if (userRepository.count() > 0) {
            return;
        }
        if (username == null || username.isBlank() || password == null || password.length() < 6) {
            log.warn("Belum ada user. Isi ADMIN_USERNAME dan ADMIN_PASSWORD (min 6 karakter) lalu restart.");
            return;
        }
        AppUser admin = new AppUser();
        admin.setUsername(username.trim().toLowerCase());
        admin.setFullName(fullName);
        admin.setPasswordHash(passwordEncoder.encode(password));
        admin.setRole(Role.ADMIN);
        userRepository.save(admin);
        log.info("Akun admin pertama '{}' berhasil dibuat", admin.getUsername());
    }
}
