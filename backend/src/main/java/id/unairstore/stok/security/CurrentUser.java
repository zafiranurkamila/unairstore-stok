package id.unairstore.stok.security;

import id.unairstore.stok.model.Role;

/** Data user yang sedang login, disimpan di SecurityContext. */
public record CurrentUser(Long id, String username, String fullName, Role role, Long storeId) {

    public boolean isAdmin() {
        return role == Role.ADMIN;
    }

    /** Admin pusat: admin yang tidak ditempatkan di toko mana pun, mengelola semua toko. */
    public boolean isCentralAdmin() {
        return isAdmin() && storeId == null;
    }

    /** Boleh mengurus data toko ini: admin pusat semua toko, admin toko hanya tokonya. */
    public boolean managesStore(Long id) {
        return isCentralAdmin() || (isAdmin() && storeId != null && storeId.equals(id));
    }
}
