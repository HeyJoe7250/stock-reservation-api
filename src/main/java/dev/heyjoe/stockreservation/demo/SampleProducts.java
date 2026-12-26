package dev.heyjoe.stockreservation.demo;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Random;

/** Three fixed products that the README and the ready-made requests use, and 300 made-up ones. */
final class SampleProducts {

	private static final List<String> COLOURS = List.of("black", "white", "grey", "blue", "green", "red");

	private static final List<String> ITEMS = List.of("Desk lamp", "Office chair", "Standing desk", "Footrest",
			"Monitor arm", "Laptop stand", "Laptop sleeve", "Backpack", "Headphones", "Headset", "Webcam", "Speaker",
			"Microphone", "Mouse pad", "Numeric keypad", "USB-C cable", "USB hub", "Power bank", "Wall charger",
			"Extension cord", "Cable organiser", "Phone case", "Tablet cover", "Notebook", "Sketchbook",
			"Ballpoint pen", "Fountain pen", "Highlighter", "Marker set", "Pencil case", "Stapler", "Hole punch",
			"Desk organiser", "Letter tray", "Ring binder", "Filing cabinet", "Bookcase", "Whiteboard", "Wall clock",
			"Waste bin", "Coat rack", "Umbrella", "Water bottle", "Travel mug", "Lunch box", "Coffee mug", "Teapot",
			"Thermos flask", "Picture frame", "Plant pot");

	private SampleProducts() {
	}

	/** The same list every time, so a restart adds nothing new. */
	static List<SampleProduct> all() {
		List<SampleProduct> products = new ArrayList<>();
		products.add(new SampleProduct("SKU-001", "Mechanical keyboard", 5, 0));
		products.add(new SampleProduct("SKU-002", "Wireless mouse", 25, 0));
		products.add(new SampleProduct("SKU-003", "Limited edition monitor", 1, 0));

		Random random = new Random(1);
		for (int round = 0; round < COLOURS.size(); round++) {
			for (int item = 0; item < ITEMS.size(); item++) {
				String colour = COLOURS.get((item + round) % COLOURS.size());
				int total = random.nextBoolean() ? random.nextInt(1, 13) : random.nextInt(13, 121);
				products.add(new SampleProduct(String.format(Locale.ROOT, "SKU-%03d", products.size() + 1),
						ITEMS.get(item) + ", " + colour, total, taken(total, random)));
			}
		}
		return products;
	}

	/** One in ten is sold out, one in ten has a single unit left, and three in ten are untouched. */
	private static int taken(int total, Random random) {
		return switch (random.nextInt(10)) {
			case 0 -> total;
			case 1 -> total - 1;
			case 2, 3, 4 -> 0;
			default -> random.nextInt(total);
		};
	}

	/** @param taken units that are already reserved by an invented customer */
	record SampleProduct(String sku, String name, int total, int taken) {
	}

}
