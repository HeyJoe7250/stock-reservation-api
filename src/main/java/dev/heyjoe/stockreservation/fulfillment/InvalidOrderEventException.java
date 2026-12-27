package dev.heyjoe.stockreservation.fulfillment;

/** Trying again cannot help. */
class InvalidOrderEventException extends RuntimeException {

	InvalidOrderEventException(String message, Throwable cause) {
		super(message, cause);
	}

}
