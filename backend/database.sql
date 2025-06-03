-- Create the database
CREATE DATABASE IF NOT EXISTS kodi_code;
USE kodi_code;

-- Create users table
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    role ENUM('student', 'teacher') NOT NULL,
    token VARCHAR(64) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add token column if it doesn't exist
ALTER TABLE users ADD COLUMN IF NOT EXISTS token VARCHAR(64) DEFAULT NULL; 