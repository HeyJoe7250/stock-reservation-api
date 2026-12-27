package dev.heyjoe.stockreservation.fulfillment;

import java.util.List;

import dev.heyjoe.stockreservation.reservation.Reservation;

/** A picking task with the products to collect, sorted by SKU. */
record TaskDetails(PickingTask task, List<Reservation> lines) {
}
