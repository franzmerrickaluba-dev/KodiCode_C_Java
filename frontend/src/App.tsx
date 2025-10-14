import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { ThemeProvider, createTheme } from '@mui/material';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Auth Pages
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import RegisterOptions from './pages/auth/RegisterOptions';

// Student Pages
import StudentDashboard from './pages/student/Dashboard';
import StudentClassroom from './pages/student/Classroom';
import StudentAnnouncements from './pages/student/Announcements';
import StudentAssignments from './pages/student/Assignments';
import StudentPeople from './pages/student/People';
import StudentGrades from './pages/student/Grades';
import StudentCalendar from './pages/student/Calendar'; 
import StudentProfile from './pages/student/Profile';
import JoinClass from './pages/student/JoinClass';
import Gradebook from './pages/student/Gradebook';
import StudentArchivedClasses from './pages/student/ArchivedClasses';

// Teacher Pages
import TeacherDashboard from './pages/teacher/Dashboard';
import TeacherClassroom from './pages/teacher/Classroom';
import TeacherAnnouncements from './pages/teacher/Announcements';
import TeacherAssignments from './pages/teacher/Assignments';
import TeacherPeople from './pages/teacher/People';
import TeacherCalendar from './pages/teacher/Calendar';
import TeacherProfile from './pages/teacher/Profile';
import TeacherSettings from './pages/teacher/Settings';
import CreateClass from './pages/teacher/CreateClass';
import ClassDetails from './pages/teacher/ClassDetails';
import ArchivedClasses from './pages/teacher/ArchivedClasses';
import TeacherGradebook from './pages/teacher/Gradebook';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';

const theme = createTheme({
  palette: {
    primary: {
      main: '#1976d2',
    },
    secondary: {
      main: '#dc004e',
    },
  },
});

function App() {
  return (
    <ThemeProvider theme={theme}>
      <Router>
        <Routes>
          {/* Auth Routes */}
          <Route path="/" element={<Login />} />
          <Route path="/register-options" element={<RegisterOptions />} />
          <Route path="/register/:role" element={<Register />} />

          {/* Student Routes */}
          <Route path="/student/dashboard" element={<StudentDashboard />} />
          <Route path="/student/classroom/:classId" element={<StudentClassroom />} />
          <Route path="/student/announcements" element={<StudentAnnouncements />} />
          <Route path="/student/assignments" element={<StudentAssignments />} />
          <Route path="/student/people" element={<StudentPeople />} />
          <Route path="/student/grades" element={<StudentGrades />} />
          <Route path="/student/calendar" element={<StudentCalendar />} />
          <Route path="/student/profile" element={<StudentProfile />} />
          <Route path="/student/join-class" element={<JoinClass />} />
          <Route path="/student/gradebook" element={<Gradebook />} />
          <Route path="/student/archive" element={<StudentArchivedClasses />} />

          {/* Teacher Routes */}
          <Route path="/teacher/dashboard" element={<TeacherDashboard />} />
          <Route path="/teacher/classroom/:classId" element={<TeacherClassroom />} />
          <Route path="/teacher/announcements" element={<TeacherAnnouncements />} />
          <Route path="/teacher/assignments" element={<TeacherAssignments />} />
          <Route path="/teacher/people" element={<TeacherPeople />} />
          <Route path="/teacher/calendar" element={<TeacherCalendar />} />
          <Route path="/teacher/gradebook" element={<TeacherGradebook />} />
          <Route path="/teacher/profile" element={<TeacherProfile />} />
          <Route path="/teacher/settings" element={<TeacherSettings />} />
          <Route path="/teacher/create-class" element={<CreateClass />} />
          <Route path="/teacher/classroom/:classId" element={<ClassDetails />} />
          <Route path="/teacher/archive" element={<ArchivedClasses />} />
          
          {/* Admin Routes */}
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
        </Routes>
        <ToastContainer />
      </Router>
    </ThemeProvider>
  );
}

export default App; 