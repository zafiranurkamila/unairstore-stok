package id.unairstore.stok.security;

import id.unairstore.stok.model.Role;

/** Data user yang sedang login, disimpan di SecurityContext. */
public record CurrentUser(Long id, String username, String fullName, Role role, Long storeId) {

    public boolean isAdmin() {
        return role == Role.ADMIN;
    }
}
