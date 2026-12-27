CREATE TABLE fulfillment_order (
    id                UUID         PRIMARY KEY,
    source            VARCHAR(255) NOT NULL,
    external_order_id VARCHAR(64)  NOT NULL,
    status            VARCHAR(16)  NOT NULL,
    created_at        TIMESTAMPTZ  NOT NULL,
    CONSTRAINT fulfillment_order_external_id_unique UNIQUE (source, external_order_id),
    CONSTRAINT fulfillment_order_status_known CHECK (status IN ('RESERVED', 'CANCELLED'))
);

-- Who did what, and when. Rows are only ever added.
CREATE TABLE fulfillment_order_change (
    order_id   UUID         NOT NULL REFERENCES fulfillment_order (id),
    sequence   INTEGER      NOT NULL,
    status     VARCHAR(16)  NOT NULL,
    changed_at TIMESTAMPTZ  NOT NULL,
    actor      VARCHAR(255) NOT NULL,
    actor_name TEXT         NOT NULL,
    PRIMARY KEY (order_id, sequence)
);

-- The lines of an order are its reservations, so an order and its stock cannot disagree.
ALTER TABLE reservation ADD COLUMN order_id UUID REFERENCES fulfillment_order (id);
ALTER TABLE reservation ADD CONSTRAINT reservation_order_line_unique UNIQUE (order_id, sku);

-- A reservation belongs to a user or to an order. Only a user's reservation can expire.
ALTER TABLE reservation DROP CONSTRAINT reservation_active_has_owner;
ALTER TABLE reservation ADD CONSTRAINT reservation_active_has_owner
    CHECK (status = 'RELEASED' OR num_nonnulls(owner_subject, order_id) = 1);
ALTER TABLE reservation ADD CONSTRAINT reservation_of_order_never_expires
    CHECK (order_id IS NULL OR expires_at IS NULL);
