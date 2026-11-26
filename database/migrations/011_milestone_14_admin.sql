-- ========================================================
-- AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans
-- Migration: 011_milestone_14_admin.sql
-- Milestone 14: Admin Dashboard & Complete Platform Management
-- Safe, repeatable, non-destructive migration
-- ========================================================

-- 1. Extend 'users' table with account active status
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
CREATE INDEX IF NOT EXISTS idx_users_is_active ON users(is_active);

-- 2. Extend 'artisan_profiles' table with verification status and moderation notes
ALTER TABLE artisan_profiles ADD COLUMN IF NOT EXISTS verification_status VARCHAR(50) NOT NULL DEFAULT 'unverified';
ALTER TABLE artisan_profiles ADD COLUMN IF NOT EXISTS moderation_notes TEXT;
CREATE INDEX IF NOT EXISTS idx_artisan_profiles_verification ON artisan_profiles(verification_status);

-- 3. Extend 'products' table with moderation notes and update status check constraint
ALTER TABLE products ADD COLUMN IF NOT EXISTS moderation_notes TEXT;
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_status_check;
ALTER TABLE products ADD CONSTRAINT products_status_check 
    CHECK (status IN ('draft', 'cataloged', 'listed', 'archived', 'approved', 'rejected', 'flagged', 'pending_approval'));

-- 4. Create 'admin_audit_logs' table
CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action_type VARCHAR(100) NOT NULL,
    target_entity_type VARCHAR(50) NOT NULL,
    target_entity_id VARCHAR(100),
    description TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_admin_id ON admin_audit_logs(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_action_type ON admin_audit_logs(action_type);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_entity ON admin_audit_logs(target_entity_type, target_entity_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON admin_audit_logs(created_at DESC);
