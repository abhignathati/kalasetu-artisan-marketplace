-- ========================================================
-- AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans
-- Migration: 002_milestone_4_dashboard.sql
-- Safe, repeatable, non-destructive migration for Milestone 4
-- ========================================================

-- 1. Ensure 'products' table has image_url and appropriate indexes
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url VARCHAR(500);

CREATE INDEX IF NOT EXISTS idx_products_artisan_id ON products(artisan_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
CREATE INDEX IF NOT EXISTS idx_products_created_at ON products(created_at DESC);

-- 2. Create 'buyer_enquiries' table if not exists
CREATE TABLE IF NOT EXISTS buyer_enquiries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    artisan_id UUID REFERENCES users(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    buyer_id UUID REFERENCES users(id) ON DELETE SET NULL,
    buyer_name VARCHAR(150),
    buyer_email VARCHAR(255),
    buyer_phone VARCHAR(20),
    message TEXT NOT NULL,
    status VARCHAR(50) DEFAULT 'new' CHECK (status IN ('new', 'responded', 'closed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_buyer_enquiries_artisan ON buyer_enquiries(artisan_id);
CREATE INDEX IF NOT EXISTS idx_buyer_enquiries_status ON buyer_enquiries(status);
