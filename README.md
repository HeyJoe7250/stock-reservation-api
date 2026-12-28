# Stock Reservation API

A small inventory service that reserves and releases stock without overselling, even when two customers want the last unit at the same moment. Reservations expire after 15 minutes. Users log in and can only see and release their own reservations. Other systems can send orders with several products, which are reserved completely or not at all. Kafka turns every order into a picking task, and warehouse workers pick, pack and ship it. AI assistants can look up and reserve stock through an MCP server.

Built with Java 25, Spring Boot 4.2, PostgreSQL 18, Kafka 4.4 and Keycloak 26. The user interface uses React 19 and TypeScript.

## Run it

You need JDK 25 (set as `JAVA_HOME`) and Docker.

```bash
docker compose up -d --wait
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```

In Windows PowerShell, the second command is `.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local"`.

The API runs at http://localhost:8080 with 303 sample products. The examples use `SKU-001`, `SKU-002` and `SKU-003`. To start over with fresh data, run `docker compose down -v`.

## Use it in the browser

You need Node.js 22.12 or newer. With the API running:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5180 and log in. What you see depends on who you are:

| Login | Pages |
|---|---|
| `alice` / `alice` | **Stock**: all products. **Reservations**: what is yours, and until when |
| `wendy` / `wendy` | **Pick**, **Pack** and **Ship**: the orders that wait for each step |
| `sam` / `sam` | The same, and **Orders**: every order with its history, and a button to cancel it |

The first start with the `local` profile adds 14 sample orders, some in every step.

If a sample login does not work, or the page says that the login server is not answering while Keycloak is running, your Keycloak was created with older settings. Create it again. Your stock and orders stay:

```bash
docker compose up -d --force-recreate --wait keycloak
```

## Try the API

Ready-made requests cover logging in, reserving, releasing and the error cases:

- **VS Code:** open [`requests.vscode.http`](requests.vscode.http) with the REST Client extension. Send the two logins first.
- **Terminal, with Docker Desktop:** `docker run --rm -v "${PWD}:/workdir" jetbrains/intellij-http-client -D -L HEADERS requests.http`

The sample users are `alice` / `alice` and `bob` / `bob`. You can manage users at http://localhost:8081/admin with `admin` / `admin`, in the `stock` realm.

## Use it with an AI assistant

The API is also an MCP server, at http://localhost:8080/mcp. An assistant that supports the [MCP specification of 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28) can use it. For Claude Code:

```bash
claude mcp add --transport http --client-id stock-assistant --callback-port 6277 stock http://localhost:8080/mcp
claude mcp login stock
```

Log in as `alice` / `alice` and ask something like "Reserve two wireless mice for me". For orders and picking, log in as `wendy` / `wendy`.

| Tool | For | Does |
|---|---|---|
| `stock_search_products` | Everyone | Finds products and their stock |
| `stock_list_my_reservations` | Everyone | Shows your active reservations |
| `stock_reserve_product` | Everyone | Reserves units, after you confirm |
| `stock_release_reservation` | Everyone | Gives units back, after you confirm |
| `stock_list_orders`, `stock_get_order` | Order systems and warehouse staff | Shows orders with their history |
| `stock_list_picking_tasks` | Warehouse staff | Shows picking tasks |

## API

