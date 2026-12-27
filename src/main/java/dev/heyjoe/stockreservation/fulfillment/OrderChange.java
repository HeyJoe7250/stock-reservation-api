package dev.heyjoe.stockreservation.fulfillment;

import java.time.Instant;

import jakarta.persistence.Embeddable;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;

/** One line of an order's history. */
@Embeddable
record OrderChange(@Enumerated(EnumType.STRING) OrderStatus status, Instant changedAt, String actor,
		String actorName) {
}
