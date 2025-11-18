import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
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
  Divider,
  CircularProgress,
  Button,
  AppBar,
  Toolbar,
  IconButton,
  TextField,
  InputAdornment,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Chip,
  Stack,
  Alert,
  Avatar,
} from "@mui/material";
import { ArrowBack, Assignment as AssignmentIcon, AttachFile, Send, Close as CloseIcon } from "@mui/icons-material";
import { toast } from "react-toastify";

const API = (import.meta as any).env?.VITE_API_BASE_URL || '';

interface ClassDetails {
  id: number;
  className: string;
  classCode: string;
  description: string;
  schedule?: string;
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
  attachmentPath?: string;
  attachments?: Array<{ url: string; path: string; name: string }>;
  status?: 'pending' | 'submitted' | 'graded';
  grade?: number;
  teacherScore?: number;
  feedback?: string;
  plagiarism?: {
    originality_score: number;
    similarity_rank: number;
    jaccard_similarity: number;
  };
  rubric?: any;
  submission?: {
    id: number;
    textAnswer: string;
    attachments: string[];
    submittedAt: string;
  };
}

interface Student {
  id?: number;
  name?: string;
  firstName?: string;
  lastName?: string;
  email: string;
  role: 'Teacher' | 'Student';
  status?: string;
}

interface Material {
  id: number;
  title: string;
  description: string;
  file_url: string;
  uploaded_at: string;
}

