package dev.heyjoe.stockreservation.inventory;

import dev.heyjoe.stockreservation.common.NotFoundException;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InventoryService {

	private final InventoryRepository inventory;

	InventoryService(InventoryRepository inventory) {
		this.inventory = inventory;
	}

	@Transactional(readOnly = true)
	public Inventory get(String sku) {
		return this.inventory.findById(sku).orElseThrow(() -> new NotFoundException("Unknown SKU."));
	}

}
