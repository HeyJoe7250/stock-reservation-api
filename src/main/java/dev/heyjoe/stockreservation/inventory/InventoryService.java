package dev.heyjoe.stockreservation.inventory;

import java.util.Collection;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import dev.heyjoe.stockreservation.common.NotFoundException;
import jakarta.persistence.criteria.Expression;
import org.hibernate.query.criteria.HibernateCriteriaBuilder;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InventoryService {

	/** Also spaces from other languages, and characters that PostgreSQL refuses. */
	private static final Pattern BETWEEN_WORDS = Pattern.compile("[\\s\\p{Z}\\p{Cntrl},]+");

	/** The longest text to search for. Every word makes the query longer. */
	public static final int MAX_SEARCH = 100;

	private final InventoryRepository inventory;

	InventoryService(InventoryRepository inventory) {
		this.inventory = inventory;
	}

	/**
	 * Sorted by SKU.
	 * @param text words in any order; each one must be a part of the SKU or the name. An
	 * empty text finds everything.
	 * @param lowOnly only products that are almost sold out
	 */
	@Transactional(readOnly = true)
	public Page<Inventory> search(String text, boolean lowOnly, int page, int size) {
		Specification<Inventory> wanted = Specification.allOf(BETWEEN_WORDS.splitAsStream(text)
			.map(InventoryService::hasWord)
			.toList());
		return this.inventory.findAll(lowOnly ? wanted.and(isLow()) : wanted,
				PageRequest.of(page, size, Sort.by("sku")));
	}

	/**
	 * Not with LIKE, where % and _ have a meaning of their own. PostgreSQL makes both sides
	 * lower case, because Java does it differently for some letters.
	 */
	private static Specification<Inventory> hasWord(String word) {
		return (product, query, builder) -> {
			// Not literal(), which would write the word into the SQL itself.
			Expression<String> wanted = builder.lower(((HibernateCriteriaBuilder) builder).value(word));
			return builder.or(builder.gt(builder.locate(builder.lower(product.get("name")), wanted), 0),
					builder.gt(builder.locate(builder.lower(product.get("sku")), wanted), 0));
		};
	}

	/** The same as {@link Inventory#isLow()}. */
	private static Specification<Inventory> isLow() {
		return (product, query, builder) -> builder.between(product.get("availableQuantity"), 1, Inventory.LOW_STOCK);
	}

	/** The name of each of these products, by its SKU. */
	@Transactional(readOnly = true)
	public Map<String, String> names(Collection<String> skus) {
		return this.inventory.findAllById(skus)
			.stream()
			.collect(Collectors.toMap(Inventory::getSku, Inventory::getName));
	}

	@Transactional(readOnly = true)
	public Inventory get(String sku) {
		return this.inventory.findById(sku).orElseThrow(() -> new NotFoundException("Unknown SKU."));
	}

}
