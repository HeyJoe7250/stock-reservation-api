package dev.heyjoe.stockreservation.fulfillment;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import org.jspecify.annotations.Nullable;

/** @param worker who started it, missing while nobody has */
record TaskResponse(UUID id, UUID orderId, TaskStatus status, Instant createdAt,
		@JsonInclude(JsonInclude.Include.NON_NULL) @Nullable String worker, List<ItemResponse> items) {

	static TaskResponse from(TaskDetails details) {
		PickingTask task = details.task();
		FulfillmentOrder order = task.getOrder();
		return new TaskResponse(task.getId(), order.getId(), TaskStatus.of(order.getStatus()), task.getCreatedAt(),
				task.getWorkerName(), ItemResponse.from(details.lines()));
	}

}
