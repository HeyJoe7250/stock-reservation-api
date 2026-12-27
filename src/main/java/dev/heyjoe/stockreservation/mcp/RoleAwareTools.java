package dev.heyjoe.stockreservation.mcp;

import java.util.List;
import java.util.Map;

import dev.heyjoe.stockreservation.security.Roles;
import io.modelcontextprotocol.modern.McpSchema.CacheScope;
import io.modelcontextprotocol.modern.McpSchema.Tool;
import io.modelcontextprotocol.modern.server.McpRequestContext;
import io.modelcontextprotocol.modern.server.feature.McpSyncTool;
import io.modelcontextprotocol.modern.server.feature.McpSyncToolRepository;
import io.modelcontextprotocol.modern.server.feature.ToolsPage;

import org.springframework.ai.mcp.modern.InMemorySyncToolRepository;
import org.springframework.security.authorization.AuthorizationManager;

import static org.springframework.security.authorization.AuthenticatedAuthorizationManager.authenticated;
import static org.springframework.security.authorization.AuthorityAuthorizationManager.hasAnyRole;

/**
 * Users only see and call the tools for their role. To anyone else, a tool does not exist.
 * The rules are the same as for the REST API.
 */
class RoleAwareTools implements McpSyncToolRepository {

	private static final Map<String, AuthorizationManager<Object>> RULES = Map.of(
			"stock_search_products", authenticated(),
			"stock_list_my_reservations", authenticated(),
			"stock_reserve_product", authenticated(),
			"stock_release_reservation", authenticated(),
			"stock_list_orders", hasAnyRole(Roles.ORDER_SYSTEM, Roles.WORKER, Roles.SUPERVISOR),
			"stock_get_order", hasAnyRole(Roles.ORDER_SYSTEM, Roles.WORKER, Roles.SUPERVISOR),
			"stock_list_picking_tasks", hasAnyRole(Roles.WORKER, Roles.SUPERVISOR));

	private final McpSyncToolRepository all;

	RoleAwareTools(List<McpSyncTool> tools) {
		for (McpSyncTool tool : tools) {
			if (!RULES.containsKey(tool.definition().name())) {
				throw new IllegalStateException("Decide who may use the tool " + tool.definition().name());
			}
		}
		this.all = InMemorySyncToolRepository.builder().tools(tools).build();
	}

	/** PRIVATE, because a shared cache would show one user the tools of another. */
	@Override
	public ToolsPage list(McpRequestContext context, String cursor) {
		ToolsPage page = this.all.list(context, cursor);
		return new ToolsPage(page.tools().stream().filter(RoleAwareTools::isAllowed).toList(), page.nextCursor(),
				page.ttlMs(), CacheScope.PRIVATE);
	}

	@Override
	public McpSyncTool find(McpRequestContext context, String name) {
		McpSyncTool tool = this.all.find(context, name);
		return (tool != null && isAllowed(tool.definition())) ? tool : null;
	}

	private static boolean isAllowed(Tool tool) {
		return RULES.get(tool.name()).authorize(Caller::current, tool).isGranted();
	}

}
