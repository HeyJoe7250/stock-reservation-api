package dev.heyjoe.stockreservation.reservation;

public enum ReservationStatus {

	ACTIVE, RELEASED, EXPIRED,

	/** The order was shipped, so the units are gone. */
	CONSUMED

}
