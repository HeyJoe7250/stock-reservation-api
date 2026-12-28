package dev.heyjoe.stockreservation.reservation;

import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import dev.heyjoe.stockreservation.common.StrictUuid;
import dev.heyjoe.stockreservation.inventory.InventoryService;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/reservations")
class ReservationController {

	private final ReservationService reservations;

	private final InventoryService inventory;

	ReservationController(ReservationService reservations, InventoryService inventory) {
		this.reservations = reservations;
		this.inventory = inventory;
	}

	@PostMapping
	ResponseEntity<ReservationResponse> create(@AuthenticationPrincipal Jwt user,
			@RequestHeader(name = "Idempotency-Key", required = false) String idempotencyKey,
			@Valid @RequestBody CreateReservationRequest request) {
		// Before reserving, so nothing can fail once the stock is taken.
		Map<String, String> names = this.inventory.names(List.of(request.sku()));
		Reservation reservation = this.reservations.reserve(user.getSubject(), parse(idempotencyKey),
				request.sku(), request.quantity());
		return ResponseEntity.created(URI.create("/reservations/" + reservation.getId()))
			.body(ReservationResponse.from(reservation, names));
	}

	@GetMapping
	List<ReservationResponse> listActive(@AuthenticationPrincipal Jwt user) {
		return ReservationResponse.from(this.reservations.listActive(user.getSubject()), this.inventory);
	}

	@GetMapping("/{id}")
	ReservationResponse get(@AuthenticationPrincipal Jwt user, @PathVariable UUID id) {
		return ReservationResponse.from(this.reservations.get(id, user.getSubject()), this.inventory);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void release(@AuthenticationPrincipal Jwt user, @PathVariable UUID id) {
		this.reservations.release(id, user.getSubject());
	}

	/**
	 * Stricter than Spring, which ignores an empty header and shortens long parts. A client
	 * could be unprotected or share a key without knowing.
	 */
	private static UUID parse(String idempotencyKey) {
		if (idempotencyKey == null) {
			return null;
		}
		return StrictUuid.parse(idempotencyKey)
			.orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Idempotency-Key must be a UUID."));
	}

}
