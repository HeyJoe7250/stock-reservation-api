package dev.heyjoe.stockreservation.reservation;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;

/** A product and how many units of it. An order has a list of these. */
public record CreateReservationRequest(
		@NotNull @Pattern(regexp = "[A-Za-z0-9._-]{1,64}",
				message = "must be 1 to 64 letters, digits, dots, underscores or hyphens") String sku,
		@NotNull @Positive Integer quantity) {
}
