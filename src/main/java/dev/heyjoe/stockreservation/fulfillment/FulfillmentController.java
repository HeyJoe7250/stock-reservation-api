package dev.heyjoe.stockreservation.fulfillment;

import java.net.URI;
import java.util.List;
import java.util.SortedMap;
import java.util.TreeMap;
import java.util.UUID;

import dev.heyjoe.stockreservation.common.PageResponse;
import dev.heyjoe.stockreservation.fulfillment.FulfillmentService.Placed;
import dev.heyjoe.stockreservation.reservation.CreateReservationRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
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
	ResponseEntity<OrderResponse> place(JwtAuthenticationToken caller,
			@Valid @RequestBody CreateOrderRequest request) {
		Actor source = Actor.from(caller);
		Placed placed = this.fulfillment.place(source, request.externalOrderId(), quantities(request.items()));
		OrderResponse order = OrderResponse.from(placed.details(), source);
		return placed.isNew()
				? ResponseEntity.created(URI.create("/fulfillment/orders/" + order.id())).body(order)
				: ResponseEntity.ok(order);
	}

	@GetMapping
	PageResponse<OrderResponse> list(JwtAuthenticationToken caller, @RequestParam(required = false) OrderStatus status,
			@RequestParam(defaultValue = "false") boolean newestFirst,
			@RequestParam(defaultValue = "0") @Min(0) @Max(1_000_000) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		Actor reader = Actor.from(caller);
		return PageResponse.from(this.fulfillment.list(status, null, newestFirst, page, size, reader),
				(order) -> OrderResponse.from(order, reader));
	}

	@GetMapping("/{id}")
	OrderResponse get(JwtAuthenticationToken caller, @PathVariable UUID id) {
		Actor actor = Actor.from(caller);
		return OrderResponse.from(this.fulfillment.get(id, actor), actor);
	}

	@PostMapping("/{id}/cancel")
	OrderResponse cancel(JwtAuthenticationToken caller, @PathVariable UUID id) {
		Actor actor = Actor.from(caller);
		return OrderResponse.from(this.fulfillment.cancel(id, actor), actor);
	}

	@PostMapping("/{id}/pack")
	OrderResponse pack(JwtAuthenticationToken caller, @PathVariable UUID id) {
		Actor actor = Actor.from(caller);
		return OrderResponse.from(this.fulfillment.pack(id, actor), actor);
	}

	@PostMapping("/{id}/ship")
	OrderResponse ship(JwtAuthenticationToken caller, @PathVariable UUID id) {
		Actor actor = Actor.from(caller);
		return OrderResponse.from(this.fulfillment.ship(id, actor), actor);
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
