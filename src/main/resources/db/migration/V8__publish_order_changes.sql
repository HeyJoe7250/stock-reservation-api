-- The history is also the outbox: a change and the message about it are saved as one row.
-- The position is given out while the order is locked, so it keeps the changes of an order in sequence.
ALTER TABLE fulfillment_order_change ADD COLUMN position BIGINT GENERATED ALWAYS AS IDENTITY;
ALTER TABLE fulfillment_order_change ADD COLUMN published_at TIMESTAMPTZ;

-- Orders from before this change already have their picking task.
UPDATE fulfillment_order_change SET published_at = now();

CREATE INDEX fulfillment_order_change_unpublished_idx ON fulfillment_order_change (position)
    WHERE published_at IS NULL;
