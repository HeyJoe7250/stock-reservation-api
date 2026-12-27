package dev.heyjoe.stockreservation.reservation;

public class InsufficientStockException extends RuntimeException {

	InsufficientStockException(String sku) {
		super("Not enough stock of %s for the requested quantity.".formatted(sku));
	}

}
