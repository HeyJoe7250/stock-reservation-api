# Stock Reservation API

A small inventory service that reserves and releases stock without overselling, even when two customers want the last unit at the same moment. Users log in and can only see and release their own reservations.

Built with Java 25, Spring Boot 4.2, PostgreSQL 18 and Keycloak 26.

## Run it

You need JDK 25 (set as `JAVA_HOME`) and Docker.

```bash
docker compose up -d --wait
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

In Windows PowerShell, the second command is `.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"`.

The API runs at http://localhost:8080 with three sample products: `SKU-001`, `SKU-002` and `SKU-003`. To start over with fresh data, run `docker compose down -v`.

## Try it

Ready-made requests cover logging in, reserving, releasing and the error cases:

- **VS Code:** open [`requests.vscode.http`](requests.vscode.http) with the REST Client extension. Send the two logins first.
- **Terminal, with Docker Desktop:** `docker run --rm -v "${PWD}:/workdir" jetbrains/intellij-http-client -D -L HEADERS requests.http`

The sample users are `alice` / `alice` and `bob` / `bob`. You can manage users at http://localhost:8081/admin with `admin` / `admin`, in the `stock` realm.

## API

| Request | Result |
|---|---|
| `GET /inventory/{sku}` | Name and available stock |
| `POST /reservations` with `{"sku":"SKU-001","quantity":2}` | 201, or 409 if there is not enough stock |
| `GET /reservations/{id}` | Your reservation |
| `DELETE /reservations/{id}` | 204; releasing twice is safe |
| `GET /actuator/health` | Health check, no login needed |

Invalid input returns 400, a missing or invalid login 401, and anything unknown 404. Someone else's reservation also returns 404, so the API never reveals that it exists.

## How it prevents overselling

If the service read the stock, checked it and then wrote the new value, two customers could both read "1 left" and both get it. Instead, it checks and deducts in one database statement:

```sql
UPDATE inventory
SET available_quantity = available_quantity - :quantity
WHERE sku = :sku AND available_quantity >= :quantity;
```

The second customer waits for the first, PostgreSQL checks the condition again, and the API returns 409. This also works with several copies of the service running.

The reservation is saved in the same transaction, so a failure undoes both steps. Releasing locks the reservation first, so its stock is returned exactly once.

## Tests

```bash
./mvnw verify
```

The tests only need Docker and use their own temporary database. [`ReservationConcurrencyTest`](src/test/java/dev/heyjoe/stockreservation/reservation/ReservationConcurrencyTest.java) runs the last-unit race against this service, and against a naive version that sells the unit twice.

## Limitations

- **The setup here is for local use only**, because its passwords are public. To deploy it, use HTTPS and your own identity provider, leave out the `local` profile, and set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` and `JWT_ISSUER_URI`. Access tokens need `stock-reservation-api` as their audience.
- Reservations never expire, and there is no limit per user.
- Sending the same `POST` twice creates two reservations.
