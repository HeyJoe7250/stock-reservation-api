package dev.heyjoe.stockreservation.reservation;

import java.net.URI;
import java.util.List;
import java.util.UUID;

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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/reservations")
class ReservationController {

	private final ReservationService reservations;

	ReservationController(ReservationService reservations) {
		this.reservations = reservations;
	}

	@PostMapping
	ResponseEntity<ReservationResponse> create(@AuthenticationPrincipal Jwt user,
			@Valid @RequestBody CreateReservationRequest request) {
		Reservation reservation = this.reservations.reserve(user.getSubject(), request.sku(),
				request.quantity());
		return ResponseEntity.created(URI.create("/reservations/" + reservation.getId()))
			.body(ReservationResponse.from(reservation));
	}

	@GetMapping
	List<ReservationResponse> listActive(@AuthenticationPrincipal Jwt user) {
		return this.reservations.listActive(user.getSubject()).stream().map(ReservationResponse::from).toList();
	}

	@GetMapping("/{id}")
	ReservationResponse get(@AuthenticationPrincipal Jwt user, @PathVariable UUID id) {
		return ReservationResponse.from(this.reservations.get(id, user.getSubject()));
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void release(@AuthenticationPrincipal Jwt user, @PathVariable UUID id) {
		this.reservations.release(id, user.getSubject());
	}

}
