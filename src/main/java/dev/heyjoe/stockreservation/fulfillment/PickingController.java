package dev.heyjoe.stockreservation.fulfillment;

import java.util.UUID;

import dev.heyjoe.stockreservation.common.PageResponse;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/picking/tasks")
class PickingController {

	private final PickingService picking;

	PickingController(PickingService picking) {
		this.picking = picking;
	}

	@GetMapping
	PageResponse<TaskResponse> list(JwtAuthenticationToken caller,
			@RequestParam(defaultValue = "PENDING") TaskStatus status,
			@RequestParam(defaultValue = "0") @Min(0) @Max(1_000_000) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		Actor reader = Actor.from(caller);
		return PageResponse.from(this.picking.list(status, page, size), (task) -> TaskResponse.from(task, reader));
	}

	@PostMapping("/{id}/start")
	TaskResponse start(JwtAuthenticationToken caller, @PathVariable UUID id) {
		Actor worker = Actor.from(caller);
		return TaskResponse.from(this.picking.start(id, worker), worker);
	}

	@PostMapping("/{id}/complete")
	TaskResponse complete(JwtAuthenticationToken caller, @PathVariable UUID id) {
		Actor actor = Actor.from(caller);
		return TaskResponse.from(this.picking.complete(id, actor), actor);
	}

}
