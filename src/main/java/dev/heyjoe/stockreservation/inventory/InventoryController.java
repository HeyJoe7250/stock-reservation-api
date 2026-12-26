package dev.heyjoe.stockreservation.inventory;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/inventory")
class InventoryController {

	private final InventoryService inventory;

	InventoryController(InventoryService inventory) {
		this.inventory = inventory;
	}

	@GetMapping
	List<InventoryResponse> list() {
		return this.inventory.list().stream().map(InventoryResponse::from).toList();
	}

	@GetMapping("/{sku}")
	InventoryResponse get(@PathVariable String sku) {
		return InventoryResponse.from(this.inventory.get(sku));
	}

}
