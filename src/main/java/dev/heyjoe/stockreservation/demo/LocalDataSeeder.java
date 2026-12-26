package dev.heyjoe.stockreservation.demo;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Adds the sample products that are missing; never changes products that already exist. */
@Component
@Profile("local")
class LocalDataSeeder implements ApplicationRunner {

	private final JdbcTemplate jdbc;

	LocalDataSeeder(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	@Override
	public void run(ApplicationArguments args) {
		this.jdbc.update("""
				INSERT INTO inventory (sku, name, total_quantity, available_quantity)
				VALUES ('SKU-001', 'Mechanical keyboard', 5, 5),
				       ('SKU-002', 'Wireless mouse', 25, 25),
				       ('SKU-003', 'Limited edition monitor', 1, 1)
				ON CONFLICT (sku) DO NOTHING
				""");
	}

}
