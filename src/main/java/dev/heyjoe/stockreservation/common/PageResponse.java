package dev.heyjoe.stockreservation.common;

import java.util.List;
import java.util.function.Function;

import org.springframework.data.domain.Page;

/** One page of a long list. The first page is 0. */
public record PageResponse<T>(List<T> items, int page, int totalPages, long totalItems) {

	public static <S, T> PageResponse<T> from(Page<S> page, Function<S, T> toItem) {
		return new PageResponse<>(page.map(toItem).getContent(), page.getNumber(), page.getTotalPages(),
				page.getTotalElements());
	}

}
