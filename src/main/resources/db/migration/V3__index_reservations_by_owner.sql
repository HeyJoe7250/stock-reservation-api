-- The stock page asks for the active reservations of one user every few seconds.
CREATE INDEX reservation_owner_idx ON reservation (owner_subject, status, created_at);
