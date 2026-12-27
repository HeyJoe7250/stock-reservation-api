package dev.heyjoe.stockreservation.reservation;

import java.time.Instant;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import org.jspecify.annotations.Nullable;

record ReservationResponse(UUID id, String sku, int quantity, ReservationStatus status, Instant createdAt,
		@JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Instant expiresAt,
		@JsonInclude(JsonInclude.Include.NON_NULL) @Nullable Instant releasedAt) {

	static ReservationResponse from(Reservation reservation) {
		return new ReservationResponse(reservation.getId(), reservation.getSku(), reservation.getQuantity(),
				reservation.getStatus(), reservation.getCreatedAt(), reservation.getExpiresAt(),
				reservation.getReleasedAt());
	}

}
