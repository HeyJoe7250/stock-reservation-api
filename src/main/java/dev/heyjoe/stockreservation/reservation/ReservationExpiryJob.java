package dev.heyjoe.stockreservation.reservation;

import java.time.Clock;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Gives back the stock of reservations that were held too long. Each one gets its own
 * short transaction, so customers hardly wait, one failure does not stop the others, and
 * several copies of the service can do this at the same time.
 */
@Component
class ReservationExpiryJob {

	private static final Logger log = LoggerFactory.getLogger(ReservationExpiryJob.class);

	private final ReservationRepository reservations;

	private final ReservationService service;

	private final Clock clock;

	ReservationExpiryJob(ReservationRepository reservations, ReservationService service, Clock clock) {
		this.reservations = reservations;
		this.service = service;
		this.clock = clock;
	}

	@Scheduled(initialDelayString = "${reservations.expiry-check-every}",
			fixedDelayString = "${reservations.expiry-check-every}")
	void expireDueReservations() {
		for (UUID id : this.reservations.findDue(this.clock.instant())) {
			try {
				this.service.expire(id);
			}
			catch (RuntimeException ex) {
				log.error("Could not expire reservation {}. The next check tries again.", id, ex);
			}
		}
	}

}
