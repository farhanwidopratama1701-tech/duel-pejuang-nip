-- ============================================================
-- Migration: Add Structured Pembahasan Support
-- Date: 2026-12-15
-- Purpose: Enable clean, formatted pembahasan rendering
-- ============================================================

-- Add new JSONB column for structured pembahasan
-- Keep existing 'pembahasan' TEXT as fallback
ALTER TABLE questions
ADD COLUMN IF NOT EXISTS pembahasan_structured JSONB;

-- Create index for faster JSONB queries
CREATE INDEX IF NOT EXISTS idx_questions_pembahasan_structured
ON questions USING GIN (pembahasan_structured);

-- Add comment for documentation
COMMENT ON COLUMN questions.pembahasan_structured IS
'Structured JSON format for clean pembahasan rendering. Schema: { correctAnswer, correctScore, correctReasoning, optionAnalyses[], keyLesson }';

-- Note: Old 'pembahasan' column remains for backward compatibility
-- Migration script will gradually populate pembahasan_structured
