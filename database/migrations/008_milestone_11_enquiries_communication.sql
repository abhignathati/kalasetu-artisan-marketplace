-- ========================================================
-- AI-Driven Market Linkage & Smart Cataloging for Marginalized Artisans
-- Migration: 008_milestone_11_enquiries_communication.sql
-- Milestone 11: Buyer Enquiries, Conversation System & Notifications
-- Safe, repeatable, non-destructive migration
-- ========================================================

-- 1. Extend 'buyer_enquiries' table
ALTER TABLE buyer_enquiries ADD COLUMN IF NOT EXISTS subject VARCHAR(255);
ALTER TABLE buyer_enquiries ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;

-- Update existing status check constraint on buyer_enquiries
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'buyer_enquiries_status_check'
    ) THEN
        ALTER TABLE buyer_enquiries DROP CONSTRAINT buyer_enquiries_status_check;
    END IF;
END $$;

ALTER TABLE buyer_enquiries ADD CONSTRAINT buyer_enquiries_status_check
CHECK (status IN ('pending', 'new', 'responded', 'in_discussion', 'accepted', 'rejected', 'closed'));

ALTER TABLE buyer_enquiries ALTER COLUMN status SET DEFAULT 'pending';

-- Migrate existing 'new' status to 'pending'
UPDATE buyer_enquiries SET status = 'pending' WHERE status = 'new';

-- Ensure indexes on buyer_enquiries
CREATE INDEX IF NOT EXISTS idx_buyer_enquiries_buyer_id ON buyer_enquiries(buyer_id);
CREATE INDEX IF NOT EXISTS idx_buyer_enquiries_created_at ON buyer_enquiries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_buyer_enquiries_updated_at ON buyer_enquiries(updated_at DESC);


-- 2. Create 'enquiry_messages' table for conversation history
CREATE TABLE IF NOT EXISTS enquiry_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    enquiry_id UUID NOT NULL REFERENCES buyer_enquiries(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sender_role VARCHAR(20) NOT NULL CHECK (sender_role IN ('buyer', 'artisan', 'admin')),
    recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_enquiry_messages_enquiry_id ON enquiry_messages(enquiry_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_enquiry_messages_recipient_read ON enquiry_messages(recipient_id, is_read);


-- 3. Create 'enquiry_status_history' table for transition tracking
CREATE TABLE IF NOT EXISTS enquiry_status_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    enquiry_id UUID NOT NULL REFERENCES buyer_enquiries(id) ON DELETE CASCADE,
    changed_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    old_status VARCHAR(50),
    new_status VARCHAR(50) NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_enquiry_status_history_enquiry_id ON enquiry_status_history(enquiry_id, created_at ASC);


-- 4. Create 'notifications' table for in-app alert system
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    enquiry_id UUID REFERENCES buyer_enquiries(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications(user_id, created_at DESC);
