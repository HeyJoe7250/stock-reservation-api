package dev.heyjoe.stockreservation;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import javax.sql.DataSource;

import org.awaitility.Awaitility;
import org.junit.jupiter.api.AfterEach;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.client.RestTestClient;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Starting two requests together does not make their transactions overlap. {@link #race}
 * therefore holds the contested row, waits until PostgreSQL reports every contender as
 * blocked on it, and only then lets them go.
 */
public abstract class ConcurrencyTest extends IntegrationTest {

	private static final int TIMEOUT_SECONDS = 15;

	private final ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();

	@Autowired
	private DataSource dataSource;

	@AfterEach
	void stopExecutor() {
		this.executor.shutdownNow();
	}

	/** Runs both actions with their transactions in progress at the same time. */
	protected <T> List<T> race(String lockSql, Object key, Callable<T> first, Callable<T> second) throws Exception {
		List<Future<T>> contenders;
		try (Connection blocker = this.dataSource.getConnection()) {
			blocker.setAutoCommit(false);
			try (PreparedStatement lock = blocker.prepareStatement(lockSql)) {
				lock.setObject(1, key);
				assertThat(lock.executeQuery().next()).as("row to lock exists").isTrue();
				contenders = List.of(this.executor.submit(first), this.executor.submit(second));
				Awaitility.await()
					.atMost(Duration.ofSeconds(TIMEOUT_SECONDS))
					.pollInterval(Duration.ofMillis(20))
					.until(() -> blockedTransactions() == 2);
			}
			finally {
				blocker.rollback();
			}
		}
		return results(contenders);
	}

	private int blockedTransactions() {
		return this.jdbc.queryForObject("""
				SELECT count(*) FROM pg_stat_activity
				WHERE datname = current_database() AND wait_event_type = 'Lock'
				""", Integer.class);
	}

	protected <T> List<T> together(int count, Callable<T> action) throws Exception {
		CyclicBarrier start = new CyclicBarrier(count);
		List<Future<T>> futures = new ArrayList<>();
		for (int i = 0; i < count; i++) {
			futures.add(this.executor.submit(() -> {
				start.await(TIMEOUT_SECONDS, TimeUnit.SECONDS);
				return action.call();
			}));
		}
		return results(futures);
	}

	private static <T> List<T> results(List<Future<T>> futures) throws Exception {
		List<T> results = new ArrayList<>();
		for (Future<T> future : futures) {
			results.add(future.get(TIMEOUT_SECONDS, TimeUnit.SECONDS));
		}
		return results;
	}

	protected static int status(RestTestClient.ResponseSpec response) {
		return response.returnResult(String.class).getStatus().value();
	}

}