| Request | Result |
|---|---|
| `GET /inventory?search=blue%20mug` | Products with their total and available stock, sorted by SKU, in pages. Leave out `search` to get all of them, and add `lowStock=true` for those that are almost sold out |
| `GET /inventory/{sku}` | One product |
| `POST /reservations` with `{"sku":"SKU-001","quantity":2}` | 201, or 409 if there is not enough stock |
| `GET /reservations` | Your active reservations, newest first |
| `GET /reservations/{id}` | One of your reservations |
| `DELETE /reservations/{id}` | 204; releasing twice, or after it expired, is safe |
| `POST /fulfillment/orders` with `{"externalOrderId":"A-1","items":[{"sku":"SKU-001","quantity":2}]}` | 201, 200 if the same order was sent before, or 409 if a product is short |
| `GET /fulfillment/orders?status=PICKED` | Orders, oldest first, in pages. Leave out `status` to get all of them, and add `newestFirst=true` to turn the order around |
| `GET /fulfillment/orders/{id}` | One order, with its products and history |
| `POST /fulfillment/orders/{id}/cancel` | Gives all stock back, as long as nobody started picking |
| `GET /picking/tasks?status=PENDING` | Picking tasks, oldest first, in pages |
| `POST /picking/tasks/{id}/start` | The task is yours now, or 409 if someone else was first |
| `POST /picking/tasks/{id}/complete` | Everything is collected |
| `POST /fulfillment/orders/{id}/pack`, then `/ship` | The next steps. Shipped stock is gone for good |
| `GET /actuator/health` | Health check, no login needed |

Orders and picking need a role:

| Role | Sample login | Can |
|---|---|---|
| `order-system` | `web-shop`, with the secret `web-shop` | Send orders, and see and cancel its own |
| `warehouse-worker` | `wendy` / `wendy` | See all orders, pick, pack and ship |
| `warehouse-supervisor` | `sam` / `sam` | The same, and cancel any order or finish someone else's task |

Invalid input returns 400, a missing or invalid login 401, a missing role 403, and anything unknown 404. Someone else's reservation also returns 404, so the API never reveals that it exists.

## How it prevents overselling

If the service read the stock, checked it and then wrote the new value, two customers could both read "1 left" and both get it. Instead, it checks and deducts in one database statement:

```sql
UPDATE inventory
SET available_quantity = available_quantity - :quantity
WHERE sku = :sku AND available_quantity >= :quantity;
```

The second customer waits for the first, PostgreSQL checks the condition again, and the API returns 409. This also works with several copies of the service running.

The reservation is saved in the same transaction, so a failure undoes both steps. Releasing locks the reservation first, so its stock is returned exactly once.

## How it prevents reserving twice

If the answer to a request gets lost, the client cannot know whether the stock was reserved. It can send the same request again with the same `Idempotency-Key` header, which is a UUID that the client makes up. The API then returns the first reservation and takes no more stock, even when both requests arrive at the same moment. Its `status` shows whether it has been released or has expired since. Using a key again for a different product or amount returns 422. The user interface does this for you.

Without the header, every request makes a new reservation.

## How reservations expire

A reservation holds its stock for 15 minutes. After that, a check that runs every 10 seconds gives the stock back and changes the `status` to `EXPIRED`. It locks the reservation first, just like releasing does, so the stock is returned once even if the customer releases it at that moment or several copies of the service run the check.

Change the times with `RESERVATIONS_HOLD_FOR` and `RESERVATIONS_EXPIRY_CHECK_EVERY`, for example `30m`.

## How orders work

An order and all its reservations are saved in one transaction. If one product is short, nothing is reserved. Products are always locked in the order of their SKU, so two orders that want the same products cannot block each other.

The lines of an order are its reservations. They belong to the order instead of to a user, so they never expire and nobody can release them on their own.

The number that the other system gives an order works like an idempotency key. Sending the same order again returns the first one. Sending different items under the same number returns 409. 
```
RESERVED → PICKING → PICKED → PACKED → SHIPPED
    └────→ CANCELLED
```

No step can be skipped, and repeating a step changes nothing. Each step locks the order first, so when a worker starts picking at the moment someone cancels, only one of them succeeds. Shipping marks the reservations as `CONSUMED` and lowers the total stock, because the units have left the warehouse. So for every product, the available and reserved units always add up to the total.

Every change is kept in the history of the order, with the time and who made it. Other systems do not see the names of the staff.

## How an order becomes a picking task

```
order + history saved ──(every second)──→ Kafka ──→ picking task created
    one transaction          sender                    listener
```

