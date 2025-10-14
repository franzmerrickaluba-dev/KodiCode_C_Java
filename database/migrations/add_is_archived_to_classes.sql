-- Add is_archived column to classes table
ALTER TABLE classes
ADD COLUMN is_archived TINYINT(1) NOT NULL DEFAULT 0 COMMENT '0 = active, 1 = archived';

-- Add index for better query performance
CREATE INDEX idx_classes_teacher_archived ON classes(teacher_id, is_archived);

-- Add is_archived column to assignments table to archive assignments when class is archived
ALTER TABLE assignments
ADD COLUMN is_archived TINYINT(1) NOT NULL DEFAULT 0 COMMENT '0 = active, 1 = archived';

-- Add index for better query performance
CREATE INDEX idx_assignments_class_archived ON assignments(class_id, is_archived);
