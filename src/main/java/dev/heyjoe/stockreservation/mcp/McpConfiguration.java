package dev.heyjoe.stockreservation.mcp;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import io.modelcontextprotocol.modern.McpSchema.Tool;
import io.modelcontextprotocol.modern.server.feature.McpSyncTool;
import io.modelcontextprotocol.modern.server.feature.McpSyncToolRepository;

import org.springframework.ai.mcp.modern.InMemorySyncToolRepository;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class McpConfiguration {

	/**
	 * Refuses arguments that a tool does not know. Otherwise an assistant that misspells
	 * one gets an answer to a different question, and does not notice.
	 */
	@Bean
	McpSyncToolRepository strictTools(ObjectProvider<List<McpSyncTool>> tools) {
		return InMemorySyncToolRepository.builder()
			.tools(tools.stream().flatMap(List::stream).map(McpConfiguration::strict).toList())
			.build();
	}

	private static McpSyncTool strict(McpSyncTool tool) {
		Tool original = tool.definition();
		Map<String, Object> input = new HashMap<>(original.inputSchema());
		input.put("additionalProperties", false);
		return McpSyncTool.of(new Tool(original.name(), original.title(), original.description(), input,
				original.outputSchema(), original.annotations(), original.meta(), original.icons()),
				tool.requiredCapabilities(), tool.handler());
	}

}
