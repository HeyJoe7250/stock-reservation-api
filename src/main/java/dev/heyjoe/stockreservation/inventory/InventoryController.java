package dev.heyjoe.stockreservation.inventory;

import dev.heyjoe.stockreservation.common.PageResponse;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/inventory")
class InventoryController {

	private final InventoryService inventory;

	InventoryController(InventoryService inventory) {
		this.inventory = inventory;
	}

	@GetMapping
	PageResponse<InventoryResponse> search(
			@RequestParam(defaultValue = "") @Size(max = InventoryService.MAX_SEARCH) String search,
			@RequestParam(defaultValue = "false") boolean lowStock,
			@RequestParam(defaultValue = "0") @Min(0) @Max(1_000_000) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		return PageResponse.from(this.inventory.search(search, lowStock, page, size), InventoryResponse::from);
	}

	@GetMapping("/{sku}")
	InventoryResponse get(@PathVariable String sku) {
		return InventoryResponse.from(this.inventory.get(sku));
	}

}
