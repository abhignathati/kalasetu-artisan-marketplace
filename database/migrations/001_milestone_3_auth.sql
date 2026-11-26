-- ========================================================
-- AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans
-- Migration: 001_milestone_3_auth.sql
-- Safe, repeatable, non-destructive migration for Milestone 3
-- ========================================================

-- Ensure uuid-ossp extension exists
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- --------------------------------------------------------
-- 1. Ensure 'users' table has correct columns and indexes
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    phone_number VARCHAR(20),
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('artisan', 'buyer', 'admin')),
    full_name VARCHAR(150) NOT NULL,
    preferred_language VARCHAR(20) DEFAULT 'en',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- --------------------------------------------------------
-- 2. Update 'artisan_profiles' table with onboarding fields safely
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS artisan_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    craft_type VARCHAR(100),
    community_or_region VARCHAR(150),
    bio TEXT,
    voice_onboarding_completed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Add Milestone 3 specific columns safely if they do not exist
ALTER TABLE artisan_profiles ADD COLUMN IF NOT EXISTS state VARCHAR(100);
ALTER TABLE artisan_profiles ADD COLUMN IF NOT EXISTS district VARCHAR(100);
ALTER TABLE artisan_profiles ADD COLUMN IF NOT EXISTS village_or_town VARCHAR(150);
ALTER TABLE artisan_profiles ADD COLUMN IF NOT EXISTS craft_category VARCHAR(100);
ALTER TABLE artisan_profiles ADD COLUMN IF NOT EXISTS years_of_experience INTEGER DEFAULT 0;
ALTER TABLE artisan_profiles ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE;
ALTER TABLE artisan_profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;

-- Ensure 1-to-1 relationship between user and artisan_profile
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'uq_artisan_profiles_user_id'
    ) THEN
        ALTER TABLE artisan_profiles ADD CONSTRAINT uq_artisan_profiles_user_id UNIQUE (user_id);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_artisan_profiles_user_id ON artisan_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_artisan_profiles_craft_category ON artisan_profiles(craft_category);

-- --------------------------------------------------------
-- 3. Create 'jwt_blocklist' table for server-side token revocation
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS jwt_blocklist (
    id SERIAL PRIMARY KEY,
    jti VARCHAR(36) NOT NULL UNIQUE,
    token_type VARCHAR(10) NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    revoked_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_jwt_blocklist_jti ON jwt_blocklist(jti);
CREATE INDEX IF NOT EXISTS idx_jwt_blocklist_expires_at ON jwt_blocklist(expires_at);
