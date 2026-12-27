package dev.heyjoe.stockreservation.reservation;

import java.time.Instant;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;

record ReservationResponse(UUID id, String sku, int quantity, ReservationStatus status, Instant createdAt,
		@JsonInclude(JsonInclude.Include.NON_NULL) Instant expiresAt,
		@JsonInclude(JsonInclude.Include.NON_NULL) Instant releasedAt) {

	static ReservationResponse from(Reservation reservation) {
		return new ReservationResponse(reservation.getId(), reservation.getSku(), reservation.getQuantity(),
				reservation.getStatus(), reservation.getCreatedAt(), reservation.getExpiresAt(),
				reservation.getReleasedAt());
	}

}
