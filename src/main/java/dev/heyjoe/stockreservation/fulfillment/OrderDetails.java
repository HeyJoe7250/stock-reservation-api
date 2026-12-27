package dev.heyjoe.stockreservation.fulfillment;

import java.util.List;

/** An order with its products, sorted by SKU. */
record OrderDetails(FulfillmentOrder order, List<ItemResponse> items) {
}