const StudentClassroom = () => {
  const { classId } = useParams<{ classId: string }>();
  const navigate = useNavigate();
  const [classDetails, setClassDetails] = useState<ClassDetails | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [tabValue, setTabValue] = useState(0);
  const [loading, setLoading] = useState(true);
  const [peopleQuery, setPeopleQuery] = useState('');
  // Comments state
  const [commentsByAnnouncement, setCommentsByAnnouncement] = useState<Record<number, Array<{ id:number; content:string; createdAt:string; userId:number; firstName?:string; lastName?:string; email?:string }>>>({});
  const [newComment, setNewComment] = useState<Record<number, string>>({});
  // Assignment comments (view-only for students)
  const [assignmentComments, setAssignmentComments] = useState<Record<number, Array<{ id:number; content:string; createdAt:string; userId:number; firstName?:string; lastName?:string; email?:string }>>>({});
  
  // Assignment submission states
  const [submissionDialog, setSubmissionDialog] = useState<{ open: boolean; assignment: Assignment | null }>({ open: false, assignment: null });
  const [submissionText, setSubmissionText] = useState('');
  const [submissionFiles, setSubmissionFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [snackbar, setSnackbar] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'error' | 'info' | 'warning';
   }>({ open: false, message: '', severity: 'info' });
  const [expandedAssignment, setExpandedAssignment] = useState<number | null>(null);
  const [expandedGradeId, setExpandedGradeId] = useState<number | null>(null);
  const [gradeDetailsByAssignment, setGradeDetailsByAssignment] = useState<Record<number, { answer: string; matchingLines: string[] }>>({});
  const [gradeDetailsLoadingId, setGradeDetailsLoadingId] = useState<number | null>(null);

  // Resolve a userId to a display name using class roster
  const getDisplayName = (id?: number, firstName?: string, lastName?: string, email?: string) => {
    if (id) {
      const s = students.find(p => p.id === id);
      if (s) {
        const full = s.name || `${s.firstName || ''} ${s.lastName || ''}`.trim();
        if (full) return full;
      }
    }
    const fallback = `${(firstName || '').trim()} ${(lastName || '').trim()}`.trim();
    return fallback || email || 'User';
  };

  // Filtered members for People tab
  const filteredMembers = students.filter((p) => {
    const q = peopleQuery.trim().toLowerCase();
    if (!q) return true;
    const name = (p.name || `${p.firstName || ''} ${p.lastName || ''}`).toLowerCase();
    const email = (p.email || '').toLowerCase();
    const role = (p.role || '').toLowerCase();
    return name.includes(q) || email.includes(q) || role.includes(q);
  });

  useEffect(() => {
    if (classId) {
      fetchAll();
    }
  }, [classId]);

  // Load comments when an assignment is expanded
  useEffect(() => {
    if (expandedAssignment != null) {
      fetchAssignmentComments(expandedAssignment);
    }
  }, [expandedAssignment]);

  const fetchAll = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchClassDetails(),
        fetchAnnouncements(),
        fetchStudents(),
      ]);
      // Load assignments first, then merge submissions into them
      await fetchAssignments();
      await fetchSubmissionsAndMerge();
    } finally {
      setLoading(false);
    }
  };

  const fetchClassDetails = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      
      const response = await fetch(`${API}/api/classes/student.php`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (!response.ok) throw new Error();
      const classes = await response.json();
      const currentClass = classes.find((c: any) => c.id === parseInt(classId!));
      if (currentClass) {
        setClassDetails(currentClass);
      }
    } catch {
      toast.error("Failed to load class details");
    }
  };

  // Fetch student's submissions and merge into current assignments
  const fetchSubmissionsAndMerge = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API}/api/submissions/student.php`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : { status: 'error' };
      if (!res.ok || data.status !== 'success') return;
      const subs: any[] = Array.isArray(data.data) ? data.data : [];
      const byAssignment: Record<number, any> = {};
      subs.forEach((s) => {
        const assignmentId = s.assignment_id || s.assignmentId;
        if (!assignmentId) return;
        const answer = s.answer ?? s.answer_text ?? s.code ?? '';
        const submittedAt = s.submitted_at || s.created_at || s.updated_at || new Date().toISOString();
        let attachments: string[] = [];
        try {
          if (typeof s.attachments === 'string') {
            attachments = JSON.parse(s.attachments);
          } else if (Array.isArray(s.attachments)) {
            attachments = s.attachments;
          }
        } catch {}
        byAssignment[assignmentId] = {
          id: s.id,
          textAnswer: answer || '',
          attachments: attachments || [],
          submittedAt: submittedAt,
        };
      });
      setAssignments(prev => prev.map(a => ({
        ...a,
        submission: byAssignment[a.id] ? byAssignment[a.id] : a.submission,
        status: byAssignment[a.id] ? (a.status === 'graded' ? 'graded' : 'submitted') : a.status,
      })));
    } catch (e) {
      // silent merge failure
    }
  };

  const fetchAnnouncements = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token || !classId) return;
      
      const response = await fetch(`${API}/api/announcements/student.php?classId=${classId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (!response.ok) throw new Error();
      const result = await response.json();
      setAnnouncements(result.data || []);
      // After setting announcements, fetch comments for each one
      const anns = (result.data || []) as Announcement[];
      anns.forEach(a => fetchComments(a.id));
    } catch (error) {
      console.error('Announcements fetch error:', error);
      toast.error("Failed to load announcements");
    }
  };

  const fetchComments = async (announcementId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API}/api/announcements/comments/list.php?announcementId=${announcementId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : { status: 'error' };
      if (res.ok && data.status === 'success') {
        setCommentsByAnnouncement(prev => ({ ...prev, [announcementId]: data.data || [] }));
      }
    } catch (e) {
      // silent fail per-announcement
    }
  };

  const fetchAssignmentComments = async (assignmentId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API}/api/assignments/comments/list.php?assignmentId=${assignmentId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : { status: 'error' };
      if (res.ok && data.status === 'success') {
        setAssignmentComments(prev => ({ ...prev, [assignmentId]: Array.isArray(data.data) ? data.data : [] }));
      }
    } catch {}
  };

  const postComment = async (announcementId: number) => {
    const content = (newComment[announcementId] || '').trim();
    if (!content) return;
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API}/api/announcements/comments/create.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ announcementId, content })
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to post');
      setNewComment(prev => ({ ...prev, [announcementId]: '' }));
      fetchComments(announcementId);
    } catch (e:any) {
      toast.error(e.message || 'Failed to post comment');
    }
  };

  const fetchAssignments = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      
      const response = await fetch(`${API}/api/assignments/student.php`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      const raw = await response.text();
      let data: any = null;
      try {
        data = raw ? JSON.parse(raw) : null;
      } catch (e) {
        console.error('Assignments API returned non-JSON:', raw?.slice(0, 300));
        throw new Error('Server returned an unexpected response.');
      }
      
      if (!response.ok) {
        const msg = data?.message || `HTTP ${response.status}`;
        throw new Error(msg);
      }
      
      const assignmentsArr = data?.assignments || data?.data || [];
      console.log('All assignments from API:', assignmentsArr);
      console.log('Current classId:', classId);
      
      const classAssignments = assignmentsArr?.filter((a: any) => a.class_id === parseInt(classId!)) || [];
      console.log('Filtered assignments for this class:', classAssignments);
      setAssignments(classAssignments);
    } catch (error: any) {
      console.error('Error fetching assignments:', error);
      toast.error(error?.message || "Failed to load assignments");
    }
  };

  const fetchStudents = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      
      const response = await fetch(`http://localhost:8000/api/students/class_students.php?classId=${classId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (!response.ok) throw new Error();
      const data = await response.json();
      
      if (data.status === 'success') {
        // Combine teacher and students for display
        const allPeople = [
          data.data.teacher,
          ...data.data.students
        ];
        setStudents(allPeople);
      }
    } catch {
      toast.error("Failed to load students");
    }
  };

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleDownload = (fileUrl: string, title: string) => {
    window.open(fileUrl, "_blank");
  };

  const handleSubmissionOpen = async (assignment: Assignment) => {
    setSubmissionDialog({ open: true, assignment });
    setSubmissionFiles([]);
    // If we already have it, prefill immediately
    if (assignment.submission?.textAnswer) {
      setSubmissionText(assignment.submission.textAnswer);
    } else {
      setSubmissionText('');
    }
    // Fetch latest submission for this assignment to ensure dialog shows previous work
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API}/api/submissions/student.php?assignmentId=${assignment.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : { status: 'error' };
      if (res.ok && data.status === 'success' && data.data) {
        const s = data.data;
        const answer = s.answer ?? s.answer_text ?? s.code ?? '';
        const submittedAt = s.submitted_at || s.created_at || s.updated_at || new Date().toISOString();
        let attachments: string[] = [];
        try {
          if (typeof s.attachments === 'string') {
            attachments = JSON.parse(s.attachments);
          } else if (Array.isArray(s.attachments)) {
            attachments = s.attachments;
          }
        } catch {}
        setSubmissionText(answer || '');
        setAssignments(prev => prev.map(a => a.id === assignment.id ? ({
          ...a,
          submission: {
            id: s.id,
            textAnswer: answer || '',
            attachments: attachments || [],
            submittedAt
          },
          status: a.status === 'graded' ? 'graded' : 'submitted'
        }) : a));
        setSubmissionDialog(cur => cur.assignment && cur.assignment.id === assignment.id ? ({
          open: true,
          assignment: {
            ...cur.assignment,
            submission: {
              id: s.id,
              textAnswer: answer || '',
              attachments: attachments || [],
              submittedAt
            }
          }
        }) : cur);
      }
    } catch {}
  };

  const handleSubmissionClose = () => {
    setSubmissionDialog({ open: false, assignment: null });
    setSubmissionText('');
    setSubmissionFiles([]);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    const allowed: File[] = [];
    const rejected: string[] = [];
    files.forEach(f => {
      const name = f.name.toLowerCase();
      const byExt = name.endsWith('.c') || name.endsWith('.java');
      if (byExt) {
        allowed.push(f);
      } else {
        rejected.push(f.name);
      }
    });
    if (rejected.length) {
      toast.error(`Only .c or .java files are allowed. Rejected: ${rejected.join(', ')}`);
    }
    if (allowed.length) {
      setSubmissionFiles(prev => [...prev, ...allowed]);
    }
  };

  const removeFile = (index: number) => {
    setSubmissionFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmitAssignment = async () => {
    if (!submissionDialog.assignment) return;
    
    setSubmitting(true);
    
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('No authentication token found');
      }
      
      // Create FormData for file uploads
      const formData = new FormData();
      
      // Add text answer if provided
      if (submissionText.trim()) {
        formData.append('answer', submissionText);
      }
      
      // Add files if any
      submissionFiles.forEach((file) => {
        formData.append('attachments[]', file);
      });
      
      // Add assignment ID
      formData.append('assignmentId', submissionDialog.assignment.id.toString());
      
      // If this is an update, include submission ID
      if (submissionDialog.assignment.submission) {
        formData.append('submission_id', submissionDialog.assignment.submission.id.toString());
      }

      // Set up request options
      const apiUrl = `${API}/api/submissions/create.php`;
      
      // Set a timeout for the request
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      
      try {
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/json'
          },
          body: formData,
          credentials: 'include',
          signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        const responseData = await response.json();
        
        if (!response.ok) {
          throw new Error(responseData.message || `HTTP error! status: ${response.status}`);
        }
        
        // Update assignment status with the received data
        setAssignments(prev => 
          prev.map(assignment => 
            assignment.id === submissionDialog.assignment!.id
              ? {
                  ...assignment,
                  status: 'submitted',
                  submission: {
                    id: responseData.data?.id || Date.now(),
                    textAnswer: submissionText,
                    attachments: responseData.data?.attachments || [],
                    submittedAt: new Date().toISOString()
                  }
                }
              : assignment
          )
        );
        
        // Show success message
        toast.success('Assignment submitted successfully!');
        
        // Reset form and close dialog
        setSubmissionText('');
        setSubmissionFiles([]);
        setSubmissionDialog({ open: false, assignment: null });
        
      } catch (error) {
        console.error('Error during submission:', error);
        if (error instanceof DOMException && error.name === 'AbortError') {
          throw new Error('Request timed out. Please check your internet connection and try again.');
        }
        if (error instanceof TypeError) {
          throw new Error('Network error. Please check if the server is running and try again.');
        }
        throw error instanceof Error ? error : new Error(String(error));
      }
      
    } catch (error: any) {
      console.error('Submission error:', error);
      toast.error(error.message || 'Failed to submit assignment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };



  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
        <CircularProgress />
      </Box>
    );
  }

  if (!classDetails) {
    return (
      <Container maxWidth="md">
        <Box sx={{ my: 4 }}>
          <Typography variant="h5" color="error">
            Class not found
          </Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Box sx={{ display: 'flex', width: '100vw', height: '100vh', bgcolor: '#f7f7fa' }}>
      {/* Header */}
      <AppBar position="fixed" sx={{ bgcolor: '#232b3e', zIndex: 1201 }}>
        <Toolbar>
          <IconButton
            edge="start"
            color="inherit"
            onClick={() => navigate('/student/dashboard')}
            sx={{ mr: 2 }}
          >
            <ArrowBack />
          </IconButton>
          <Typography variant="h6" sx={{ flexGrow: 1, fontFamily: 'monospace' }}>
            {classDetails?.className || 'Classroom'}
          </Typography>
        </Toolbar>
      </AppBar>

      {/* Main Content */}
      <Box sx={{ 
        flex: 1, 
        display: 'flex', 
        flexDirection: 'column',
        mt: '64px', // Account for fixed AppBar height
        overflow: 'hidden'
      }}>
        <Paper elevation={3} sx={{ 
          m: 2, 
          flex: 1, 
          display: 'flex', 
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          {/* Class Info */}
          <Box sx={{ 
            p: 3, 
            bgcolor: '#232b3e',
            color: '#fff',
            borderRadius: '8px 8px 0 0'
          }}>
            <Typography variant="h4" gutterBottom sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
              {classDetails.className}
            </Typography>
            <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
              <Chip 
                label={`Code: ${classDetails.classCode}`}
                sx={{ 
                  bgcolor: '#1976d2', 
                  color: '#fff',
                  fontFamily: 'monospace',
                  fontWeight: 600
                }}
              />
              <Typography variant="body2" sx={{ opacity: 0.9, fontFamily: 'monospace' }}>
                📅 {classDetails.schedule || 'No schedule set'}
              </Typography>
            </Box>
          </Box>

          {/* Tabs */}
          <Tabs 
            value={tabValue} 
            onChange={handleTabChange} 
            sx={{ 
              borderBottom: 1, 
              borderColor: 'divider',
              bgcolor: '#f5f7fa',
              '& .MuiTab-root': {
                fontFamily: 'monospace',
                fontWeight: 600,
                fontSize: '0.95rem'
              }
            }}
          >
            <Tab label="📢 Announcements" />
            <Tab label="📚 Classwork" />
            <Tab label="👥 People" />
            <Tab label="📊 Grades" />
          </Tabs>

          {/* Tab Content */}
          <Box sx={{ flex: 1, p: 2, overflow: 'auto', minHeight: 0 }}>
            {tabValue === 0 && (
              <Box sx={{ p: 2 }}>
                {announcements.length === 0 ? (
                  <Box sx={{ 
                    textAlign: 'center', 
                    py: 8,
                    bgcolor: '#f9fafb',
                    borderRadius: 2,
                    border: '2px dashed #e0e0e0'
                  }}>
                    <Typography variant="h6" color="text.secondary" sx={{ mb: 1, fontFamily: 'monospace' }}>
                      📢 No announcements yet
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                      Your teacher hasn't posted any announcements
                    </Typography>
                  </Box>
                ) : (
                  announcements.map((announcement) => (
                    <Card key={announcement.id} sx={{ 
                      mb: 2,
                      boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                      transition: 'transform 0.2s, box-shadow 0.2s',
                      '&:hover': {
                        transform: 'translateY(-2px)',
                        boxShadow: '0 4px 16px rgba(0,0,0,0.15)'
                      }
                    }}>
                      <CardContent>
                        <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                          <Box sx={{ 
                            width: 40, 
                            height: 40, 
                            borderRadius: '50%', 
                            bgcolor: '#232b3e',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            mr: 2
                          }}>
                            <Typography sx={{ fontSize: 20 }}>📢</Typography>
                          </Box>
                          <Typography variant="h6" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
                            {announcement.title}
                          </Typography>
                        </Box>
                        <Typography variant="body1" paragraph sx={{ fontFamily: 'monospace', lineHeight: 1.6 }}>
                          {announcement.content}
                        </Typography>
                        <Typography variant="caption" color="textSecondary" sx={{ fontFamily: 'monospace' }}>
                          🕒 {new Date(announcement.createdAt).toLocaleString()}
                        </Typography>
                        {/* Comments List */}
                        <Box sx={{ mt: 2, pt: 1, borderTop: '1px solid #eee' }}>
                          <Typography variant="subtitle2" sx={{ fontFamily: 'monospace', mb: 1 }}>Comments</Typography>
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                            {(commentsByAnnouncement[announcement.id] || []).map((c) => {
                              const name = getDisplayName(c.userId, c.firstName, c.lastName, c.email);
                              const initials = name.split(' ').filter(Boolean).slice(0,2).map(s => s[0]?.toUpperCase()).join('') || 'U';
                              return (
                                <Box key={c.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25 }}>
                                  <Avatar sx={{ width: 32, height: 32, bgcolor: '#232b3e', fontSize: 14 }}>{initials}</Avatar>
                                  <Box sx={{ bgcolor: '#f0f2f5', px: 1.25, py: 1, borderRadius: 2, flex: 1 }}>
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                                      {name}
                                    </Typography>
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
                                      {c.content}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                                      {new Date(c.createdAt).toLocaleString()}
                                    </Typography>
                                  </Box>
                                </Box>
                              );
                            })}
                            {(!commentsByAnnouncement[announcement.id] || commentsByAnnouncement[announcement.id].length === 0) && (
                              <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>No comments yet.</Typography>
                            )}
                          </Box>
                          {/* Add Comment Input */}
                          <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'center' }}>
                            <TextField
                              size="small"
                              fullWidth
                              placeholder="Write a comment..."
                              value={newComment[announcement.id] || ''}
                              onChange={(e) => setNewComment(prev => ({ ...prev, [announcement.id]: e.target.value }))}
                              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); postComment(announcement.id); } }}
                              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 9999, bgcolor: '#f0f2f5' } }}
                              InputProps={{
                                endAdornment: (
                                  <InputAdornment position="end">
                                    <IconButton size="small" onClick={() => postComment(announcement.id)}>
                                      <Send fontSize="small" />
                                    </IconButton>
                                  </InputAdornment>
                                )
                              }}
                            />
                          </Box>
                        </Box>
                      </CardContent>
                    </Card>
                  ))
                )}
              </Box>
            )}
            
            {tabValue === 1 && (
              <Box sx={{ p: 2 }}>
                {assignments.length === 0 ? (
                  <Box sx={{ 
                    textAlign: 'center', 
                    py: 8,
                    bgcolor: '#f9fafb',
                    borderRadius: 2,
                    border: '2px dashed #e0e0e0'
                  }}>
                    <Typography variant="h6" color="text.secondary" sx={{ mb: 1, fontFamily: 'monospace' }}>
                      📚 No assignments yet
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                      Your teacher hasn't posted any assignments
                    </Typography>
                  </Box>
                ) : (
                  <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                    {assignments.map((assignment, idx) => (
                      <Box
                        key={assignment.id}
                        sx={{
                          position: 'relative',
                          bgcolor: assignment.status === 'graded' ? '#bcf8bc' : assignment.status === 'submitted' ? '#bcbcf8' : '#f8bcbc',
                          borderRadius: 2,
                          p: expandedAssignment === assignment.id ? 3 : 2,
                          minWidth: expandedAssignment === assignment.id ? '100%' : 260,
                          maxWidth: expandedAssignment === assignment.id ? '100%' : 320,
                          flex: expandedAssignment === assignment.id ? '1 1 100%' : '1 1 320px',
                          boxShadow: 2,
                          cursor: expandedAssignment === assignment.id ? 'default' : 'pointer',
                          mb: 2,
                          transition: 'all 0.3s ease-in-out',
                          '&:hover': {
                            boxShadow: 4,
                            transform: expandedAssignment === assignment.id ? 'none' : 'translateY(-2px)',
                          },
                        }}
                        onClick={() => {
                          if (expandedAssignment !== assignment.id) {
                            setExpandedAssignment(assignment.id);
                          }
                        }}
                      >
                        {/* Close button for expanded view */}
                        {expandedAssignment === assignment.id && (
                          <IconButton
                            size="small"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedAssignment(null);
                            }}
                            sx={{
                              position: 'absolute',
                              top: 8,
                              right: 8,
                              bgcolor: 'rgba(0, 0, 0, 0.1)',
                              '&:hover': {
                                bgcolor: 'rgba(0, 0, 0, 0.2)',
                              },
                            }}
                          >
                            <CloseIcon fontSize="small" />
                          </IconButton>
                        )}

                        {/* Compact View */}
                        {expandedAssignment !== assignment.id ? (
                          <Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                              <AssignmentIcon sx={{ mr: 1, fontSize: 24, color: '#232b3e' }} />
                              <Typography variant="h6" sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '1rem' }}>
                                {assignment.title}
                              </Typography>
                            </Box>
                            <Chip 
                              label={assignment.status === 'graded' ? '✓ Graded' : assignment.status === 'submitted' ? '✓ Submitted' : '⏳ Pending'}
                              color={assignment.status === 'graded' ? 'success' : assignment.status === 'submitted' ? 'info' : 'warning'}
                              size="small"
                              sx={{ fontFamily: 'monospace', fontWeight: 600, fontSize: '0.7rem', mb: 1 }}
                            />
                            <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: '0.85rem', color: '#555', mt: 1 }}>
                              Due: {new Date(assignment.dueDate).toLocaleDateString()}
                            </Typography>
                            {assignment.grade !== undefined && assignment.grade !== null && (
                              <Typography variant="h5" sx={{ fontFamily: 'monospace', fontWeight: 700, mt: 1, color: '#232b3e' }}>
                                Grade: {assignment.grade}/100
                              </Typography>
                            )}
                          </Box>
                        ) : (
                          /* Expanded View */
                          <Box>
                            <Box sx={{ display: 'flex', alignItems: 'flex-start', mb: 2, pr: 4 }}>
                              <Box sx={{
                                width: 48,
                                height: 48,
                                borderRadius: 2,
                                bgcolor: assignment.status === 'graded' ? '#4caf50' : assignment.status === 'submitted' ? '#1976d2' : '#232b3e',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                mr: 2
                              }}>
                                <AssignmentIcon sx={{ color: '#fff', fontSize: 28 }} />
                              </Box>
                              <Box sx={{ flexGrow: 1 }}>
                                <Typography variant="h6" sx={{ fontWeight: 700, fontFamily: 'monospace', mb: 0.5 }}>
                                  {assignment.title}
                                </Typography>
                                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                                  <Chip 
                                    label={assignment.status === 'graded' ? '✓ Graded' : assignment.status === 'submitted' ? '✓ Submitted' : '⏳ Pending'}
                                    color={assignment.status === 'graded' ? 'success' : assignment.status === 'submitted' ? 'info' : 'warning'}
                                    size="small"
                                    sx={{ fontFamily: 'monospace', fontWeight: 600 }}
                                  />
                                </Box>
                              </Box>
                            </Box>
                        
                        <Typography variant="body1" paragraph sx={{ fontFamily: 'monospace', lineHeight: 1.6, color: '#555' }}>
                          {assignment.description}
                        </Typography>
                        
                        {Array.isArray(assignment.attachments) && assignment.attachments.length > 0 && (
                          <Box sx={{ 
                            mb: 2, 
                            p: 2, 
                            bgcolor: '#e3f2fd',
                            borderRadius: 2, 
                            border: '2px solid #1976d2'
                          }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                              <AttachFile sx={{ color: '#1976d2', fontSize: 22 }} />
                              <Typography variant="body2" sx={{ fontWeight: 600, fontFamily: 'monospace', color: '#1976d2' }}>
                                📎 Attachments
                              </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                              {assignment.attachments.map((att, idx) => (
                                <Button
                                  key={`${assignment.id}-att-${idx}`}
                                  component="a"
                                  href={att.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  variant="text"
                                  size="small"
                                  startIcon={<AttachFile />}
                                  sx={{ justifyContent: 'flex-start', textTransform: 'none' }}
                                >
                                  {att.name || att.path.split('/').pop() || `Attachment ${idx + 1}`}
                                </Button>
                              ))}
                            </Box>
                          </Box>
                        )}
                        {assignment.attachmentPath && (
                          <Box sx={{ 
                            mb: 2, 
                            p: 2, 
                            bgcolor: '#e3f2fd',
                            borderRadius: 2, 
                            border: '2px solid #1976d2'
                          }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <AttachFile sx={{ color: '#1976d2', fontSize: 22 }} />
                              <Typography variant="body2" sx={{ fontWeight: 600, fontFamily: 'monospace', color: '#1976d2' }}>
                                📎 Attachment:
                              </Typography>
                              <Button
                                variant="text"
                                size="small"
                                startIcon={<AttachFile />}
                                onClick={() => {
                                  const fileName = assignment.attachmentPath?.split('/').pop() || 'attachment';
                                  const link = document.createElement('a');
                                  const apath = assignment.attachmentPath ?? '';
                                  const href = apath.startsWith('http')
                                    ? apath
                                    : `${API}/${apath}`.replace(/\/+$/, '').replace(/([^:])\/\//g, '$1/');
                                  link.href = href;
                                  link.download = fileName;
                                  link.target = '_blank';
                                  document.body.appendChild(link);
                                  link.click();
                                  document.body.removeChild(link);
                                }}
                                sx={{
                                  textTransform: 'none',
                                  color: '#1976d2',
                                  '&:hover': {
                                    bgcolor: 'rgba(25, 118, 210, 0.04)'
                                  }
                                }}
                              >
                                {assignment.attachmentPath?.split('/').pop() || 'Download Attachment'}
                              </Button>
                            </Box>
                          </Box>
                        )}
                        {/* Rubric (read-only) */}
                        {(() => {
                          const raw = (assignment as any).rubric;
                          if (!raw) return null;
                          let rows: any[] = [];
                          if (Array.isArray(raw)) {
                            rows = raw;
                          } else if (typeof raw === 'string') {
                            try {
                              const parsed = JSON.parse(raw);
                              if (Array.isArray(parsed)) rows = parsed;
                            } catch {
                              rows = [];
                            }
                          }
                          if (!rows.length) return null;
                          return (
                            <Box sx={{ 
                              mb: 2,
                              p: 2,
                              bgcolor: '#fff',
                              borderRadius: 2,
                              border: '1px solid #e0e0e0',
                              overflowX: 'auto'
                            }}>
                              <Typography variant="subtitle2" sx={{ fontFamily: 'monospace', fontWeight: 700, mb: 0.5 }}>
                                📋 Rubric
                              </Typography>
                              <Box sx={{ display: 'grid', gridTemplateColumns: '2fr repeat(4, 1.4fr)', gap: 0.5, mb: 0.5 }}>
                                <Typography variant="caption" sx={{ fontWeight: 700 }}>Criterion</Typography>
                                <Typography variant="caption" sx={{ fontWeight: 700, textAlign: 'center' }}>Beg (1)</Typography>
                                <Typography variant="caption" sx={{ fontWeight: 700, textAlign: 'center' }}>Dev (2)</Typography>
                                <Typography variant="caption" sx={{ fontWeight: 700, textAlign: 'center' }}>Acc (3)</Typography>
                                <Typography variant="caption" sx={{ fontWeight: 700, textAlign: 'center' }}>Ex (4)</Typography>
                              </Box>
                              {rows.map((r, rIdx) => (
                                <Box
                                  key={rIdx}
                                  sx={{
                                    display: 'grid',
                                    gridTemplateColumns: '2fr repeat(4, 1.4fr)',
                                    gap: 0.5,
                                    mb: 0.25
                                  }}
                                >
                                  <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                                    {r.criterion || 'Criterion'}
                                  </Typography>
                                  <Typography variant="caption" sx={{ fontFamily: 'monospace', textAlign: 'center' }}>
                                    {r.level1 || '-'}
                                  </Typography>
                                  <Typography variant="caption" sx={{ fontFamily: 'monospace', textAlign: 'center' }}>
                                    {r.level2 || '-'}
                                  </Typography>
                                  <Typography variant="caption" sx={{ fontFamily: 'monospace', textAlign: 'center' }}>
                                    {r.level3 || '-'}
                                  </Typography>
                                  <Typography variant="caption" sx={{ fontFamily: 'monospace', textAlign: 'center' }}>
                                    {r.level4 || '-'}
                                  </Typography>
                                </Box>
                              ))}
                            </Box>
                          );
                        })()}
                        <Box sx={{ 
                          display: 'flex', 
                          gap: 2, 
                          mb: 2, 
                          p: 2, 
                          bgcolor: '#f9fafb', 
                          borderRadius: 1,
                          border: '1px solid #e0e0e0'
                        }}>
                          <Box>
                            <Typography variant="caption" sx={{ fontWeight: 600, fontFamily: 'monospace', color: '#232b3e' }}>
                              📅 Due Date
                            </Typography>
                            <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                              {new Date(assignment.dueDate).toLocaleDateString()} at {new Date(assignment.dueDate).toLocaleTimeString()}
                            </Typography>
                          </Box>
                          <Divider orientation="vertical" flexItem />
                          <Box>
                            <Typography variant="caption" sx={{ fontWeight: 600, fontFamily: 'monospace', color: '#232b3e' }}>
                              📝 Posted
                            </Typography>
                            <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                              {new Date(assignment.createdAt).toLocaleDateString()}
                            </Typography>
                          </Box>
                        </Box>

                        {assignment.status === 'graded' && assignment.grade !== undefined && (
                          <Alert 
                            severity="success" 
                            sx={{ 
                              mb: 2,
                              border: '2px solid #4caf50',
                              bgcolor: '#f1f8f4',
                              '& .MuiAlert-icon': {
                                fontSize: 28
                              }
                            }}
                          >
                            <Box sx={{ mb: 1 }}>
                              <Typography variant="h6" sx={{ fontFamily: 'monospace', fontWeight: 700, color: '#2e7d32' }}>
                                ⭐ Grade: {assignment.grade}/100
                              </Typography>
                            </Box>
                            {typeof assignment.teacherScore === 'number' && (
                              <Box sx={{ mb: 1 }}>
                                <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                                  🧑‍🏫 Teacher's score: {assignment.teacherScore}
                                </Typography>
                              </Box>
                            )}
                            {assignment.plagiarism && (
                              <Box sx={{ mb: 1, p: 1.5, bgcolor: '#fff', borderRadius: 1 }}>
                                <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                                  🔍 Originality Score: <span style={{ color: assignment.plagiarism.originality_score >= 70 ? '#4caf50' : '#ff9800' }}>{assignment.plagiarism.originality_score}%</span>
                                </Typography>
                                {assignment.plagiarism.similarity_rank > 1 && (
                                  <Typography variant="body2" sx={{ mt: 0.5, fontFamily: 'monospace', color: '#ff9800' }}>
                                    ⚠️ Ranked #{assignment.plagiarism.similarity_rank} for similarity
                                  </Typography>
                                )}
                              </Box>
                            )}
                            {assignment.feedback && (
                              <Box sx={{ mt: 1, p: 1.5, bgcolor: '#fff', borderRadius: 1 }}>
                                <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600, mb: 0.5 }}>
                                  💬 Teacher Feedback:
                                </Typography>
                                <Typography variant="body2" sx={{ fontFamily: 'monospace', lineHeight: 1.6 }}>
                                  {assignment.feedback}
                                </Typography>
                              </Box>
                            )}
                          </Alert>
                        )}

                        {assignment.submission && assignment.status !== 'graded' && (
                          <Alert 
                            severity="info" 
                            sx={{ 
                              mb: 2,
                              border: '2px solid #2196f3',
                              bgcolor: '#e3f2fd'
                            }}
                          >
                            <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                              ✓ Submitted: {new Date(assignment.submission.submittedAt).toLocaleString()}
                            </Typography>
                            {assignment.submission.textAnswer && (
                              <Box sx={{ mt: 1, p: 1.5, bgcolor: '#fff', borderRadius: 1 }}>
                                <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600, mb: 0.5 }}>
                                  Your Answer:
                                </Typography>
                                <Typography variant="body2" sx={{ fontFamily: 'monospace', lineHeight: 1.6 }}>
                                  {assignment.submission.textAnswer.substring(0, 150)}{assignment.submission.textAnswer.length > 150 ? '...' : ''}
                                </Typography>
                              </Box>
                            )}
                          </Alert>
                        )}

                        {/* Assignment Comments */}
                        <Box sx={{ mt: 2, pt: 1, borderTop: '1px solid #eee' }}>
                          <Typography variant="subtitle2" sx={{ fontFamily: 'monospace', mb: 1 }}>Comments</Typography>
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                            {(assignmentComments[assignment.id] || []).map((c) => {
                              const name = getDisplayName(c.userId, c.firstName, c.lastName, c.email);
                              const initials = name.split(' ').filter(Boolean).slice(0,2).map(s => s[0]?.toUpperCase()).join('') || 'U';
                              return (
                                <Box key={c.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25 }}>
                                  <Avatar sx={{ width: 32, height: 32, bgcolor: '#232b3e', fontSize: 14 }}>{initials}</Avatar>
                                  <Box sx={{ bgcolor: '#f0f2f5', px: 1.25, py: 1, borderRadius: 2, flex: 1 }}>
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                                      {name}
                                    </Typography>
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace', whiteSpace: 'pre-wrap' }}>
                                      {c.content}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                                      {new Date(c.createdAt).toLocaleString()}
                                    </Typography>
                                  </Box>
                                </Box>
                              );
                            })}
                            {(!assignmentComments[assignment.id] || assignmentComments[assignment.id].length === 0) && (
                              <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>No comments yet.</Typography>
                            )}
                          </Box>
                        </Box>

                        <Box sx={{ display: 'flex', gap: 2 }}>
                          <Button
                            variant="contained"
                            startIcon={<Send />}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSubmissionOpen(assignment);
                            }}
                            disabled={assignment.status === 'graded'}
                            sx={{
                              bgcolor: assignment.status === 'graded' ? '#e0e0e0' : assignment.status === 'submitted' ? '#1976d2' : '#232b3e',
                              color: '#fff',
                              fontFamily: 'monospace',
                              fontWeight: 600,
                              px: 3,
                              py: 1,
                              boxShadow: assignment.status === 'graded' ? 'none' : '0 4px 12px rgba(0,0,0,0.15)',
                              '&:hover': {
                                bgcolor: assignment.status === 'graded' ? '#e0e0e0' : assignment.status === 'submitted' ? '#1565c0' : '#1a1f2e',
                                transform: assignment.status === 'graded' ? 'none' : 'translateY(-2px)',
                                boxShadow: assignment.status === 'graded' ? 'none' : '0 6px 16px rgba(0,0,0,0.2)',
                              },
                              '&:disabled': {
                                bgcolor: '#e0e0e0',
                                color: '#999'
                              }
                            }}
                          >
                            {assignment.status === 'graded' ? '✓ Graded' : assignment.status === 'submitted' ? 'View/Edit Submission' : 'Submit Assignment'}
                          </Button>
                          {(() => {
                            const due = new Date(assignment.dueDate).getTime();
                            const sub = assignment.submission?.submittedAt ? new Date(assignment.submission.submittedAt).getTime() : NaN;
                            const now = Date.now();
                            const isLate = Number.isFinite(due) && ((Number.isFinite(sub) && sub > due) || (!Number.isFinite(sub) && now > due));
                            return isLate ? (
                              <Chip label="Late" size="small" sx={{ bgcolor: '#ffebee', color: '#c62828', fontWeight: 700, alignSelf: 'center' }} />
                            ) : null;
                          })()}
                        </Box>
                          </Box>
                        )}
                      </Box>
                    ))}
                  </Box>
                )}
              </Box>
            )}
            
            {tabValue === 2 && (
              <Box sx={{ p: 2 }}>
                <Typography variant="h6" sx={{ mb: 2, fontFamily: 'monospace', fontWeight: 700 }}>
                  👥 Class Members ({filteredMembers.length})
                </Typography>
                <Box sx={{ maxWidth: 420, mb: 2 }}>
                  <TextField
                    value={peopleQuery}
                    onChange={(e) => setPeopleQuery(e.target.value)}
                    placeholder="Search members by name, email, or role"
                    size="small"
                    fullWidth
                    InputProps={{ startAdornment: (<InputAdornment position="start">🔎</InputAdornment>) }}
                  />
                </Box>
                {filteredMembers.length === 0 ? (
                  <Box sx={{ 
                    textAlign: 'center', 
                    py: 8,
                    bgcolor: '#f9fafb',
                    borderRadius: 2,
                    border: '2px dashed #e0e0e0'
                  }}>
                    <Typography variant="h6" color="text.secondary" sx={{ mb: 1, fontFamily: 'monospace' }}>
                      🔍 No matching members
                    </Typography>
                  </Box>
                ) : (
                  <Box>
                    <Typography variant="h6" gutterBottom sx={{ fontFamily: 'monospace', fontWeight: 700, mb: 3 }}>
                      Class Members ({filteredMembers.length})
                    </Typography>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {filteredMembers.map((person, index) => (
                        <Card 
                          key={person.id || index}
                          sx={{
                            boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                            transition: 'transform 0.2s, box-shadow 0.2s',
                            '&:hover': {
                              transform: 'translateY(-2px)',
                              boxShadow: '0 4px 16px rgba(0,0,0,0.12)'
                            }
                          }}
                        >
                          <CardContent sx={{ p: 2.5 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                              <Box sx={{
                                width: 48,
                                height: 48,
                                borderRadius: '50%',
                                bgcolor: person.role === 'Teacher' ? '#232b3e' : '#4caf50',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 24
                              }}>
                                {person.role === 'Teacher' ? '👨‍🏫' : '🎓'}
                              </Box>
                              <Box sx={{ flexGrow: 1 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                                  <Typography variant="h6" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                                    {person.name || `${person.firstName || ''} ${person.lastName || ''}`.trim()}
                                  </Typography>
                                  <Chip 
                                    label={person.role}
                                    size="small"
                                    sx={{ 
                                      bgcolor: person.role === 'Teacher' ? '#232b3e' : '#4caf50',
                                      color: 'white',
                                      fontFamily: 'monospace',
                                      fontWeight: 600,
                                      fontSize: '0.7rem'
                                    }}
                                  />
                                </Box>
                                <Typography variant="body2" color="textSecondary" sx={{ fontFamily: 'monospace' }}>
                                  📧 {person.email}
                                </Typography>
                              </Box>
                            </Box>
                          </CardContent>
                        </Card>
                      ))}
                    </Box>
                  </Box>
                )}
              </Box>
            )}
            
            {tabValue === 3 && (
              <Box sx={{ p: 2 }}>
                {assignments.length === 0 ? (
                  <Box sx={{ 
                    textAlign: 'center', 
                    py: 8,
                    bgcolor: '#f9fafb',
                    borderRadius: 2,
                    border: '2px dashed #e0e0e0'
                  }}>
                    <Typography variant="h6" color="text.secondary" sx={{ mb: 1, fontFamily: 'monospace' }}>
                      📊 No grades yet
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                      Your grades will appear here once assignments are graded
                    </Typography>
                  </Box>
                ) : (
                  <Box>
                    <Typography variant="h6" gutterBottom sx={{ fontFamily: 'monospace', fontWeight: 700, mb: 3 }}>
                      Your Grades
                    </Typography>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {assignments.map((assignment, idx) => {
                        const isExpanded = expandedGradeId === assignment.id;
                        const gradeDetails = gradeDetailsByAssignment[assignment.id];
                        return (
                          <Card 
                            key={assignment.id}
                            sx={{
                              bgcolor: assignment.status === 'graded' ? '#bcf8bc' : assignment.status === 'submitted' ? '#bcbcf8' : '#f8bcbc',
                              boxShadow: 2,
                              borderRadius: 2,
                              transition: 'all 0.2s ease-in-out',
                              cursor: 'pointer',
                              '&:hover': {
                                boxShadow: 4,
                                transform: 'translateY(-4px)',
                              }
                            }}
                            onClick={async () => {
                              // Toggle expansion
                              if (expandedGradeId === assignment.id) {
                                setExpandedGradeId(null);
                                return;
                              }
                              setExpandedGradeId(assignment.id);
                              // If we already have details, do not refetch
                              if (gradeDetailsByAssignment[assignment.id]) {
                                return;
                              }
                              try {
                                const token = localStorage.getItem('token');
                                if (!token) return;
                                setGradeDetailsLoadingId(assignment.id);
                                const res = await fetch(`${API}/api/submissions/student.php?assignmentId=${assignment.id}`, {
                                  headers: { Authorization: `Bearer ${token}` }
                                });
                                const text = await res.text();
                                const data = text ? JSON.parse(text) : { status: 'error' };
                                if (!res.ok || data.status !== 'success' || !data.data) return;
                                const s = data.data;
                                const answer = s.answer ?? s.answer_text ?? s.code ?? '';
                                let matchingLines: string[] = [];
                                try {
                                  const rawPd = s.plagiarism_data ?? s.plagiarism ?? null;
                                  let pd: any = null;
                                  if (typeof rawPd === 'string') {
                                    pd = rawPd ? JSON.parse(rawPd) : null;
                                  } else if (rawPd && typeof rawPd === 'object') {
                                    pd = rawPd;
                                  }
                                  if (pd && Array.isArray(pd.unique_matched_lines)) {
                                    matchingLines = pd.unique_matched_lines.map((ln: any) => String(ln));
                                  }
                                } catch {
                                  matchingLines = [];
                                }
                                setGradeDetailsByAssignment(prev => ({
                                  ...prev,
                                  [assignment.id]: {
                                    answer: answer || '',
                                    matchingLines,
                                  }
                                }));
                              } catch {
                                // ignore details fetch errors; card will simply not show extra info
                              } finally {
                                setGradeDetailsLoadingId(null);
                              }
                            }}
                          >
                            <CardContent sx={{ p: 2.5 }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                                  <Box sx={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 1.5,
                                    bgcolor: assignment.status === 'graded' ? '#4caf50' : assignment.status === 'submitted' ? '#1976d2' : '#232b3e',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                  }}>
                                    <AssignmentIcon sx={{ color: '#fff', fontSize: 24 }} />
                                  </Box>
                                  <Box>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                      <Typography variant="h6" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                                        {assignment.title}
                                      </Typography>
                                      {(() => {
                                        const due = new Date(assignment.dueDate).getTime();
                                        const sub = assignment.submission?.submittedAt ? new Date(assignment.submission.submittedAt).getTime() : NaN;
                                        const now = Date.now();
                                        const isLate = Number.isFinite(due) && ((Number.isFinite(sub) && sub > due) || (!Number.isFinite(sub) && now > due));
                                        return isLate ? (
                                          <Chip label="Late" size="small" sx={{ bgcolor: '#ffebee', color: '#c62828', fontWeight: 700 }} />
                                        ) : null;
                                      })()}
                                    </Box>
                                    <Chip 
                                      label={assignment.status === 'graded' ? '✓ Graded' : assignment.status === 'submitted' ? '✓ Submitted' : '⏳ Pending'}
                                      color={assignment.status === 'graded' ? 'success' : assignment.status === 'submitted' ? 'info' : 'warning'}
                                      size="small"
                                      sx={{ fontFamily: 'monospace', fontWeight: 600, fontSize: '0.7rem' }}
                                    />
                                  </Box>
                                </Box>
                                <Box sx={{ textAlign: 'right' }}>
                                  {assignment.grade !== undefined && assignment.grade !== null ? (
                                    <Typography variant="h4" sx={{ 
                                      fontFamily: 'monospace', 
                                      fontWeight: 700,
                                      color: assignment.grade >= 90 ? '#4caf50' : assignment.grade >= 80 ? '#8bc34a' : assignment.grade >= 70 ? '#ffc107' : assignment.grade >= 60 ? '#ff9800' : '#f44336'
                                    }}>
                                      {assignment.grade}
                                    </Typography>
                                  ) : (
                                    <Typography variant="h5" sx={{ fontFamily: 'monospace', color: '#999' }}>
                                      -
                                    </Typography>
                                  )}
                                  {typeof assignment.teacherScore === 'number' && (
                                    <Typography variant="caption" sx={{ display: 'block', fontFamily: 'monospace', color: '#555', mt: 0.25 }}>
                                      Teacher's score: {assignment.teacherScore}
                                    </Typography>
                                  )}
                                  <Typography variant="caption" sx={{ fontFamily: 'monospace', color: '#999' }}>
                                    out of 100
                                  </Typography>
                                </Box>
                              </Box>
                              {isExpanded && (
                                <Box sx={{ mt: 2, p: 1.5, bgcolor: '#f9fafb', borderRadius: 1, border: '1px dashed #cfd8dc' }}>
                                  {gradeDetailsLoadingId === assignment.id && (
                                    <Typography variant="body2" sx={{ fontFamily: 'monospace', mb: 1 }}>
                                      Loading submission details...
                                    </Typography>
                                  )}
                                  {gradeDetails && (
                                    <>
                                      <Typography variant="subtitle2" sx={{ fontFamily: 'monospace', fontWeight: 700, mb: 1 }}>
                                        🧾 Your Full Answer
                                      </Typography>
                                      <Box
                                        sx={{
                                          mb: 2,
                                          p: 1.5,
                                          bgcolor: '#ffffff',
                                          borderRadius: 1,
                                          border: '1px solid #e0e0e0',
                                          maxHeight: 260,
                                          overflow: 'auto',
                                          fontFamily: 'monospace',
                                          fontSize: '0.85rem',
                                          whiteSpace: 'pre',
                                        }}
                                      >
                                        {gradeDetails.answer || 'No answer text recorded.'}
                                      </Box>
                                      <Typography variant="subtitle2" sx={{ fontFamily: 'monospace', fontWeight: 700, mb: 1 }}>
                                        🔗 Matching Code Lines
                                      </Typography>
                                      <Box
                                        sx={{
                                          p: 1.5,
                                          bgcolor: '#ffffff',
                                          borderRadius: 1,
                                          border: '1px solid #e0e0e0',
                                          maxHeight: 200,
                                          overflow: 'auto',
                                          fontFamily: 'monospace',
                                          fontSize: '0.8rem',
                                          whiteSpace: 'pre-wrap',
                                        }}
                                      >
                                        {gradeDetails.matchingLines && gradeDetails.matchingLines.length
                                          ? gradeDetails.matchingLines.join('\n')
                                          : 'No matching lines were detected against other submissions.'}
                                      </Box>
                                    </>
                                  )}
                                </Box>
                              )}
                            </CardContent>
                          </Card>
                        );
                      })}
                    </Box>
                  </Box>
                )}
              </Box>
            )}
          </Box>
        </Paper>
      </Box>

      {/* Assignment Submission Dialog */}
      <Dialog 
        open={submissionDialog.open} 
        onClose={handleSubmissionClose} 
        maxWidth="md" 
        fullWidth
        PaperProps={{
          sx: { minHeight: '60vh' }
        }}
      >
        <DialogTitle sx={{ fontFamily: 'monospace', fontWeight: 700, display: 'flex', alignItems: 'center' }}>
          <AssignmentIcon sx={{ mr: 1 }} />
          Submit Assignment: {submissionDialog.assignment?.title}
        </DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <Typography variant="body2" color="textSecondary" paragraph>
              {submissionDialog.assignment?.description}
            </Typography>
            
            <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
              <strong>Due:</strong> {submissionDialog.assignment ? new Date(submissionDialog.assignment.dueDate).toLocaleString() : ''}
            </Typography>

            {/* Text Answer Section */}
            <Typography variant="h6" gutterBottom sx={{ mt: 3 }}>
              Your Answer
            </Typography>
            <TextField
              fullWidth
              multiline
              rows={6}
              variant="outlined"
              placeholder="Type your answer here..."
              value={submissionText}
              onChange={(e) => setSubmissionText(e.target.value)}
              sx={{ mb: 3 }}
            />

            {/* File Attachment Section */}
            <Typography variant="h6" gutterBottom>
              Attachments
            </Typography>
            <Box sx={{ mb: 2 }}>
              <input
                accept=".c,.java"
                style={{ display: 'none' }}
                id="file-upload"
                multiple
                type="file"
                onChange={handleFileUpload}
              />
              <label htmlFor="file-upload">
                <Button
                  variant="outlined"
                  component="span"
                  startIcon={<AttachFile />}
                  sx={{ mb: 1 }}
                >
                  Add Files
                </Button>
              </label>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                Attachments must be .c or .java files only. If you upload a file, its code content will be used as your answer.
              </Typography>
              
            </Box>

            {/* Display Selected Files */}
            {submissionFiles.length > 0 && (
              <Box sx={{ mb: 2 }}>
                <Typography variant="body2" gutterBottom>
                  Selected Files:
                </Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap">
                  {submissionFiles.map((file, index) => (
                    <Chip
                      key={index}
                      label={file.name}
                      onDelete={() => removeFile(index)}
                      color="primary"
                      variant="outlined"
                      sx={{ mb: 1 }}
                    />
                  ))}
                </Stack>
              </Box>
            )}

            {/* Submission Status */}
            {submissionDialog.assignment?.submission && (
              <Alert severity="info" sx={{ mt: 2 }}>
                <Typography variant="body2">
                  <strong>Previous Submission:</strong> {new Date(submissionDialog.assignment.submission.submittedAt).toLocaleString()}
                </Typography>
                <Typography variant="body2" sx={{ mt: 1 }}>
                  Submitting again will update your previous submission.
                </Typography>
              </Alert>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={handleSubmissionClose} sx={{ fontFamily: 'monospace' }}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmitAssignment}
            variant="contained"
            disabled={submitting || (!submissionText.trim() && submissionFiles.length === 0)}
            startIcon={submitting ? <CircularProgress size={20} color="inherit" /> : <Send />}
            sx={{
              bgcolor: '#1976d2',
              fontFamily: 'monospace',
              '&:hover': {
                bgcolor: '#1565c0',
              },
            }}
          >
            {submitting ? 'Submitting...' : 'Submit Assignment'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default StudentClassroom; 