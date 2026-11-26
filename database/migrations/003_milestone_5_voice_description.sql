-- ========================================================
-- AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans
-- Migration: 003_milestone_5_voice_description.sql
-- Safe, repeatable, non-destructive migration for Milestone 5 Voice Descriptions
-- ========================================================

-- Add original voice transcript and language columns to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS voice_description TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS description_language VARCHAR(10) DEFAULT 'en';

-- Create index on language for localized catalog queries
CREATE INDEX IF NOT EXISTS idx_products_language ON products(description_language);
