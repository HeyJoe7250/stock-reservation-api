package dev.heyjoe.stockreservation.inventory;

import java.util.List;

import dev.heyjoe.stockreservation.common.NotFoundException;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InventoryService {

	private final InventoryRepository inventory;

	InventoryService(InventoryRepository inventory) {
		this.inventory = inventory;
	}

	@Transactional(readOnly = true)
	public List<Inventory> list() {
		return this.inventory.findAll(Sort.by("sku"));
	}

	/** @param text a part of the SKU or the name; an empty text finds everything */
	@Transactional(readOnly = true)
	public Page<Inventory> search(String text, int page, int size) {
		return this.inventory.findBySkuContainingIgnoreCaseOrNameContainingIgnoreCase(text, text,
				PageRequest.of(page, size, Sort.by("sku")));
	}

	@Transactional(readOnly = true)
	public Inventory get(String sku) {
		return this.inventory.findById(sku).orElseThrow(() -> new NotFoundException("Unknown SKU."));
	}

}
