ALTER TABLE reservation ADD COLUMN owner_subject VARCHAR(255);

-- Reservations made before authentication existed have no owner, so nobody could release
-- them any more. Release them here instead of locking up their stock forever.
WITH released AS (
    UPDATE reservation
    SET status = 'RELEASED', released_at = now()
    WHERE status = 'ACTIVE'
    RETURNING sku, quantity
)
UPDATE inventory
SET available_quantity = available_quantity + ownerless.quantity
FROM (SELECT sku, SUM(quantity) AS quantity FROM released GROUP BY sku) AS ownerless
WHERE inventory.sku = ownerless.sku;

ALTER TABLE reservation ADD CONSTRAINT reservation_active_has_owner
    CHECK (status = 'RELEASED' OR owner_subject IS NOT NULL);
