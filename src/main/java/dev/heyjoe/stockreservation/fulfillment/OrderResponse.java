package dev.heyjoe.stockreservation.fulfillment;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

record OrderResponse(UUID id, String externalOrderId, OrderStatus status, Instant createdAt, List<Item> items,
		List<Change> history) {

	static OrderResponse from(OrderDetails details) {
		FulfillmentOrder order = details.order();
		return new OrderResponse(order.getId(), order.getExternalOrderId(), order.getStatus(), order.getCreatedAt(),
				details.lines().stream().map((line) -> new Item(line.getSku(), line.getQuantity())).toList(),
				order.getHistory()
					.stream()
					.map((change) -> new Change(change.status(), change.changedAt(), change.actorName()))
					.toList());
	}

	record Item(String sku, int quantity) {
	}

	record Change(OrderStatus status, Instant at, String by) {
	}

}
