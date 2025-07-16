import React, { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import {
  Container,
  Typography,
  Box,
  Paper,
  Card,
  CardContent,
  Tabs,
  Tab,
  List,
  ListItem,
  ListItemText,
  Button,
  Divider,
  CircularProgress,
  TextField,
  IconButton,
} from "@mui/material";
import { Delete as DeleteIcon } from '@mui/icons-material';
import { toast } from "react-toastify";

interface ClassDetails {
  id: number;
  subject: string;
  section: string;
  schedule: string;
  edp_code: string;
  class_name: string;
  class_code: string;
  description: string;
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

const TeacherClassroom = () => {
  const { classId } = useParams<{ classId: string }>();
  const [classDetails, setClassDetails] = useState<ClassDetails | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [tabValue, setTabValue] = useState(0);
  const [newAnnouncement, setNewAnnouncement] = useState({ title: '', content: '' });
  const [newAssignment, setNewAssignment] = useState({ title: '', description: '', dueDate: '' });
  const [comment, setComment] = useState<{ [key: number]: string }>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (classId) {
      fetchAll();
    }
    // eslint-disable-next-line
  }, [classId]);

  const fetchAll = async () => {
    setLoading(true);
    await Promise.all([
      fetchClassDetails(),
      fetchAnnouncements(),
      fetchAssignments(),
      fetchStudents(),
    ]);
    setLoading(false);
  };

  const fetchClassDetails = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      const response = await fetch(`http://localhost:8000/api/classes/details.php?id=${classId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setClassDetails(data);
    } catch {
      toast.error("Failed to load class details");
    }
  };

  const fetchAnnouncements = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      const response = await fetch(`http://localhost:8000/api/announcements/list.php?classId=${classId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setAnnouncements(data);
    } catch {
      toast.error("Failed to load announcements");
    }
  };

  const fetchAssignments = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      const response = await fetch(`http://localhost:8000/api/assignments/list.php?classId=${classId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setAssignments(data);
    } catch {
      toast.error("Failed to load assignments");
    }
  };

  const fetchStudents = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      const response = await fetch(`http://localhost:8000/api/students/list.php?classId=${classId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setStudents(data);
    } catch {
      toast.error("Failed to load students");
    }
  };

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => setTabValue(newValue);

  const handleAnnouncementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      const response = await fetch('http://localhost:8000/api/announcements/create.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ classId, ...newAnnouncement }),
      });
      if (!response.ok) throw new Error();
      toast.success('Announcement created');
      setNewAnnouncement({ title: '', content: '' });
      fetchAnnouncements();
    } catch {
      toast.error('Failed to create announcement');
    }
  };

  const handleAssignmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      const response = await fetch('http://localhost:8000/api/assignments/create.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ classId, ...newAssignment }),
      });
      if (!response.ok) throw new Error();
      toast.success('Assignment created');
      setNewAssignment({ title: '', description: '', dueDate: '' });
      fetchAssignments();
    } catch {
      toast.error('Failed to create assignment');
    }
  };

  const handleCommentChange = (assignmentId: number, value: string) => {
    setComment((prev) => ({ ...prev, [assignmentId]: value }));
  };

  if (loading || !classDetails) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ width: '100vw', minHeight: '100vh', bgcolor: '#f7f7fa', p: 0, m: 0 }}>
      <Box sx={{ maxWidth: 1200, mx: 'auto', py: 4 }}>
        <Paper elevation={3} sx={{ p: 3, width: '100%' }}>
          {/* Class Info */}
          <Typography variant="h4" gutterBottom>{classDetails.class_name}</Typography>
          <Box sx={{ mb: 2 }}>
            <Typography variant="subtitle1" color="textSecondary"><b>Subject:</b> {classDetails.subject}</Typography>
            <Typography variant="subtitle1" color="textSecondary"><b>Section:</b> {classDetails.section}</Typography>
            <Typography variant="subtitle1" color="textSecondary"><b>Schedule:</b> {classDetails.schedule}</Typography>
            <Typography variant="subtitle1" color="textSecondary"><b>Edp Code:</b> {classDetails.edp_code}</Typography>
            <Typography variant="subtitle1" color="textSecondary"><b>Class Code:</b> {classDetails.class_code}</Typography>
          </Box>
          {/* Tabs */}
          <Tabs value={tabValue} onChange={handleTabChange} sx={{ mb: 2 }}>
            <Tab label="Announcement" />
            <Tab label="Classwork" />
            <Tab label="People" />
            <Tab label="Grades" />
          </Tabs>
          {/* Tab Content */}
          {tabValue === 0 && (
            <Box>
              {/* Announcement Card */}
              <Card sx={{ mb: 2, bgcolor: '#f8bcbc' }}>
                <CardContent>
                  <Typography variant="h6">{classDetails.class_name} - {classDetails.class_code}</Typography>
                  <Typography variant="body2">{classDetails.schedule}</Typography>
                </CardContent>
              </Card>
              {/* New Announcement */}
              <form onSubmit={handleAnnouncementSubmit} style={{ marginBottom: 16 }}>
                <TextField
                  fullWidth
                  placeholder="Announce something in your class."
                  value={newAnnouncement.content}
                  onChange={e => setNewAnnouncement({ ...newAnnouncement, content: e.target.value })}
                  sx={{ bgcolor: '#fff', borderRadius: 1, mb: 2 }}
                />
                <Button type="submit" variant="contained">Post</Button>
              </form>
              {/* Announcements List */}
              {announcements.map((a) => (
                <Card key={a.id} sx={{ mb: 2 }}>
                  <CardContent>
                    <Typography variant="subtitle1">{a.title}</Typography>
                    <Typography variant="body2">{a.content}</Typography>
                    <Typography variant="caption" color="textSecondary">
                      {new Date(a.createdAt).toLocaleString()}
                    </Typography>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
          {tabValue === 1 && (
            <Box>
              {/* Assignments List */}
              <form onSubmit={handleAssignmentSubmit} style={{ marginBottom: 16 }}>
                <TextField
                  fullWidth
                  placeholder="Assignment Title"
                  value={newAssignment.title}
                  onChange={e => setNewAssignment({ ...newAssignment, title: e.target.value })}
                  sx={{ bgcolor: '#fff', borderRadius: 1, mb: 1 }}
                  required
                />
                <TextField
                  fullWidth
                  placeholder="Assignment Description"
                  value={newAssignment.description}
                  onChange={e => setNewAssignment({ ...newAssignment, description: e.target.value })}
                  sx={{ bgcolor: '#fff', borderRadius: 1, mb: 1 }}
                  required
                />
                <TextField
                  fullWidth
                  type="datetime-local"
                  value={newAssignment.dueDate}
                  onChange={e => setNewAssignment({ ...newAssignment, dueDate: e.target.value })}
                  sx={{ bgcolor: '#fff', borderRadius: 1, mb: 1 }}
                  required
                />
                <Button type="submit" variant="contained">Add Assignment</Button>
              </form>
              {assignments.map((assignment) => (
                <Card key={assignment.id} sx={{ mb: 2, bgcolor: '#bcbcf8' }}>
                  <CardContent>
                    <Typography variant="h6">{assignment.title}</Typography>
                    <Typography variant="body2">{assignment.description}</Typography>
                    <Typography variant="caption" color="textSecondary">
                      Due: {new Date(assignment.dueDate).toLocaleString()}
                    </Typography>
                    <Divider sx={{ my: 1 }} />
                    <TextField
                      fullWidth
                      placeholder="Write a comment"
                      value={comment[assignment.id] || ''}
                      onChange={e => handleCommentChange(assignment.id, e.target.value)}
                      sx={{ bgcolor: '#fff', borderRadius: 1 }}
                    />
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
                    <IconButton edge="end" aria-label="delete" onClick={() => {}}>
                      <DeleteIcon />
                    </IconButton>
                  }>
                    <ListItemText primary={`${student.firstName} ${student.lastName}`} secondary={student.email} />
                  </ListItem>
                ))}
              </List>
            </Box>
          )}
          {tabValue === 3 && (
            <Box>
              <Typography variant="h6">Grades</Typography>
              <Typography variant="body2" color="textSecondary">Grades functionality coming soon.</Typography>
            </Box>
          )}
        </Paper>
      </Box>
    </Box>
  );
};

export default TeacherClassroom;