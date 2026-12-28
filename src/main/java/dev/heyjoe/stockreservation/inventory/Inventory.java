package dev.heyjoe.stockreservation.inventory;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;

/**
 * Read-only view of a product's stock. Stock only changes through the atomic updates in
 * {@link InventoryRepository}, never by modifying a loaded entity.
 */
@Entity
public class Inventory {

	/** With this many units or fewer, a product is almost sold out. */
	static final int LOW_STOCK = 2;

	@Id
	private String sku;

	private String name;

	private int totalQuantity;

	private int availableQuantity;

	protected Inventory() {
	}

	public String getSku() {
		return this.sku;
	}

	public String getName() {
		return this.name;
	}

	public int getTotalQuantity() {
		return this.totalQuantity;
	}

	public int getAvailableQuantity() {
		return this.availableQuantity;
	}

	boolean isLow() {
		return this.availableQuantity > 0 && this.availableQuantity <= LOW_STOCK;
	}

}
