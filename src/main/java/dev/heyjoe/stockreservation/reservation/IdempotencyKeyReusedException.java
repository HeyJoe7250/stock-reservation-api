package dev.heyjoe.stockreservation.reservation;

public class IdempotencyKeyReusedException extends RuntimeException {

	IdempotencyKeyReusedException() {
		super("This Idempotency-Key was already used for a different reservation.");
	}

}
