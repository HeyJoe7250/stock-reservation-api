package dev.heyjoe.stockreservation.inventory;

public record InventoryResponse(String sku, String name, int totalQuantity, int availableQuantity) {

	public static InventoryResponse from(Inventory inventory) {
		return new InventoryResponse(inventory.getSku(), inventory.getName(), inventory.getTotalQuantity(),
				inventory.getAvailableQuantity());
	}

}
