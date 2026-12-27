-- Reservations without an expiry time, such as those made before this change, never expire.
ALTER TABLE reservation ADD COLUMN expires_at TIMESTAMPTZ;

-- released_at is the moment the stock was given back, whatever the reason.
ALTER TABLE reservation DROP CONSTRAINT reservation_status_matches_released_at;
ALTER TABLE reservation ADD CONSTRAINT reservation_status_matches_released_at CHECK (
    (status = 'ACTIVE' AND released_at IS NULL)
    OR (status IN ('RELEASED', 'EXPIRED') AND released_at IS NOT NULL)
);

CREATE INDEX reservation_due_idx ON reservation (expires_at) WHERE status = 'ACTIVE';
