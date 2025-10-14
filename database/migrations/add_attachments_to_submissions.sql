-- Add attachments column to submissions table
ALTER TABLE submissions 
ADD COLUMN attachments TEXT DEFAULT NULL 
AFTER code;

-- Verify the column was added
DESCRIBE submissions;
