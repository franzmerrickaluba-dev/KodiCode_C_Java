-- Add plagiarism_data column to submissions table
ALTER TABLE submissions 
ADD COLUMN plagiarism_data JSON DEFAULT NULL,
ADD COLUMN similarity_score DECIMAL(5,2) DEFAULT NULL,
ADD INDEX idx_similarity_score (similarity_score);

-- Add a table to store detailed plagiarism reports if needed
CREATE TABLE IF NOT EXISTS plagiarism_reports (
    id INT AUTO_INCREMENT PRIMARY KEY,
    submission_id INT NOT NULL,
    compared_submission_id INT NOT NULL,
    similarity_score DECIMAL(5,2) NOT NULL,
    common_sequences JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE,
    FOREIGN KEY (compared_submission_id) REFERENCES submissions(id) ON DELETE CASCADE,
    INDEX idx_submission (submission_id),
    INDEX idx_compared_submission (compared_submission_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
