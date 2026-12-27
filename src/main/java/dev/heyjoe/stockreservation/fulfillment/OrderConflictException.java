package dev.heyjoe.stockreservation.fulfillment;

public class OrderConflictException extends RuntimeException {

	OrderConflictException(String message) {
		super(message);
	}

}
