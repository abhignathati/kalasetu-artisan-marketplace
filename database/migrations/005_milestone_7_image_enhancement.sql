-- ========================================================
-- AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans
-- Migration: 005_milestone_7_image_enhancement.sql
-- Safe, repeatable, non-destructive migration for Image Enhancement
-- ========================================================

-- 1. Ensure products table has original_image_url, enhanced_image_url, and image_enhancement_status
ALTER TABLE products ADD COLUMN IF NOT EXISTS original_image_url VARCHAR(500);
ALTER TABLE products ADD COLUMN IF NOT EXISTS enhanced_image_url VARCHAR(500);
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_enhancement_status VARCHAR(50) DEFAULT 'none';

-- 2. Create product_image_enhancements table
CREATE TABLE IF NOT EXISTS product_image_enhancements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    artisan_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    original_image_url VARCHAR(500) NOT NULL,
    enhanced_image_url VARCHAR(500) NOT NULL,
    enhancement_preset VARCHAR(50) DEFAULT 'balanced',
    enhancement_status VARCHAR(50) DEFAULT 'enhanced' CHECK (enhancement_status IN ('enhanced', 'selected_original', 'selected_enhanced')),
    applied_options JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Create indexes for fast querying and multi-tenant isolation
CREATE INDEX IF NOT EXISTS idx_enhancements_product_id ON product_image_enhancements(product_id);
CREATE INDEX IF NOT EXISTS idx_enhancements_artisan_id ON product_image_enhancements(artisan_id);
CREATE INDEX IF NOT EXISTS idx_enhancements_status ON product_image_enhancements(enhancement_status);
