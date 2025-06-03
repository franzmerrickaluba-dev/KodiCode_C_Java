import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  Button,
  Paper,
  Card,
  CardContent,
  Tabs,
  Tab,
} from '@mui/material';
import { toast } from 'react-toastify';

interface Class {
  id: number;
  className: string;
  classCode: string;
  description: string;
  teacherName: string;
}

interface Announcement {
  id: number;
  title: string;
  content: string;
  createdAt: string;
}

interface Assignment {
  id: number;
  title: string;
  description: string;
  dueDate: string;
  createdAt: string;
}

const StudentDashboard = () => {
  const navigate = useNavigate();
  const [classes, setClasses] = useState<Class[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [tabValue, setTabValue] = useState(0);

  useEffect(() => {
    fetchClasses();
    fetchAnnouncements();
    fetchAssignments();
  }, []);

  const fetchClasses = async () => {
    try {
      const response = await fetch('http://localhost:8000/api/classes/student.php', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });
      const data = await response.json();
      if (response.ok) {
        setClasses(data);
      } else {
        toast.error(data.message || 'Failed to fetch classes');
      }
    } catch (error) {
      toast.error('An error occurred while fetching classes');
    }
  };

  const fetchAnnouncements = async () => {
    try {
      const response = await fetch('http://localhost:8000/api/announcements/student.php', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });
      const data = await response.json();
      if (response.ok) {
        setAnnouncements(data);
      } else {
        toast.error(data.message || 'Failed to fetch announcements');
      }
    } catch (error) {
      toast.error('An error occurred while fetching announcements');
    }
  };

  const fetchAssignments = async () => {
    try {
      const response = await fetch('http://localhost:8000/api/assignments/student.php', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });
      const data = await response.json();
      if (response.ok) {
        setAssignments(data);
      } else {
        toast.error(data.message || 'Failed to fetch assignments');
      }
    } catch (error) {
      toast.error('An error occurred while fetching assignments');
    }
  };

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  return (
    <Container maxWidth="md" sx={{ mt: 4, mb: 4 }}>
      <Paper elevation={3} sx={{ p: 3 }}>
        <Typography variant="h4" gutterBottom>
          Student Dashboard
        </Typography>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', mt: 3 }}>
          <Tabs value={tabValue} onChange={handleTabChange}>
            <Tab label="Classes" />
            <Tab label="Announcements" />
            <Tab label="Assignments" />
          </Tabs>
        </Box>
        <Box sx={{ mt: 2 }}>
          {tabValue === 0 && (
            <Box>
              <Typography variant="h6" gutterBottom>Enrolled Classes</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: 3 }}>
                {classes.map((classItem) => (
                  <Card key={classItem.id}>
                    <CardContent>
                      <Typography variant="h6">{classItem.className}</Typography>
                      <Typography variant="body2" color="textSecondary">
                        Code: {classItem.classCode}
                      </Typography>
                      <Typography variant="body2" color="textSecondary">
                        Teacher: {classItem.teacherName}
                      </Typography>
                      <Button variant="contained" color="primary" sx={{ mt: 2 }} onClick={() => navigate(`/student/classroom/${classItem.id}`)}>
                        View Class
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </Box>
            </Box>
          )}
          {tabValue === 1 && (
            <Box>
              <Typography variant="h6" gutterBottom>Announcements</Typography>
              {announcements.map((announcement) => (
                <Card key={announcement.id} sx={{ mt: 2 }}>
                  <CardContent>
                    <Typography variant="h6">{announcement.title}</Typography>
                    <Typography variant="body2">{announcement.content}</Typography>
                    <Typography variant="caption" color="textSecondary">
                      Posted: {new Date(announcement.createdAt).toLocaleString()}
                    </Typography>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
          {tabValue === 2 && (
            <Box>
              <Typography variant="h6" gutterBottom>Assignments</Typography>
              {assignments.map((assignment) => (
                <Card key={assignment.id} sx={{ mt: 2 }}>
                  <CardContent>
                    <Typography variant="h6">{assignment.title}</Typography>
                    <Typography variant="body2">{assignment.description}</Typography>
                    <Typography variant="caption" color="textSecondary">
                      Due: {new Date(assignment.dueDate).toLocaleString()}
                    </Typography>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </Box>
      </Paper>
    </Container>
  );
};

export default StudentDashboard; 