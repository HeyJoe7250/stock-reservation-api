package dev.heyjoe.stockreservation.mcp;

/** Tells the assistant which argument to correct. */
public class InvalidArgumentException extends RuntimeException {

	public InvalidArgumentException(String message) {
		super(message);
	}

}