An order must not fail because Kafka is down, and no order may be forgotten. So a request never talks to Kafka. Each change is saved in the order history, in the same transaction as the order itself. A sender reads the new lines, sends them to the topic `warehouse.order-events.v1`, and marks them as sent once Kafka has confirmed them. This is known as a transactional outbox.

If the service stops halfway, an event is sent again. That is safe, because the listener locks the order and only creates a task if there is none yet and the order was not cancelled in the meantime.

While the database is down, the listener keeps trying. After any other error it tries again for ten minutes. An event it still cannot handle goes to `warehouse.order-events.v1-dlt`, so it does not block the others, and the log shows an error. After solving the problem, send the event again for every order that still has no task:

```bash
docker compose exec postgres psql -U stock -d stock -c "
UPDATE fulfillment_order_change c SET published_at = NULL FROM fulfillment_order o
WHERE o.id = c.order_id AND o.status = 'RESERVED' AND c.status = 'RESERVED'
AND NOT EXISTS (SELECT FROM picking_task t WHERE t.order_id = o.id)"
```

## How an assistant stays under control

The assistant works with the login of its user, so it can never see or do more than that user. A tool that the user may not use is not even in its list.

An assistant can misunderstand something, so it cannot change stock on its own. The first call of a tool that changes something only returns a question, such as "Reserve 2 x Wireless mouse (SKU-002)?". The program shows it to the user, and sends the call again with the answer. The question comes with a signed text that names the user and the exact request. A yes from someone else, or to a different amount, does not count. The question is also the idempotency key, so one yes never reserves twice. The program must be able to show questions. If it cannot, the tool refuses to work.

This protects against mistakes of the assistant, not against a program that lies about the answer. Such a program has the token of its user, which also works for the rest of the API.

## Tests

```bash
./mvnw verify
```

The tests only need Docker and use their own temporary database. [`ReservationConcurrencyTest`](src/test/java/dev/heyjoe/stockreservation/reservation/ReservationConcurrencyTest.java) runs the last-unit race against this service, and against a naive version that sells the unit twice.

```bash
cd frontend
npm test
npm run lint
```

These tests use the whole user interface like a person does. Mock Service Worker answers its requests, so they need neither Docker nor the API. The linter also checks types, React rules and accessibility.

### The MCP server

These run against the API and Keycloak on your computer, so start both first:

```bash
cd mcp-tests
npm install
npm run conformance
npm run evals
```

- `conformance` runs the official tests of the MCP specification. [`expected-failures.yml`](mcp-tests/conformance/expected-failures.yml) lists the ones that cannot pass here, and why. The last line of the output gives the result.
- `evals` asks a small Claude model [tricky questions](mcp-tests/evals/questions/index.js), checks which tools it uses and what it answers, and gives a score. It asks every question three times, because an assistant does not always do the same. It needs Claude Code with your own login, takes about five minutes and costs about 30 cents. It places two sample orders, `EVAL-1` and `EVAL-2`, and uses Bob, who may not have reservations yet. For a part of the questions: `npm run evals -- box`.

GitHub runs the Java and user interface tests on every push to `main` and on pull requests.

## Limitations

- **The setup here is for local use only**, because its passwords are public. To deploy it, use HTTPS and your own identity provider, leave out the `local` profile, and set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_ISSUER_URI` and `KAFKA_BOOTSTRAP_SERVERS` (`host:port`). Access tokens need `stock-reservation-api` as their audience.
- Use a Kafka cluster that keeps several copies of every topic by default (`default.replication.factor=3` and `min.insync.replicas=2`). With one copy, a broken disk can lose events that were already marked as sent. The service creates its two topics itself. If it is not allowed to, create both with at least three partitions first.
- There is no limit on how much one user can reserve.
- With several copies of the service, set `SPRING_AI_MCP_SERVER_MODERN_REQUESTSTATESECRET` to the same secret text of at least 32 characters everywhere. Otherwise a copy does not accept the answer to a question from another copy.
- Stop all copies of an older version before you start a new one. An old copy does not know the new steps.
- A worker cannot report that a product is missing from the shelf. The whole order has to be there.
