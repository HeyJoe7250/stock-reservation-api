package dev.heyjoe.stockreservation.fulfillment;

import java.time.Instant;
import java.util.UUID;

/**
 * Tells other parts of the system that an order changed. It says nothing about people.
 * @param version of this format, so a reader can refuse one it does not know
 * @param sequence counts the changes of one order, starting at 1. Together with the order
 * ID it identifies the event, because the same event can arrive twice.
 */
record OrderEvent(String type, int version, UUID orderId, int sequence, Instant occurredAt) {

	static final String TOPIC = "warehouse.order-events.v1";

	/** Events that could not be handled. */
	static final String DEAD_LETTER_TOPIC = TOPIC + "-dlt";

	static final int VERSION = 1;

	static final String RESERVED = typeOf(OrderStatus.RESERVED);

	static OrderEvent of(UUID orderId, int sequence, OrderStatus status, Instant occurredAt) {
		return new OrderEvent(typeOf(status), VERSION, orderId, sequence, occurredAt);
	}

	private static String typeOf(OrderStatus status) {
		return switch (status) {
			case RESERVED -> "OrderReserved";
			case PICKING -> "OrderPickingStarted";
			case PICKED -> "OrderPicked";
			case PACKED -> "OrderPacked";
			case SHIPPED -> "OrderShipped";
			case CANCELLED -> "OrderCancelled";
		};
	}

}
