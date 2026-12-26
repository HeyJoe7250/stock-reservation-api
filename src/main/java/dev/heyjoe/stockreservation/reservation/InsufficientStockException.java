package dev.heyjoe.stockreservation.reservation;

public class InsufficientStockException extends RuntimeException {

	InsufficientStockException() {
		super("Not enough stock available for the requested quantity.");
	}

}
