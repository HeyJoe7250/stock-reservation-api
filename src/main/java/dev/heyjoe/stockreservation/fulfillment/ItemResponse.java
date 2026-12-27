package dev.heyjoe.stockreservation.fulfillment;

import java.util.List;

import dev.heyjoe.stockreservation.reservation.Reservation;

record ItemResponse(String sku, int quantity) {

	static List<ItemResponse> from(List<Reservation> lines) {
		return lines.stream().map((line) -> new ItemResponse(line.getSku(), line.getQuantity())).toList();
	}

}
