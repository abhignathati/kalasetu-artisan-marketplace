-- ========================================================
-- AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans
-- Database Initialization Schema (PostgreSQL 18)
-- Database Name: artisan_marketplace
-- ========================================================

-- Ensure standard uuid generation is available
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- --------------------------------------------------------
-- 1. System Health & Milestone Verification Table
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS system_checks (
    id SERIAL PRIMARY KEY,
    check_name VARCHAR(100) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'healthy',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Insert baseline health check record
INSERT INTO system_checks (check_name, status)
VALUES ('milestone_2_initialization', 'verified')
ON CONFLICT DO NOTHING;

-- --------------------------------------------------------
-- 2. User Accounts Foundation (Artisans, Buyers, Admins)
-- Prepared for Milestone 3+ Authentication
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE,
    phone_number VARCHAR(20) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('artisan', 'buyer', 'admin')),
    full_name VARCHAR(150) NOT NULL,
    preferred_language VARCHAR(20) DEFAULT 'en',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- --------------------------------------------------------
-- 3. Artisan Profiles Foundation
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

-- --------------------------------------------------------
-- 4. Product Categories Foundation
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Seed initial traditional craft categories
INSERT INTO categories (name, description) VALUES
    ('Handloom & Textiles', 'Hand-woven fabrics, sarees, dupattas, and shawls'),
    ('Pottery & Ceramics', 'Traditional terracotta, clay pottery, and stoneware'),
    ('Woodcraft & Carving', 'Hand-carved wooden decor, utensils, and artifacts'),
    ('Metal Craft', 'Brass, copper, bell metal, and iron handicrafts'),
    ('Jewelry & Beadwork', 'Traditional and ethnic handcrafted jewelry')
ON CONFLICT (name) DO NOTHING;

-- --------------------------------------------------------
-- 5. Products & Smart Catalogs Foundation
-- --------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    artisan_id UUID REFERENCES users(id) ON DELETE SET NULL,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    story TEXT,
    description TEXT,
    dimensions VARCHAR(100),
    materials TEXT[],
    base_price NUMERIC(10, 2),
    suggested_market_price NUMERIC(10, 2),
    currency VARCHAR(10) DEFAULT 'INR',
    stock_quantity INTEGER DEFAULT 1,
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'cataloged', 'listed', 'archived')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_products_artisan ON products(artisan_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);

