package dev.heyjoe.stockreservation.fulfillment;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import org.jspecify.annotations.Nullable;

/** Only the warehouse sees the names of the people who work there. */
record OrderResponse(UUID id, String externalOrderId, OrderStatus status, Instant createdAt, List<ItemResponse> items,
		List<Change> history) {

	static OrderResponse from(OrderDetails details, Actor reader) {
		FulfillmentOrder order = details.order();
		return new OrderResponse(order.getId(), order.getExternalOrderId(), order.getStatus(), order.getCreatedAt(),
				ItemResponse.from(details.lines()),
				order.getHistory()
					.stream()
					.map((change) -> new Change(change.status(), change.changedAt(),
							reader.worksInWarehouse() ? change.actorName() : null))
					.toList());
	}

	record Change(OrderStatus status, Instant at, @JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String by) {
	}

}
