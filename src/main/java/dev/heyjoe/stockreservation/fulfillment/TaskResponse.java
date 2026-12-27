package dev.heyjoe.stockreservation.fulfillment;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import org.jspecify.annotations.Nullable;

/**
 * @param createdAt when the order came in
 * @param worker who started it, missing while nobody has
 * @param isMine whether the reader started it. A name alone cannot tell.
 */
record TaskResponse(UUID id, UUID orderId, String externalOrderId, TaskStatus status, Instant createdAt,
		@JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String worker, boolean isMine, List<ItemResponse> items) {

	static TaskResponse from(TaskDetails details, Actor reader) {
		PickingTask task = details.task();
		FulfillmentOrder order = task.getOrder();
		return new TaskResponse(task.getId(), order.getId(), order.getExternalOrderId(),
				TaskStatus.of(order.getStatus()), task.getCreatedAt(), task.getWorkerName(), task.isOf(reader),
				details.items());
	}

}
