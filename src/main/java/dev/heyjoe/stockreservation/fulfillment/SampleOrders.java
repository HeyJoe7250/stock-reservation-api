package dev.heyjoe.stockreservation.fulfillment;

import java.util.List;
import java.util.Set;
import java.util.SortedMap;
import java.util.TreeMap;
import java.util.UUID;

import dev.heyjoe.stockreservation.fulfillment.FulfillmentService.Placed;
import dev.heyjoe.stockreservation.reservation.InsufficientStockException;
import dev.heyjoe.stockreservation.security.Roles;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Orders in every step, so the warehouse pages have something to show. They go through the
 * real services, so stock and history always add up. Runs after the sample products.
 */
@Component
@Profile("local")
@Order(2)
class SampleOrders implements ApplicationRunner {

	private static final Actor SHOP = new Actor("sample-shop", "web-shop", Set.of("ROLE_" + Roles.ORDER_SYSTEM));

	private static final Actor INES = worker("ines");

	private static final Actor NOAH = worker("noah");

	/** From old to new. */
	private static final List<Sample> SAMPLES = List.of(
			new Sample(OrderStatus.SHIPPED, INES, 1510, "SKU-005:1, SKU-007:1"),
			new Sample(OrderStatus.SHIPPED, NOAH, 1320, "SKU-011:2"),
			new Sample(OrderStatus.CANCELLED, SHOP, 1290, "SKU-025:3"),
			new Sample(OrderStatus.SHIPPED, INES, 260, "SKU-061:3"),
			new Sample(OrderStatus.PACKED, INES, 214, "SKU-029:4, SKU-032:1"),
			new Sample(OrderStatus.PACKED, NOAH, 190, "SKU-038:2"),
			new Sample(OrderStatus.PICKED, NOAH, 163, "SKU-005:2, SKU-055:1, SKU-080:1"),
			new Sample(OrderStatus.PICKED, INES, 141, "SKU-061:1"),
			new Sample(OrderStatus.PICKING, NOAH, 118, "SKU-007:2, SKU-011:1"),
			new Sample(OrderStatus.RESERVED, SHOP, 96, "SKU-061:2, SKU-015:1, SKU-025:1"),
			new Sample(OrderStatus.RESERVED, SHOP, 71, "SKU-079:6"),
			new Sample(OrderStatus.RESERVED, SHOP, 44,
					"SKU-005:1, SKU-007:1, SKU-011:2, SKU-025:1, SKU-029:10, SKU-032:1, SKU-038:1, SKU-080:2"),
			new Sample(OrderStatus.RESERVED, SHOP, 23, "SKU-082:2, SKU-055:1"),
			new Sample(OrderStatus.RESERVED, SHOP, 4, "SKU-011:1"));

	private final FulfillmentService fulfillment;

	private final PickingService picking;

	private final JdbcTemplate jdbc;

	SampleOrders(FulfillmentService fulfillment, PickingService picking, JdbcTemplate jdbc) {
		this.fulfillment = fulfillment;
		this.picking = picking;
		this.jdbc = jdbc;
	}

	/** An order that exists stays as it is. One without enough stock is left out. */
	@Override
	public void run(ApplicationArguments args) {
		for (int i = 0; i < SAMPLES.size(); i++) {
			try {
				add("WEB-" + (1001 + i), SAMPLES.get(i));
			}
			catch (InsufficientStockException ex) {
				// Someone used the stock already, so this database has its own data.
			}
		}
	}

	private void add(String number, Sample sample) {
		Placed placed = this.fulfillment.place(SHOP, number, sample.quantities());
		if (!placed.isNew()) {
			return;
		}
		UUID order = placed.details().order().getId();
		this.picking.createTask(order);
		moveTo(sample.status(), order, sample.by());
		makeOlder(order, sample.minutesAgo());
	}

	private void moveTo(OrderStatus status, UUID order, Actor by) {
		if (status == OrderStatus.CANCELLED) {
			this.fulfillment.cancel(order, by);
			return;
		}
		UUID task = this.jdbc.queryForObject("SELECT id FROM picking_task WHERE order_id = ?", UUID.class, order);
		List<Runnable> steps = List.of(() -> this.picking.start(task, by), () -> this.picking.complete(task, by),
				() -> this.fulfillment.pack(order, by), () -> this.fulfillment.ship(order, by));
		steps.subList(0, status.ordinal()).forEach(Runnable::run);
	}

	/** The steps are twelve minutes apart. */
	private void makeOlder(UUID order, int minutesAgo) {
		this.jdbc.update("UPDATE fulfillment_order SET created_at = created_at - make_interval(mins => ?) WHERE id = ?",
				minutesAgo, order);
		this.jdbc.update("UPDATE picking_task SET created_at = created_at - make_interval(mins => ?) WHERE order_id = ?",
				minutesAgo, order);
		this.jdbc.update("""
				UPDATE fulfillment_order_change
				SET changed_at = changed_at - make_interval(mins => ? - 12 * (sequence - 1))
				WHERE order_id = ?
				""", minutesAgo, order);
	}

	private static Actor worker(String name) {
		return new Actor("sample-" + name, name, Set.of("ROLE_" + Roles.WORKER));
	}

	/** @param items for example "SKU-005:1, SKU-007:2" */
	private record Sample(OrderStatus status, Actor by, int minutesAgo, String items) {

		SortedMap<String, Integer> quantities() {
			SortedMap<String, Integer> quantities = new TreeMap<>();
			for (String item : this.items.split(", ")) {
				quantities.put(item.split(":")[0], Integer.valueOf(item.split(":")[1]));
			}
			return quantities;
		}

	}

}
