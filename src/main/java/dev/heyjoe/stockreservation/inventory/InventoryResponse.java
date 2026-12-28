package dev.heyjoe.stockreservation.inventory;

record InventoryResponse(String sku, String name, int totalQuantity, int availableQuantity, boolean lowStock) {

	static InventoryResponse from(Inventory inventory) {
		return new InventoryResponse(inventory.getSku(), inventory.getName(), inventory.getTotalQuantity(),
				inventory.getAvailableQuantity(), inventory.isLow());
	}

}
