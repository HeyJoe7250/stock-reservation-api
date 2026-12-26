package dev.heyjoe.stockreservation.demo;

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
	void doesNotRunWithoutTheLocalProfile(@Autowired ApplicationContext context) {
		assertThat(context.getBeansOfType(LocalDataSeeder.class)).isEmpty();
	}

}
