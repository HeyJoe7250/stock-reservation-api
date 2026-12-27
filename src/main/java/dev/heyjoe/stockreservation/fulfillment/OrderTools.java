package dev.heyjoe.stockreservation.fulfillment;

import dev.heyjoe.stockreservation.common.PageResponse;
import dev.heyjoe.stockreservation.common.StrictUuid;
import dev.heyjoe.stockreservation.mcp.Caller;
import dev.heyjoe.stockreservation.mcp.InvalidArgumentException;
import dev.heyjoe.stockreservation.mcp.PageRange;
import dev.heyjoe.stockreservation.mcp.ToolAnswer;

import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/** Orders and picking tasks, for an AI assistant. */
@Component
class OrderTools {

	private final FulfillmentService fulfillment;

	private final PickingService picking;

	OrderTools(FulfillmentService fulfillment, PickingService picking) {
		this.fulfillment = fulfillment;
		this.picking = picking;
	}

	@McpTool(name = "stock_list_orders", title = "List orders", generateOutputSchema = true, description = """
			Finds orders by step or by order number. \
			The steps are RESERVED, PICKING, PICKED, PACKED and SHIPPED; an order can also be CANCELLED. \
			Oldest first, so the newest orders are on the last page. \
			totalItems counts all orders found, so size 1 is enough to count them.""",
			annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false, idempotentHint = true,
					openWorldHint = false))
	PageResponse<OrderResponse> listOrders(
			@McpToolParam(required = false, description = "Only orders in this step. Leave out for all steps.") OrderStatus status,
			@McpToolParam(required = false,
					description = "The full order number that people use, for example 'WEB-10480'. Capital letters matter.") String externalOrderId,
			@McpToolParam(required = false, description = PageRange.PAGE) Integer page,
			@McpToolParam(required = false, description = PageRange.SIZE) Integer size) {
		return ToolAnswer.of(() -> {
			PageRange range = PageRange.of(page, size);
			Actor reader = Actor.from(Caller.current());
			String number = StringUtils.hasText(externalOrderId) ? externalOrderId.strip() : null;
			return PageResponse.from(
					this.fulfillment.list(status, number, false, range.page(), range.size(), reader),
					(order) -> OrderResponse.from(order, reader));
		});
	}

	@McpTool(name = "stock_get_order", title = "Get order", generateOutputSchema = true, description = """
			Shows one order with its products and its history: every step, when it happened and, for warehouse staff, who did it. \
			If you only know the order number, use stock_list_orders with externalOrderId instead.""",
			annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false, idempotentHint = true,
					openWorldHint = false))
	OrderResponse getOrder(
			@McpToolParam(description = "The id of the order, as other tools return it. Not the order number.") String orderId) {
		return ToolAnswer.of(() -> {
			Actor reader = Actor.from(Caller.current());
			return StrictUuid.parse(orderId)
				.map((id) -> OrderResponse.from(this.fulfillment.get(id, reader), reader))
				.orElseThrow(() -> new InvalidArgumentException(
						"orderId must be the id of an order. For an order number, use stock_list_orders."));
		});
	}

	@McpTool(name = "stock_list_picking_tasks", title = "List picking tasks", generateOutputSchema = true,
			description = """
					Shows the work of the people who collect products from the shelves. \
					Each order has one task. worker is the person who started it. \
					Oldest first.""",
			annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false, idempotentHint = true,
					openWorldHint = false))
	PageResponse<TaskResponse> listPickingTasks(
			@McpToolParam(required = false, description = "The default is PENDING: nobody has started it yet.") TaskStatus status,
			@McpToolParam(required = false, description = PageRange.PAGE) Integer page,
			@McpToolParam(required = false, description = PageRange.SIZE) Integer size) {
		return ToolAnswer.of(() -> {
			PageRange range = PageRange.of(page, size);
			Actor reader = Actor.from(Caller.current());
			return PageResponse.from(this.picking.list((status != null) ? status : TaskStatus.PENDING, range.page(),
					range.size()), (task) -> TaskResponse.from(task, reader));
		});
	}

}
