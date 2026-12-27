package dev.heyjoe.stockreservation.fulfillment;

import java.util.Collection;
import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.LockModeType;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface FulfillmentOrderRepository extends JpaRepository<FulfillmentOrder, UUID> {

	/**
	 * @param source null for the orders of every system
	 * @param externalOrderId null for every number
	 */
	@Query("""
			SELECT o FROM FulfillmentOrder o
			WHERE o.status IN :statuses
			AND (:source IS NULL OR o.source = :source)
			AND (:externalOrderId IS NULL OR o.externalOrderId = :externalOrderId)
			""")
	Page<FulfillmentOrder> find(Collection<OrderStatus> statuses, String source, String externalOrderId,
			Pageable page);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT o FROM FulfillmentOrder o WHERE o.source = :source AND o.externalOrderId = :externalOrderId")
	Optional<FulfillmentOrder> findByExternalOrderIdForUpdate(String source, String externalOrderId);

	@Lock(LockModeType.PESSIMISTIC_WRITE)
	@Query("SELECT o FROM FulfillmentOrder o WHERE o.id = :id")
	Optional<FulfillmentOrder> findForUpdate(UUID id);

	/**
	 * Makes requests for the same order wait for each other until the transaction ends. A
	 * row lock cannot do this, because a new order has no row yet.
	 */
	@Query(nativeQuery = true,
			value = "SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(:source || ' ' || :externalOrderId, 0))")
	int lockExternalOrderId(String source, String externalOrderId);

}
