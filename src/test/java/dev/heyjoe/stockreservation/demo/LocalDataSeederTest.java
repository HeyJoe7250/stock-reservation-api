package dev.heyjoe.stockreservation.demo;

import java.util.List;
import java.util.Map;

import dev.heyjoe.stockreservation.IntegrationTest;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationContext;

import static org.assertj.core.api.Assertions.assertThat;

class LocalDataSeederTest extends IntegrationTest {

	@Test
	void addsMissingProductsWithoutTouchingExistingOnes() {
		reserved("SKU-001", 2);

		LocalDataSeeder seeder = new LocalDataSeeder(this.jdbc);
		seeder.run(null);
		seeder.run(null);

		assertThat(available("SKU-001")).isEqualTo(3);
		assertThat(available("SKU-002")).isEqualTo(25);
		assertThat(available("SKU-003")).isEqualTo(1);
	}

	@Test
	void addsManyProductsWithVariedStockOnlyOnce() {
		LocalDataSeeder seeder = new LocalDataSeeder(this.jdbc);
		this.jdbc.execute("TRUNCATE reservation, inventory");

		seeder.run(null);
		List<Map<String, Object>> firstRun = products();
		seeder.run(null);

		assertThat(products()).isEqualTo(firstRun).hasSize(303);
		assertThat(firstRun).extracting("name").doesNotHaveDuplicates();
		assertThat(firstRun).extracting("available_quantity").contains(0, 1);
	}

	private List<Map<String, Object>> products() {
		return this.jdbc.queryForList("SELECT * FROM inventory ORDER BY sku");
	}

	@Test
	void doesNotRunWithoutTheLocalProfile(@Autowired ApplicationContext context) {
		assertThat(context.getBeansOfType(LocalDataSeeder.class)).isEmpty();
	}

}
