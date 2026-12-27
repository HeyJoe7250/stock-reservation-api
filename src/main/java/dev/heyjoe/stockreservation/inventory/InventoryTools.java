package dev.heyjoe.stockreservation.inventory;

import dev.heyjoe.stockreservation.common.PageResponse;
import dev.heyjoe.stockreservation.mcp.PageRange;
import dev.heyjoe.stockreservation.mcp.ToolAnswer;

import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Component;

/** The stock, for an AI assistant. */
@Component
class InventoryTools {

	private final InventoryService inventory;

	InventoryTools(InventoryService inventory) {
		this.inventory = inventory;
	}

	@McpTool(name = "stock_search_products", title = "Search products", generateOutputSchema = true, description = """
			Finds products and shows how many units are available now. \
			availableQuantity can still be reserved; \
			totalQuantity also counts units that are already reserved, by this user or by others. \
			Sorted by SKU.""",
			annotations = @McpTool.McpAnnotations(readOnlyHint = true, destructiveHint = false, idempotentHint = true,
					openWorldHint = false))
	PageResponse<InventoryResponse> searchProducts(
			@McpToolParam(required = false,
					description = "Part of the product name or SKU, for example 'chair'. Leave out for all products.") String text,
			@McpToolParam(required = false, description = PageRange.PAGE) Integer page,
			@McpToolParam(required = false, description = PageRange.SIZE) Integer size) {
		return ToolAnswer.of(() -> {
			PageRange range = PageRange.of(page, size);
			return PageResponse.from(
					this.inventory.search((text != null) ? text.strip() : "", range.page(), range.size()),
					InventoryResponse::from);
		});
	}

}
