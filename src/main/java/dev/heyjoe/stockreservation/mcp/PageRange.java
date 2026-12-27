package dev.heyjoe.stockreservation.mcp;

/** The part of a long list that the assistant asks for. */
record PageRange(int page, int size) {

	static final String PAGE = "Page number. The first page is 0, which is also the default.";

	static final String SIZE = "Items per page, from 1 to 100. The default is 20.";

	private static final int MAX_PAGE = 1_000_000;

	private static final int MAX_SIZE = 100;

	static PageRange of(Integer page, Integer size) {
		PageRange range = new PageRange((page != null) ? page : 0, (size != null) ? size : 20);
		if (range.page < 0 || range.page > MAX_PAGE) {
			throw new InvalidArgumentException("page must be from 0 to " + MAX_PAGE + ".");
		}
		if (range.size < 1 || range.size > MAX_SIZE) {
			throw new InvalidArgumentException("size must be from 1 to " + MAX_SIZE + ".");
		}
		return range;
	}

}
