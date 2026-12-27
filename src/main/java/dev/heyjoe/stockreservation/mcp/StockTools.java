package dev.heyjoe.stockreservation.mcp;

import dev.heyjoe.stockreservation.common.PageResponse;
import dev.heyjoe.stockreservation.inventory.InventoryResponse;
import dev.heyjoe.stockreservation.inventory.InventoryService;

import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Component;

/** What an AI assistant can do with the stock, for the user who is logged in. */
@Component
class StockTools {

	private final InventoryService inventory;

	StockTools(InventoryService inventory) {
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
