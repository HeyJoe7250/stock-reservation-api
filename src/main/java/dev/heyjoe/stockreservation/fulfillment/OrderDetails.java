package dev.heyjoe.stockreservation.fulfillment;

import java.util.List;

import dev.heyjoe.stockreservation.reservation.Reservation;

/** An order with its products, sorted by SKU. */
record OrderDetails(FulfillmentOrder order, List<Reservation> lines) {
}
