package dev.heyjoe.stockreservation.fulfillment;

import java.util.List;

/** A picking task with the products to collect, sorted by SKU. */
record TaskDetails(PickingTask task, List<ItemResponse> items) {
}
