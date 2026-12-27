package dev.heyjoe.stockreservation.fulfillment;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

import dev.heyjoe.stockreservation.inventory.Inventory;
import dev.heyjoe.stockreservation.inventory.InventoryRepository;
import dev.heyjoe.stockreservation.reservation.Reservation;
import dev.heyjoe.stockreservation.reservation.ReservationService;

import org.springframework.stereotype.Component;

/** Finds the products of orders, with their names. Used inside the transaction of the caller. */
@Component
class OrderItems {

	private final ReservationService reservations;

	private final InventoryRepository inventory;

	OrderItems(ReservationService reservations, InventoryRepository inventory) {
		this.reservations = reservations;
		this.inventory = inventory;
	}

	/** Sorted by SKU. */
	List<ItemResponse> of(UUID orderId) {
		return of(List.of(orderId)).get(orderId);
	}

	/** All orders at once, so a long list of orders needs only two queries. */
	Map<UUID, List<ItemResponse>> of(Collection<UUID> orderIds) {
		Map<UUID, List<Reservation>> lines = this.reservations.listForOrders(orderIds);
		Map<String, Inventory> products = this.inventory
			.findAllById(lines.values().stream().flatMap(List::stream).map(Reservation::getSku).distinct().toList())
			.stream()
			.collect(Collectors.toMap(Inventory::getSku, Function.identity()));
		return lines.entrySet()
			.stream()
			.collect(Collectors.toMap(Map.Entry::getKey,
					(order) -> order.getValue()
						.stream()
						.map((line) -> new ItemResponse(line.getSku(), products.get(line.getSku()).getName(),
								line.getQuantity()))
						.toList()));
	}

}
