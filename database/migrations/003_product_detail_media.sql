-- Seller-managed product details and up to four gallery image URLs.
-- Apply after 002_marketplace_catalog.sql.
BEGIN;

ALTER TABLE products
    ADD COLUMN image_urls TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN features TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE products
SET image_urls = ARRAY[image_url]
WHERE image_url IS NOT NULL AND image_url <> '';

COMMIT;
