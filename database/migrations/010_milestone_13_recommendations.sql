-- ========================================================
-- AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans
-- Migration: 010_milestone_13_recommendations.sql
-- Milestone 13: Intelligent Buyer–Artisan Matching & Recommendation System
-- Safe, repeatable, non-destructive migration
-- ========================================================

-- 1. Create 'buyer_preferences' table
CREATE TABLE IF NOT EXISTS buyer_preferences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    buyer_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    preferred_categories JSONB NOT NULL DEFAULT '[]'::jsonb,
    preferred_craft_types JSONB NOT NULL DEFAULT '[]'::jsonb,
    preferred_states JSONB NOT NULL DEFAULT '[]'::jsonb,
    preferred_languages JSONB NOT NULL DEFAULT '["en"]'::jsonb,
    min_price NUMERIC(10, 2),
    max_price NUMERIC(10, 2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_buyer_preferences_buyer_id ON buyer_preferences(buyer_id);

-- 2. Create 'product_interactions' table
CREATE TABLE IF NOT EXISTS product_interactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    interaction_type VARCHAR(50) NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_product_interactions_user_id ON product_interactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_product_interactions_product_id ON product_interactions(product_id);
CREATE INDEX IF NOT EXISTS idx_product_interactions_type ON product_interactions(interaction_type);

-- 3. Create 'recommendation_feedback' table
CREATE TABLE IF NOT EXISTS recommendation_feedback (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    buyer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    artisan_id UUID REFERENCES users(id) ON DELETE CASCADE,
    feedback_type VARCHAR(50) NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_rec_feedback_buyer_id ON recommendation_feedback(buyer_id);
CREATE INDEX IF NOT EXISTS idx_rec_feedback_product_id ON recommendation_feedback(product_id);
CREATE INDEX IF NOT EXISTS idx_rec_feedback_artisan_id ON recommendation_feedback(artisan_id);
CREATE INDEX IF NOT EXISTS idx_rec_feedback_type ON recommendation_feedback(feedback_type);

-- Unique constraints to prevent duplicate feedback of the same type
CREATE UNIQUE INDEX IF NOT EXISTS uq_rec_feedback_buyer_product_type 
    ON recommendation_feedback(buyer_id, product_id, feedback_type) 
    WHERE product_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_rec_feedback_buyer_artisan_type 
    ON recommendation_feedback(buyer_id, artisan_id, feedback_type) 
    WHERE artisan_id IS NOT NULL;
