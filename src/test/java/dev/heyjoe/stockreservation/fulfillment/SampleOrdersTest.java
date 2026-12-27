package dev.heyjoe.stockreservation.fulfillment;

import java.util.List;
import java.util.Map;

import dev.heyjoe.stockreservation.IntegrationTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;

import static org.assertj.core.api.Assertions.assertThat;

class SampleOrdersTest extends IntegrationTest {

	private SampleOrders samples;

	@BeforeEach
	void addSampleProducts(@Autowired FulfillmentService fulfillment, @Autowired PickingService picking) {
		this.samples = new SampleOrders(fulfillment, picking, this.jdbc);
		List.of("005", "007", "011", "015", "025", "029", "032", "038", "055", "061", "079", "080", "082")
			.forEach((number) -> addProduct("SKU-" + number, 100));
	}

	@Test
	void addsOrdersInEveryStepOnlyOnce() {
		this.samples.run(null);
		List<Map<String, Object>> firstRun = orders();
		this.samples.run(null);

		assertThat(orders()).isEqualTo(firstRun).hasSize(14);
		assertThat(firstRun).extracting("status")
			.contains("RESERVED", "PICKING", "PICKED", "PACKED", "SHIPPED", "CANCELLED");
		assertThat(this.jdbc.queryForObject("SELECT count(*) FROM fulfillment_order_change WHERE changed_at > now()",
				Integer.class))
			.as("changes in the future")
			.isZero();
	}

	@Test
	void orderWithoutEnoughStockIsLeftOut() {
		this.jdbc.update("UPDATE inventory SET total_quantity = 0, available_quantity = 0 WHERE sku = 'SKU-079'");

		this.samples.run(null);

		assertThat(orders()).hasSize(13).extracting("external_order_id").doesNotContain("WEB-1011");
	}

	@Test
	void doesNotRunWithoutTheLocalProfile(@Autowired ApplicationContext context) {
		assertThat(context.getBeansOfType(SampleOrders.class)).isEmpty();
	}

	private List<Map<String, Object>> orders() {
		return this.jdbc.queryForList("SELECT * FROM fulfillment_order ORDER BY external_order_id");
	}

}
