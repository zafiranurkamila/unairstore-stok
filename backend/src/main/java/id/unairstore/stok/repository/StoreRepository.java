package id.unairstore.stok.repository;

import id.unairstore.stok.model.Store;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StoreRepository extends JpaRepository<Store, Long> {

    List<Store> findByActiveTrueOrderBySortOrderAscNameAsc();
}
