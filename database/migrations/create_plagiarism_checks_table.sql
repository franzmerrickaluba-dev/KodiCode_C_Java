-- Create plagiarism_checks table
CREATE TABLE IF NOT EXISTS `plagiarism_checks` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `submission1_id` int(11) NOT NULL,
  `submission2_id` int(11) NOT NULL,
  `similarity_score` float NOT NULL,
  `is_plagiarism` tinyint(1) NOT NULL DEFAULT 0,
  `details` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_comparison` (`submission1_id`, `submission2_id`),
  KEY `submission1_id` (`submission1_id`),
  KEY `submission2_id` (`submission2_id`),
  CONSTRAINT `fk_plagiarism_submission1` FOREIGN KEY (`submission1_id`) REFERENCES `submissions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_plagiarism_submission2` FOREIGN KEY (`submission2_id`) REFERENCES `submissions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
