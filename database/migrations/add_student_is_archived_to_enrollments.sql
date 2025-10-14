-- Adds per-student archive flag on class_enrollments
ALTER TABLE class_enrollments
ADD COLUMN student_is_archived TINYINT(1) NOT NULL DEFAULT 0 AFTER status;
