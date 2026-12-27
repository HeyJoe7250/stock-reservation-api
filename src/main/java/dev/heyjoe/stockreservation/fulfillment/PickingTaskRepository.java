package dev.heyjoe.stockreservation.fulfillment;

import java.util.Collection;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface PickingTaskRepository extends JpaRepository<PickingTask, UUID> {

	/** Only the ID, so the order can be locked before anything of it is loaded. */
	@Query("SELECT t.order.id FROM PickingTask t WHERE t.id = :id")
	Optional<UUID> findOrderId(UUID id);

	boolean existsByOrderId(UUID orderId);

	@EntityGraph(attributePaths = "order")
	Page<PickingTask> findByOrderStatusIn(Collection<OrderStatus> statuses, Pageable page);

}
