package dev.heyjoe.stockreservation.fulfillment;

/** The steps of an order. No step can be skipped, and only an untouched order can be cancelled. */
public enum OrderStatus {

	RESERVED, PICKING, PICKED, PACKED, SHIPPED, CANCELLED;

	boolean canBecome(OrderStatus next) {
		return switch (this) {
			case RESERVED -> next == PICKING || next == CANCELLED;
			case PICKING -> next == PICKED;
			case PICKED -> next == PACKED;
			case PACKED -> next == SHIPPED;
			case SHIPPED, CANCELLED -> false;
		};
	}

}
