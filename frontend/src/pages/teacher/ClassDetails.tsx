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
  ListItemButton,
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
  const [allStudents, setAllStudents] = useState<Student[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [tabValue, setTabValue] = useState(0);
  const [newAnnouncement, setNewAnnouncement] = useState({ title: '', content: '' });
  const [newAssignment, setNewAssignment] = useState({ title: '', description: '', dueDate: '' });
  const [inviteStudent, setInviteStudent] = useState({ studentId: '' });

  useEffect(() => {
    fetchClassDetails();
    fetchAnnouncements();
    fetchAssignments();
    fetchStudents();
    fetchAllStudents();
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
        setAllStudents(data); // Also set all students
      } else {
        toast.error(data.message || 'Failed to fetch students');
      }
    } catch (error) {
      toast.error('An error occurred while fetching students');
    }
  };

  const fetchAllStudents = async () => {
    try {
      const response = await fetch('http://localhost:8000/api/students/all.php', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });
      const data = await response.json();
      if (response.ok) {
        setAllStudents(data);
      }
    } catch (error) {
      // Optionally handle error
    }
  };

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleAnnouncementSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newAnnouncement.title.trim()) {
      toast.error("Title is required.");
      return;
    }
    if (!newAnnouncement.content.trim()) {
      toast.error("Content is required.");
      return;
    }
    try {
      const response = await fetch('http://localhost:8000/api/announcements/create.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          classId: Number(classId),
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
    if (!newAssignment.title.trim()) {
      toast.error("Title is required.");
      return;
    }
    if (!newAssignment.description.trim()) {
      toast.error("Description is required.");
      return;
    }
    if (!newAssignment.dueDate.trim()) {
      toast.error("Due date is required.");
      return;
    }
    try {
      const response = await fetch('http://localhost:8000/api/assignments/create.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          classId: Number(classId), // Ensure this is a number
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

  const handleInviteStudent = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!inviteStudent.studentId.trim()) {
      toast.error("Student ID is required.");
      return;
    }
    try {
      const response = await fetch('http://localhost:8000/api/students/invite.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({
          classId,
          studentId: inviteStudent.studentId,
        }),
      });
      const data = await response.json();
      if (response.ok) {
        toast.success('Student invited successfully');
        setInviteStudent({ studentId: '' });
        fetchStudents();
      } else {
        toast.error(data.message || 'Failed to invite student');
      }
    } catch (error) {
      toast.error('An error occurred while inviting the student');
    }
  };

  const filteredStudents = allStudents.filter(student =>
    `${student.firstName} ${student.lastName}`.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
                  label="Announcement"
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
              <Typography variant="h6" gutterBottom>Invite Student</Typography>
              <form onSubmit={handleInviteStudent}>
                <TextField
                  label="Student ID"
                  variant="outlined"
                  fullWidth
                  margin="normal"
                  value={inviteStudent.studentId}
                  onChange={(e) => setInviteStudent({ studentId: e.target.value })}
                  placeholder="Enter Student ID"
                  sx={{ mb: 2 }}
                />
                <Typography align="center" sx={{ my: 1 }}>or</Typography>
                <TextField
                  label="Search by Name"
                  variant="outlined"
                  fullWidth
                  margin="normal"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Type to search students"
                  sx={{ mb: 2 }}
                />
                <List sx={{ maxHeight: 150, overflow: 'auto', mb: 2 }}>
                  {allStudents
                    .filter(s =>
                      !students.some(enrolled => enrolled.id === s.id) &&
                      (`${s.firstName} ${s.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()))
                    )
                    .map(s => (
                      <ListItem
                        key={s.id}
                        disablePadding
                      >
                        <ListItemButton
                          onClick={() => setInviteStudent({ studentId: String(s.id) })}
                          selected={inviteStudent.studentId === String(s.id)}
                        >
                          <ListItemText primary={`${s.firstName} ${s.lastName}`} secondary={s.email} />
                        </ListItemButton>
                      </ListItem>
                    ))}
                </List>
                <Button type="submit" variant="contained" color="primary" sx={{ mt: 1 }}>
                  Invite
                </Button>
              </form>
              <TextField
                label="Search Students"
                variant="outlined"
                fullWidth
                margin="normal"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <List>
                {filteredStudents.map((student) => (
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