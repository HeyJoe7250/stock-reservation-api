package dev.heyjoe.stockreservation.reservation;

import javax.sql.DataSource;

import dev.heyjoe.stockreservation.IntegrationTest;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;

/** Upgrades a database that already holds reservations, in a schema of its own. */
class ReservationOwnerMigrationTest extends IntegrationTest {

	@Autowired
	private DataSource dataSource;

	@AfterEach
	void dropSchema() {
		this.jdbc.execute("DROP SCHEMA IF EXISTS upgrade CASCADE");
	}

	@Test
	void releasesReservationsThatHaveNoOwner() {
		flyway().target("1").load().migrate();
		this.jdbc.execute("""
				INSERT INTO upgrade.inventory (sku, name, total_quantity, available_quantity)
				VALUES ('A', 'Two active, one released', 10, 5), ('B', 'Untouched', 4, 4);
				INSERT INTO upgrade.reservation (id, sku, quantity, status, created_at, released_at)
				VALUES (gen_random_uuid(), 'A', 2, 'ACTIVE', now(), NULL),
				       (gen_random_uuid(), 'A', 3, 'ACTIVE', now(), NULL),
				       (gen_random_uuid(), 'A', 1, 'RELEASED', now(), '2026-01-01T00:00:00Z');
				""");

		flyway().load().migrate();

		assertThat(this.jdbc.queryForList("SELECT available_quantity FROM upgrade.inventory ORDER BY sku",
				Integer.class))
			.containsExactly(10, 4);
		assertThat(this.jdbc.queryForList("SELECT DISTINCT status FROM upgrade.reservation", String.class))
			.containsExactly("RELEASED");
		assertThat(this.jdbc.queryForObject(
				"SELECT count(*) FROM upgrade.reservation WHERE released_at = '2026-01-01T00:00:00Z'", Integer.class))
			.as("earlier releases keep their time")
			.isEqualTo(1);
	}

	private FluentConfiguration flyway() {
		return Flyway.configure().dataSource(this.dataSource).schemas("upgrade").locations("classpath:db/migration");
	}

}
