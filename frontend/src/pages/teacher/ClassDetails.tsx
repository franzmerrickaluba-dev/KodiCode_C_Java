import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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
  TextField,
  List,
  ListItem,
  ListItemText,
  IconButton,
} from '@mui/material';
import { Delete as DeleteIcon } from '@mui/icons-material';
import { toast } from 'react-toastify';

interface ClassDetails {
  id: number;
  className: string;
  classCode: string;
  description: string;
  createdAt: string;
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

interface Student {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
}

const ClassDetails = () => {
  const { classId } = useParams<{ classId: string }>();
  const navigate = useNavigate();
  const [classDetails, setClassDetails] = useState<ClassDetails | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [tabValue, setTabValue] = useState(0);
  const [newAnnouncement, setNewAnnouncement] = useState({ title: '', content: '' });
  const [newAssignment, setNewAssignment] = useState({ title: '', description: '', dueDate: '' });

  useEffect(() => {
    fetchClassDetails();
    fetchAnnouncements();
    fetchAssignments();
    fetchStudents();
  }, [classId]);

  const fetchClassDetails = async () => {
    try {
      const response = await fetch(`http://localhost:8000/api/classes/details.php?id=${classId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });
      const data = await response.json();
      if (response.ok) {
        setClassDetails(data);
      } else {
        toast.error(data.message || 'Failed to fetch class details');
      }
    } catch (error) {
      toast.error('An error occurred while fetching class details');
    }
  };

  const fetchAnnouncements = async () => {
    try {
      const response = await fetch(`http://localhost:8000/api/announcements/list.php?classId=${classId}`, {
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
      const response = await fetch(`http://localhost:8000/api/assignments/list.php?classId=${classId}`, {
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

  const fetchStudents = async () => {
    try {
      const response = await fetch(`http://localhost:8000/api/students/list.php?classId=${classId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });
      const data = await response.json();
      if (response.ok) {
        setStudents(data);
      } else {
        toast.error(data.message || 'Failed to fetch students');
      }
    } catch (error) {
      toast.error('An error occurred while fetching students');
    }
  };

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleAnnouncementSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const response = await fetch('http://localhost:8000/api/announcements/create.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          classId,
          title: newAnnouncement.title,
          content: newAnnouncement.content,
        }),
      });
      const data = await response.json();
      if (response.ok) {
        toast.success('Announcement created successfully');
        setNewAnnouncement({ title: '', content: '' });
        fetchAnnouncements();
      } else {
        toast.error(data.message || 'Failed to create announcement');
      }
    } catch (error) {
      toast.error('An error occurred while creating the announcement');
    }
  };

  const handleAssignmentSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const response = await fetch('http://localhost:8000/api/assignments/create.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          classId,
          title: newAssignment.title,
          description: newAssignment.description,
          dueDate: newAssignment.dueDate,
        }),
      });
      const data = await response.json();
      if (response.ok) {
        toast.success('Assignment created successfully');
        setNewAssignment({ title: '', description: '', dueDate: '' });
        fetchAssignments();
      } else {
        toast.error(data.message || 'Failed to create assignment');
      }
    } catch (error) {
      toast.error('An error occurred while creating the assignment');
    }
  };

  const handleRemoveStudent = async (studentId: number) => {
    try {
      const response = await fetch('http://localhost:8000/api/students/remove.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          classId,
          studentId,
        }),
      });
      const data = await response.json();
      if (response.ok) {
        toast.success('Student removed successfully');
        fetchStudents();
      } else {
        toast.error(data.message || 'Failed to remove student');
      }
    } catch (error) {
      toast.error('An error occurred while removing the student');
    }
  };

  if (!classDetails) {
    return <Typography>Loading...</Typography>;
  }

  return (
    <Container maxWidth="md" sx={{ mt: 4, mb: 4 }}>
      <Paper elevation={3} sx={{ p: 3 }}>
        <Typography variant="h4" gutterBottom>
          {classDetails.className}
        </Typography>
        <Typography variant="subtitle1" color="textSecondary" gutterBottom>
          Class Code: {classDetails.classCode}
        </Typography>
        <Typography variant="body1" paragraph>
          {classDetails.description}
        </Typography>
        <Typography variant="caption" color="textSecondary">
          Created: {new Date(classDetails.createdAt).toLocaleString()}
        </Typography>
        <Box sx={{ borderBottom: 1, borderColor: 'divider', mt: 3 }}>
          <Tabs value={tabValue} onChange={handleTabChange}>
            <Tab label="Announcements" />
            <Tab label="Assignments" />
            <Tab label="Students" />
          </Tabs>
        </Box>
        <Box sx={{ mt: 2 }}>
          {tabValue === 0 && (
            <Box>
              <Typography variant="h6" gutterBottom>Create Announcement</Typography>
              <form onSubmit={handleAnnouncementSubmit}>
                <TextField
                  label="Title"
                  variant="outlined"
                  fullWidth
                  margin="normal"
                  value={newAnnouncement.title}
                  onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })}
                  required
                />
                <TextField
                  label="Content"
                  variant="outlined"
                  fullWidth
                  margin="normal"
                  multiline
                  rows={4}
                  value={newAnnouncement.content}
                  onChange={(e) => setNewAnnouncement({ ...newAnnouncement, content: e.target.value })}
                  required
                />
                <Button type="submit" variant="contained" color="primary" sx={{ mt: 2 }}>
                  Post Announcement
                </Button>
              </form>
              <Typography variant="h6" sx={{ mt: 4 }}>Announcements</Typography>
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
          {tabValue === 1 && (
            <Box>
              <Typography variant="h6" gutterBottom>Create Assignment</Typography>
              <form onSubmit={handleAssignmentSubmit}>
                <TextField
                  label="Title"
                  variant="outlined"
                  fullWidth
                  margin="normal"
                  value={newAssignment.title}
                  onChange={(e) => setNewAssignment({ ...newAssignment, title: e.target.value })}
                  required
                />
                <TextField
                  label="Description"
                  variant="outlined"
                  fullWidth
                  margin="normal"
                  multiline
                  rows={4}
                  value={newAssignment.description}
                  onChange={(e) => setNewAssignment({ ...newAssignment, description: e.target.value })}
                  required
                />
                <TextField
                  label="Due Date"
                  variant="outlined"
                  fullWidth
                  margin="normal"
                  type="datetime-local"
                  value={newAssignment.dueDate}
                  onChange={(e) => setNewAssignment({ ...newAssignment, dueDate: e.target.value })}
                  required
                />
                <Button type="submit" variant="contained" color="primary" sx={{ mt: 2 }}>
                  Post Assignment
                </Button>
              </form>
              <Typography variant="h6" sx={{ mt: 4 }}>Assignments</Typography>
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
          {tabValue === 2 && (
            <Box>
              <Typography variant="h6" gutterBottom>Enrolled Students</Typography>
              <List>
                {students.map((student) => (
                  <ListItem key={student.id} secondaryAction={
                    <IconButton edge="end" aria-label="delete" onClick={() => handleRemoveStudent(student.id)}>
                      <DeleteIcon />
                    </IconButton>
                  }>
                    <ListItemText primary={`${student.firstName} ${student.lastName}`} secondary={student.email} />
                  </ListItem>
                ))}
              </List>
            </Box>
          )}
        </Box>
      </Paper>
    </Container>
  );
};

export default ClassDetails; 