-- Add is_archived column to classes table
ALTER TABLE classes 
ADD COLUMN is_archived BOOLEAN DEFAULT FALSE;

-- Update class_enrollments to use the new is_archived column
UPDATE class_enrollments 
SET status = 'active' 
WHERE status = 'archived';

-- Drop the status column as it's no longer needed
ALTER TABLE class_enrollments
DROP COLUMN status;
