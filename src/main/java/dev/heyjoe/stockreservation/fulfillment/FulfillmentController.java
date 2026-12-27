package dev.heyjoe.stockreservation.fulfillment;

import java.net.URI;
import java.util.List;
import java.util.SortedMap;
import java.util.TreeMap;
import java.util.UUID;

import dev.heyjoe.stockreservation.fulfillment.FulfillmentService.Placed;
import dev.heyjoe.stockreservation.reservation.CreateReservationRequest;
import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/fulfillment/orders")
class FulfillmentController {

	private final FulfillmentService fulfillment;

	FulfillmentController(FulfillmentService fulfillment) {
		this.fulfillment = fulfillment;
	}

	/** 201 for a new order, 200 when the same order was sent before. */
	@PostMapping
	ResponseEntity<OrderResponse> place(@AuthenticationPrincipal Jwt caller,
			@Valid @RequestBody CreateOrderRequest request) {
		Placed placed = this.fulfillment.place(Actor.from(caller), request.externalOrderId(),
				quantities(request.items()));
		OrderResponse order = OrderResponse.from(placed.details());
		return placed.isNew()
				? ResponseEntity.created(URI.create("/fulfillment/orders/" + order.id())).body(order)
				: ResponseEntity.ok(order);
	}

	@GetMapping("/{id}")
	OrderResponse get(@AuthenticationPrincipal Jwt caller, @PathVariable UUID id) {
		return OrderResponse.from(this.fulfillment.get(id, Actor.from(caller)));
	}

	@PostMapping("/{id}/cancel")
	OrderResponse cancel(@AuthenticationPrincipal Jwt caller, @PathVariable UUID id) {
		return OrderResponse.from(this.fulfillment.cancel(id, Actor.from(caller)));
	}

	private static SortedMap<String, Integer> quantities(List<CreateReservationRequest> items) {
		SortedMap<String, Integer> quantities = new TreeMap<>();
		for (CreateReservationRequest item : items) {
			if (quantities.put(item.sku(), item.quantity()) != null) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Each SKU may appear only once.");
			}
		}
		return quantities;
	}

}
