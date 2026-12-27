ALTER TABLE fulfillment_order DROP CONSTRAINT fulfillment_order_status_known;
ALTER TABLE fulfillment_order ADD CONSTRAINT fulfillment_order_status_known
    CHECK (status IN ('RESERVED', 'PICKING', 'PICKED', 'PACKED', 'SHIPPED', 'CANCELLED'));

-- The warehouse asks for the oldest orders in one status.
CREATE INDEX fulfillment_order_status_idx ON fulfillment_order (status, created_at);

-- CONSUMED: the units left the warehouse, so they are never given back.
ALTER TABLE reservation DROP CONSTRAINT reservation_status_matches_released_at;
ALTER TABLE reservation ADD CONSTRAINT reservation_status_matches_released_at CHECK (
    (status = 'ACTIVE' AND released_at IS NULL)
    OR (status = 'CONSUMED' AND released_at IS NULL AND order_id IS NOT NULL)
    OR (status IN ('RELEASED', 'EXPIRED') AND released_at IS NOT NULL)
);

-- The status of a task follows from the status of its order.
CREATE TABLE picking_task (
    id          UUID        PRIMARY KEY,
    order_id    UUID        NOT NULL REFERENCES fulfillment_order (id),
    created_at  TIMESTAMPTZ NOT NULL,
    worker      VARCHAR(255),
    worker_name TEXT,
    CONSTRAINT picking_task_order_unique UNIQUE (order_id),
    CONSTRAINT picking_task_worker_has_name CHECK (num_nonnulls(worker, worker_name) <> 1)
);

INSERT INTO picking_task (id, order_id, created_at)
SELECT gen_random_uuid(), id, created_at FROM fulfillment_order;
