package dev.heyjoe.stockreservation.reservation;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface ReservationRepository extends JpaRepository<Reservation, UUID> {

	Optional<Reservation> findByIdAndOwnerSubject(UUID id, String ownerSubject);

	Optional<Reservation> findByOwnerSubjectAndIdempotencyKey(String ownerSubject, UUID idempotencyKey);

	List<Reservation> findByOwnerSubjectAndStatusOrderByCreatedAtDesc(String ownerSubject, ReservationStatus status);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT r FROM Reservation r WHERE r.id = :id AND r.ownerSubject = :ownerSubject")
	Optional<Reservation> findForUpdate(UUID id, String ownerSubject);

	/**
	 * Makes requests with the same key wait for each other until the transaction ends. A
	 * row lock cannot do this, because the first request has no row yet.
	 */
	@Query(nativeQuery = true,
			value = "SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(:ownerSubject || ' ' || :idempotencyKey, 0))")
	int lockKey(String ownerSubject, String idempotencyKey);

}
