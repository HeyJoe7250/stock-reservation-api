package dev.heyjoe.stockreservation.fulfillment;

import java.util.List;

import dev.heyjoe.stockreservation.reservation.CreateReservationRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

record CreateOrderRequest(
		@NotNull @Pattern(regexp = "[A-Za-z0-9._-]{1,64}",
				message = "must be 1 to 64 letters, digits, dots, underscores or hyphens") String externalOrderId,
		@NotNull @Size(min = 1, max = 100) List<@NotNull @Valid CreateReservationRequest> items) {
}
