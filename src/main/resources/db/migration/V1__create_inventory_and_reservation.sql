CREATE TABLE inventory (
    sku                VARCHAR(64)  PRIMARY KEY,
    name               VARCHAR(255) NOT NULL,
    total_quantity     INTEGER      NOT NULL,
    available_quantity INTEGER      NOT NULL,
    CONSTRAINT inventory_available_not_negative CHECK (available_quantity >= 0),
    CONSTRAINT inventory_available_within_total CHECK (available_quantity <= total_quantity)
);

CREATE TABLE reservation (
    id          UUID        PRIMARY KEY,
    sku         VARCHAR(64) NOT NULL REFERENCES inventory (sku),
    quantity    INTEGER     NOT NULL,
    status      VARCHAR(16) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL,
    released_at TIMESTAMPTZ,
    CONSTRAINT reservation_quantity_positive CHECK (quantity > 0),
    CONSTRAINT reservation_status_matches_released_at CHECK (
        (status = 'ACTIVE' AND released_at IS NULL)
        OR (status = 'RELEASED' AND released_at IS NOT NULL)
    )
);

CREATE INDEX reservation_sku_idx ON reservation (sku);
