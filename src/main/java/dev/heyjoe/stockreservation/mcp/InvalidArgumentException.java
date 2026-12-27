package dev.heyjoe.stockreservation.mcp;

/** Tells the assistant which argument to correct. */
class InvalidArgumentException extends RuntimeException {

	InvalidArgumentException(String message) {
		super(message);
	}

}
