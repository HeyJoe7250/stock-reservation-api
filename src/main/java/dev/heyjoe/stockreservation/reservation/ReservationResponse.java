package dev.heyjoe.stockreservation.reservation;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

import com.fasterxml.jackson.annotation.JsonInclude;
import dev.heyjoe.stockreservation.inventory.InventoryService;
import org.jspecify.annotations.Nullable;

record ReservationResponse(UUID id, String sku, String name, int quantity, ReservationStatus status, Instant createdAt,
		@JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Instant expiresAt,
		@JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Instant releasedAt) {

	static ReservationResponse from(Reservation reservation, InventoryService inventory) {
		return from(List.of(reservation), inventory).getFirst();
	}

	/** One query finds the names of all products. */
	static List<ReservationResponse> from(List<Reservation> reservations, InventoryService inventory) {
		Map<String, String> names = inventory
			.names(reservations.stream().map(Reservation::getSku).collect(Collectors.toSet()));
		return reservations.stream().map((reservation) -> from(reservation, names)).toList();
	}

	/** @param names the name of the product, by its SKU */
	static ReservationResponse from(Reservation reservation, Map<String, String> names) {
		return new ReservationResponse(reservation.getId(), reservation.getSku(), names.get(reservation.getSku()),
				reservation.getQuantity(), reservation.getStatus(), reservation.getCreatedAt(),
				reservation.getExpiresAt(), reservation.getReleasedAt());
	}

}
