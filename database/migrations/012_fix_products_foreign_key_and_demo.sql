-- ========================================================
-- AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans
-- Migration: 012_fix_products_foreign_key_and_demo.sql
-- Milestone: Fix Product Marketplace Isolation & Integrity
-- ========================================================

-- 1. Ensure products.artisan_id is NOT NULL and CASCADE deletes
ALTER TABLE products 
    DROP CONSTRAINT IF EXISTS products_artisan_id_fkey;

ALTER TABLE products 
    ALTER COLUMN artisan_id SET NOT NULL;

ALTER TABLE products 
    ADD CONSTRAINT products_artisan_id_fkey 
    FOREIGN KEY (artisan_id) REFERENCES users(id) ON DELETE CASCADE;

-- 2. Add is_demo column to products for isolating demo/test items
ALTER TABLE products 
    ADD COLUMN IF NOT EXISTS is_demo BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_products_is_demo ON products(is_demo);
