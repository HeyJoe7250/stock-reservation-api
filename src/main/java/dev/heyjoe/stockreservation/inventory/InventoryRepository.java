package dev.heyjoe.stockreservation.inventory;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface InventoryRepository extends JpaRepository<Inventory, String> {

	Page<Inventory> findBySkuContainingIgnoreCaseOrNameContainingIgnoreCase(String sku, String name, Pageable page);

	/**
	 * Checks and deducts stock in one statement. Competing transactions queue on the row
	 * lock, and PostgreSQL re-evaluates the condition against the latest committed row.
	 * @return 1 if the stock was deducted, 0 if the SKU is unknown or has too little stock
	 */
	@Modifying
	@Query(nativeQuery = true, value = """
			UPDATE inventory
			SET available_quantity = available_quantity - :quantity
			WHERE sku = :sku AND available_quantity >= :quantity
			""")
	int deductIfAvailable(String sku, int quantity);

	/**
	 * Deliberately not {@code clearAutomatically}: that would detach the reservation
	 * being released in the same transaction.
	 */
	@Modifying
	@Query(nativeQuery = true, value = """
			UPDATE inventory
			SET available_quantity = available_quantity + :quantity
			WHERE sku = :sku
			""")
	int restore(String sku, int quantity);

	/** Reserved units leave the warehouse. They were not available any more, so only the total changes. */
	@Modifying
	@Query(nativeQuery = true, value = """
			UPDATE inventory
			SET total_quantity = total_quantity - :quantity
			WHERE sku = :sku
			""")
	int removeReserved(String sku, int quantity);

}
