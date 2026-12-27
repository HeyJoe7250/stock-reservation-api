package dev.heyjoe.stockreservation.mcp;

import java.util.List;
import java.util.Map;

import io.modelcontextprotocol.modern.McpSchema.Tool;
import io.modelcontextprotocol.modern.server.feature.McpSyncTool;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatIllegalStateException;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.mock;

class RoleAwareToolsTest {

	@Test
	void aToolWithoutARuleStopsTheStart() {
		McpSyncTool tool = mock();
		given(tool.definition()).willReturn(Tool.builder("stock_new_tool", Map.of("type", "object")).build());

		assertThatIllegalStateException().isThrownBy(() -> new RoleAwareTools(List.of(tool)))
			.withMessageContaining("stock_new_tool");
	}

}
