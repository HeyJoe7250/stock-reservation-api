package dev.heyjoe.stockreservation.fulfillment;

import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface FulfillmentOrderRepository extends JpaRepository<FulfillmentOrder, UUID> {

	Optional<FulfillmentOrder> findByIdAndSource(UUID id, String source);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT o FROM FulfillmentOrder o WHERE o.source = :source AND o.externalOrderId = :externalOrderId")
	Optional<FulfillmentOrder> findByExternalOrderIdForUpdate(String source, String externalOrderId);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT o FROM FulfillmentOrder o WHERE o.id = :id AND o.source = :source")
	Optional<FulfillmentOrder> findForUpdate(UUID id, String source);

	/**
	 * Makes requests for the same order wait for each other until the transaction ends. A
	 * row lock cannot do this, because a new order has no row yet.
	 */
	@Query(nativeQuery = true,
			value = "SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(:source || ' ' || :externalOrderId, 0))")
	int lockExternalOrderId(String source, String externalOrderId);

}
