-- ========================================================
-- AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans
-- Migration: 004_milestone_6_ai_catalog.sql
-- Safe, repeatable, non-destructive migration for AI Catalog Generator
-- ========================================================

-- 1. Ensure products table has highlights, tags, and market_price_insights columns
ALTER TABLE products ADD COLUMN IF NOT EXISTS highlights TEXT[];
ALTER TABLE products ADD COLUMN IF NOT EXISTS tags TEXT[];
ALTER TABLE products ADD COLUMN IF NOT EXISTS market_price_insights TEXT;

-- 2. Create product_catalogs table
CREATE TABLE IF NOT EXISTS product_catalogs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    artisan_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    story TEXT,
    craft_category VARCHAR(100),
    materials TEXT[],
    dimensions VARCHAR(100),
    suggested_price NUMERIC(10, 2),
    highlights TEXT[],
    tags TEXT[],
    market_price_insights TEXT,
    language VARCHAR(10) DEFAULT 'en',
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'listed')),
    raw_ai_response JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_product_catalog_product_lang UNIQUE (product_id, language)
);

CREATE INDEX IF NOT EXISTS idx_catalogs_product_id ON product_catalogs(product_id);
CREATE INDEX IF NOT EXISTS idx_catalogs_artisan_id ON product_catalogs(artisan_id);
CREATE INDEX IF NOT EXISTS idx_catalogs_status ON product_catalogs(status);
