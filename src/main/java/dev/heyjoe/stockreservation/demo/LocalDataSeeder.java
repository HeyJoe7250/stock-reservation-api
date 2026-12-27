package dev.heyjoe.stockreservation.demo;

import dev.heyjoe.stockreservation.demo.SampleProducts.SampleProduct;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Adds the sample products that are missing; never changes products that already exist. */
@Component
@Profile("local")
@Order(1)
class LocalDataSeeder implements ApplicationRunner {

	private final JdbcTemplate jdbc;

	LocalDataSeeder(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	/**
	 * Units that are taken get a reservation too, so the stock always adds up. It never
	 * expires, so the sample stock stays varied.
	 */
	@Override
	public void run(ApplicationArguments args) {
		this.jdbc.batchUpdate("""
				WITH added AS (
				    INSERT INTO inventory (sku, name, total_quantity, available_quantity)
				    VALUES (?, ?, ?, ?)
				    ON CONFLICT (sku) DO NOTHING
				    RETURNING sku, total_quantity - available_quantity AS taken
				)
				INSERT INTO reservation (id, owner_subject, sku, quantity, status, created_at)
				SELECT gen_random_uuid(), 'sample-customer', sku, taken, 'ACTIVE', now()
				FROM added
				WHERE taken > 0
				""", SampleProducts.all().stream().map(LocalDataSeeder::values).toList());
	}

	private static Object[] values(SampleProduct product) {
		return new Object[] { product.sku(), product.name(), product.total(), product.total() - product.taken() };
	}

}
