-- Migration: Update source type from 'no-website' to 'client'
-- Date: 2025-01-08
-- Description: Updates the source type constraint and existing records to use 'client' instead of 'no-website'

-- Step 1: Drop existing constraints
ALTER TABLE leads DROP CONSTRAINT IF EXISTS leads_source_check;
ALTER TABLE search_runs DROP CONSTRAINT IF EXISTS search_runs_source_check;
ALTER TABLE saved_searches DROP CONSTRAINT IF EXISTS saved_searches_source_check;
ALTER TABLE ai_insights DROP CONSTRAINT IF EXISTS ai_insights_source_check;
ALTER TABLE rejected_leads DROP CONSTRAINT IF EXISTS rejected_leads_source_check;

-- Step 2: Update existing records
UPDATE leads SET source = 'client' WHERE source = 'no-website';
UPDATE search_runs SET source = 'client' WHERE source = 'no-website';
UPDATE saved_searches SET source = 'client' WHERE source = 'no-website';
UPDATE ai_insights SET source = 'client' WHERE source = 'no-website';
UPDATE rejected_leads SET source = 'client' WHERE source = 'no-website';

-- Step 3: Add new constraints with 'client' instead of 'no-website'
ALTER TABLE leads ADD CONSTRAINT leads_source_check CHECK (source IN ('website', 'client'));
ALTER TABLE search_runs ADD CONSTRAINT search_runs_source_check CHECK (source IN ('website', 'client'));
ALTER TABLE saved_searches ADD CONSTRAINT saved_searches_source_check CHECK (source IN ('website', 'client'));
ALTER TABLE ai_insights ADD CONSTRAINT ai_insights_source_check CHECK (source IN ('website', 'client'));
ALTER TABLE rejected_leads ADD CONSTRAINT rejected_leads_source_check CHECK (source IN ('website', 'client'));
