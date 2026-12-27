package dev.heyjoe.stockreservation.fulfillment;

/** One product of an order. */
record ItemResponse(String sku, String name, int quantity) {
}
