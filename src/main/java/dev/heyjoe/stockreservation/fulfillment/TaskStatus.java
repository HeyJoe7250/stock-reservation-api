package dev.heyjoe.stockreservation.fulfillment;

import java.util.Set;

/** How far the picking of an order is, as seen from the status of that order. */
public enum TaskStatus {

	PENDING(OrderStatus.RESERVED),

	IN_PROGRESS(OrderStatus.PICKING),

	COMPLETED(OrderStatus.PICKED, OrderStatus.PACKED, OrderStatus.SHIPPED),

	CANCELLED(OrderStatus.CANCELLED);

	private final Set<OrderStatus> orderStatuses;

	TaskStatus(OrderStatus... orderStatuses) {
		this.orderStatuses = Set.of(orderStatuses);
	}

	Set<OrderStatus> orderStatuses() {
		return this.orderStatuses;
	}

	static TaskStatus of(OrderStatus orderStatus) {
		for (TaskStatus status : values()) {
			if (status.orderStatuses.contains(orderStatus)) {
				return status;
			}
		}
		throw new IllegalArgumentException("No task status for " + orderStatus);
	}

}
