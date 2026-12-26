package dev.heyjoe.stockreservation.reservation;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;

record CreateReservationRequest(
		@NotNull @Pattern(regexp = "[A-Za-z0-9._-]{1,64}",
				message = "must be 1 to 64 letters, digits, dots, underscores or hyphens") String sku,
		@NotNull @Positive Integer quantity) {
}
