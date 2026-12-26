-- Lets a client send the same request again without reserving twice.
ALTER TABLE reservation ADD COLUMN idempotency_key UUID;

ALTER TABLE reservation ADD CONSTRAINT reservation_idempotency_key_unique
    UNIQUE (owner_subject, idempotency_key);
