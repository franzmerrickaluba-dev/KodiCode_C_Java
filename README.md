# Kodi Code - Programming Plagiarism Detection System

A comprehensive plagiarism detection system for programming assignments, supporting C and Java languages.

## Project Structure

```
kodi-code/
├── frontend/           # React + Vite frontend
├── backend/           # PHP API backend
└── database/          # Database schemas and migrations
```

## Features

### Student Features
- Registration and Login
- Join Classes
- View Announcements
- Submit Assignments
- View Grades
- Manage Profile
- View Class Calendar
- Access Class Materials

### Teacher Features
- Registration and Login
- Create Classes
- Post Announcements
- Create Assignments
- Grade Submissions
- Manage Students
- View Calendar
- Manage Profile

## Technology Stack

- Frontend: React + Vite
- Backend: PHP API
- Database: MySQL (phpMyAdmin)
- Authentication: JWT

## Setup Instructions

### Frontend Setup
1. Navigate to frontend directory
2. Install dependencies: `npm install`
3. Start development server: `npm run dev`

### Backend Setup
1. Navigate to backend directory
2. Configure database connection in `config/database.php`
3. Start PHP server: `php -S localhost:8000`

### Database Setup
1. Import database schema from `database/schema.sql`
2. Configure database credentials in backend config

## API Documentation

API documentation is available in the `backend/docs` directory.

## License

MIT License 