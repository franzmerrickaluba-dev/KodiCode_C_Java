import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Container,
  Typography,
  Tooltip,
  Box,
  Paper,
  Card,
  CardContent,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tabs,
  Tab,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Button,
  Divider,
  CircularProgress,
  TextField,
  IconButton,
  Chip,
  InputAdornment,
  MenuItem,
  Checkbox,
} from "@mui/material";
import { Delete as DeleteIcon, Assignment as AssignmentIcon, Announcement as AnnouncementIcon, Refresh as RefreshIcon, Send as SendIcon, ContentCopy as ContentCopyIcon } from '@mui/icons-material';
import InfoIcon from '@mui/icons-material/Info';
import { toast } from "react-toastify";
import GradebookGrid from '../../components/GradebookGrid';

// Use environment API base instead of hardcoded localhost
const API = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8000';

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
  className?: string;
}

interface Assignment {
  id: number;
  title: string;
  description: string;
  dueDate: string;
  createdAt: string;
  maxPoints?: number | null;
  attachments?: Array<{ url: string; path: string; name: string }>;
  // Legacy single attachment path from older APIs
  attachmentPath?: string;
  attachment_path?: string;
  rubric?: any;
  submissions?: Array<{
    studentId: number;
    grade: number | null;
    feedback: string | null;
    submittedAt: string;
    // Optional fields if backend provides them
    originality_score?: number; // 0-100
    textAnswer?: string;
    attachments?: string[]; // file paths
  }>;
}

interface Student {
  id?: number;
  name?: string;
  firstName?: string;
  lastName?: string;
  email: string;
  role: 'Teacher' | 'Student';
  enrolledAt?: string;
  status?: string;
}

interface AnnouncementComment {
  id: number;
  userId: number;
  firstName?: string;
  lastName?: string;
  email: string;
  content: string;
  createdAt: string;
}

const TeacherClassroom = () => {
  const { classId } = useParams<{ classId: string }>();
  const [classDetails, setClassDetails] = useState<ClassDetails | null>(null);
  const [availableMultiClasses, setAvailableMultiClasses] = useState<Array<{ id: number; label: string }>>([]);
  const [selectedClassIds, setSelectedClassIds] = useState<number[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [tabValue, setTabValue] = useState(0);
  const [newAnnouncement, setNewAnnouncement] = useState({ title: '', content: '' });
  const [newAssignment, setNewAssignment] = useState({ title: '', description: '', dueDate: '' });
  const [maxPoints, setMaxPoints] = useState<string>('');
  const [curveBands, setCurveBands] = useState<Array<{ label: string; minScorePct: string; maxScorePct: string; sharePct: string }>>([
    { label: 'A', minScorePct: '98', maxScorePct: '100', sharePct: '10' },
    { label: 'B', minScorePct: '95', maxScorePct: '97', sharePct: '20' },
    { label: 'C', minScorePct: '90', maxScorePct: '94', sharePct: '30' },
    { label: 'D', minScorePct: '0',  maxScorePct: '89', sharePct: '40' },
  ]);
  const [solutionLanguage, setSolutionLanguage] = useState<string>('');
  const [solutionCode, setSolutionCode] = useState<string>('');
  const [dueDatePart, setDueDatePart] = useState('');
  const [dueTimePart, setDueTimePart] = useState('');
  const [showAssignmentForm, setShowAssignmentForm] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [comment, setComment] = useState<{ [key: number]: string }>({});
  const [loading, setLoading] = useState(true);
  const [peopleQuery, setPeopleQuery] = useState('');
  const [expandedAssignment, setExpandedAssignment] = useState<number | null>(null);
  const [expandedAnnouncement, setExpandedAnnouncement] = useState<number | null>(null);
  const [announcementComments, setAnnouncementComments] = useState<{ [key: number]: AnnouncementComment[] }>({});
  const [newAnnouncementComment, setNewAnnouncementComment] = useState<{ [key: number]: string }>({});
  const [postingComment, setPostingComment] = useState<{ [key: number]: boolean }>({});
  const [feedbackByStudent, setFeedbackByStudent] = useState<Record<string, string>>({});
  // Assignment-level comments
  const [assignmentComments, setAssignmentComments] = useState<{ [key: number]: Array<{ id:number; content:string; createdAt:string; userId:number; firstName?:string; lastName?:string; email?:string }> }>({});
  const [postingAssignmentComment, setPostingAssignmentComment] = useState<{ [key: number]: boolean }>({});
  const [rubricRows, setRubricRows] = useState<Array<{ criterion: string; level1: string; level2: string; level3: string; level4: string }>>([
    { criterion: 'Stated Objective or Performance', level1: '', level2: '', level3: '', level4: '' },
  ]);
  const navigate = useNavigate();

  // View submission dialog state
  const [viewOpen, setViewOpen] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewData, setViewData] = useState<{
    studentName: string;
    email?: string;
    submittedAt?: string;
    grade?: number | null;
    feedback?: string | null;
    answer: string;
    plagiarismLineCounts?: Record<string, number>;
  } | null>(null);

  // Copy assignment states
  const [copyDialogOpen, setCopyDialogOpen] = useState(false);
  const [copyingAssignment, setCopyingAssignment] = useState<Assignment | null>(null);
  const [selectedSections, setSelectedSections] = useState<number[]>([]);
  const [isCopying, setIsCopying] = useState(false);

  const handleViewSubmission = async (assignmentId: number, studentId: number) => {
    try {
      setViewLoading(true);
      setViewOpen(true);
      setViewData(null);
      const token = localStorage.getItem('token');
      if (!token) throw new Error('No auth token');
      const res = await fetch(`${API}/api/submissions/teacher_view.php?assignmentId=${assignmentId}&studentId=${studentId}` , {
        headers: { Authorization: `Bearer ${token}` }
      });
      const text = await res.text();
      let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to load submission');
      const d = data.data;
      const lineCounts = d && d.plagiarism && d.plagiarism.lineCounts && typeof d.plagiarism.lineCounts === 'object'
        ? d.plagiarism.lineCounts as Record<string, number>
        : {};
      setViewData(d ? {
        studentName: d.studentName || 'Student',
        email: d.email,
        submittedAt: d.submittedAt,
        grade: d.grade,
        feedback: d.feedback,
        answer: d.answer || '',
        plagiarismLineCounts: lineCounts,
      } : { studentName: 'No Submission', answer: '' });
    } catch (e) {
      setViewData({ studentName: 'Error', answer: (e as Error).message || 'Failed to load' });
    } finally {
      setViewLoading(false);
    }
  };

  // Manual rubric grading has been removed; system grade is fully automatic.

  const fetchAssignmentComments = async (assignmentId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API}/api/assignments/comments/list.php?assignmentId=${assignmentId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const text = await res.text();
      let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
      if (res.ok && data.status === 'success') {
        setAssignmentComments(prev => ({ ...prev, [assignmentId]: Array.isArray(data.data) ? data.data : [] }));
      }
    } catch {}
  };

  const handlePostAssignmentComment = async (assignmentId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const content = (comment[assignmentId] || '').trim();
      if (!content) return;
      setPostingAssignmentComment(prev => ({ ...prev, [assignmentId]: true }));
      const res = await fetch(`${API}/api/assignments/comments/create.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ assignmentId, content })
      });
      const text = await res.text();
      let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to post');
      setComment(prev => ({ ...prev, [assignmentId]: '' }));
      await fetchAssignmentComments(assignmentId);
      toast.success('Comment posted');
    } catch (e:any) {
      toast.error(e.message || 'Failed to post comment');
    } finally {
      setPostingAssignmentComment(prev => ({ ...prev, [assignmentId]: false }));
    }
  };

  const handleDeleteAssignment = async (assignmentId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const confirmDelete = window.confirm('Delete this assignment? This action cannot be undone.');
      if (!confirmDelete) return;
      const res = await fetch(`${API}/api/assignments/delete.php?id=${assignmentId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const text = await res.text();
      let data: any = {};
      try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to delete assignment');
      toast.success('Assignment deleted');
      await fetchAssignments();
    } catch (e:any) {
      toast.error(e.message || 'Delete failed');
    }
  };

  const handleCopyAssignment = async (assignment: Assignment) => {
    setCopyingAssignment(assignment);
    
    // First refresh the classes to make sure we have the latest data
    await refreshClasses();
    
    // Then set the selected sections based on the updated availableMultiClasses
    setSelectedSections(prevSelected => {
      // Keep any previously selected sections that still exist in availableMultiClasses
      const availableIds = availableMultiClasses
        .filter(c => c.id !== parseInt(classId!))
        .map(c => c.id);
      
      // Only keep selected sections that are still available
      return prevSelected.filter(id => availableIds.includes(id));
    });
    
    setCopyDialogOpen(true);
  };

  const handleCopySubmit = async () => {
    if (!copyingAssignment || selectedSections.length === 0) return;
    
    setIsCopying(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) throw new Error('Not authenticated');
      
      const response = await fetch(`${API}/api/assignments/copy.php`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}` 
        },
        credentials: 'include', // Add this line for CORS with credentials
        body: JSON.stringify({
          assignmentId: copyingAssignment.id,
          targetClassIds: selectedSections
        })
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || 'Failed to copy assignment');
      }
      
      const data = await response.json();
      toast.success(`Assignment copied to ${selectedSections.length} section${selectedSections.length !== 1 ? 's' : ''}`);
      setCopyDialogOpen(false);
    } catch (error: any) {
      console.error('Copy error:', error);
      toast.error(error.message || 'Failed to copy assignment');
    } finally {
      setIsCopying(false);
    }
  };

  const handleSectionToggle = (sectionId: number) => {
    setSelectedSections(prev => 
      prev.includes(sectionId)
        ? prev.filter(id => id !== sectionId)
        : [...prev, sectionId]
    );
  };

  const handleDeleteAnnouncement = async (announcementId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const confirm = window.confirm('Delete this announcement? This action cannot be undone.');
      if (!confirm) return;
      const res = await fetch(`http://localhost:8000/api/announcements/delete.php?id=${announcementId}` , {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const text = await res.text();
      let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { success: false, message: text }; }
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to delete announcement');
      toast.success('Announcement deleted');
      await fetchAnnouncements();
    } catch (e:any) {
      toast.error(e.message || 'Delete failed');
    }
  };

  const handlePostAnnouncementComment = async (announcementId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const content = (newAnnouncementComment[announcementId] || '').trim();
      if (!content) return;
      setPostingComment(prev => ({ ...prev, [announcementId]: true }));
      const res = await fetch(`${API}/api/announcements/comments/create.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ announcementId, content })
      });
      const text = await res.text();
      let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to post comment');
      setNewAnnouncementComment(prev => ({ ...prev, [announcementId]: '' }));
      await fetchAnnouncementComments(announcementId);
      toast.success('Comment posted');
    } catch (e) {
      toast.error((e as Error).message || 'Failed to post comment');
    } finally {
      setPostingComment(prev => ({ ...prev, [announcementId]: false }));
    }
  };

  // Resolve a studentId to a displayable name
  const getStudentName = (id?: number) => {
    if (!id) return 'Student';
    const s = students.find(p => p.id === id);
    if (!s) return `Student #${id}`;
    const full = s.name || `${s.firstName || ''} ${s.lastName || ''}`.trim();
    return full || `Student #${id}`;
  };

  // Filtered members for People tab
  const filteredMembers = students.filter((person) => {
    const q = peopleQuery.trim().toLowerCase();
    if (!q) return true;
    const name = (person.name || `${person.firstName || ''} ${person.lastName || ''}`).toLowerCase();
    const email = (person.email || '').toLowerCase();
    const role = (person.role || '').toLowerCase();
    return name.includes(q) || email.includes(q) || role.includes(q);
  });

  useEffect(() => {
    if (classId) {
      fetchAll();
    }
    // eslint-disable-next-line
  }, [classId]);

  // When an assignment is expanded, fetch its comments
  useEffect(() => {
    if (expandedAssignment != null) {
      fetchAssignmentComments(expandedAssignment);
    }
    // eslint-disable-next-line
  }, [expandedAssignment]);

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

  const refreshClasses = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      
      const response = await fetch(`http://localhost:8000/api/classes/teacher.php`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (!response.ok) throw new Error('Failed to fetch classes');
      const data = await response.json();
      
      if (data.status === 'success') {
        const allClasses = Array.isArray(data.data) ? data.data : [];
        const currentClass = allClasses.find((c: any) => c.id === parseInt(classId!));
        
        if (currentClass) {
          // Extract base subject name (part before the dash)
          const currentSubject = currentClass.subject || 
                               (currentClass.className ? 
                                currentClass.className.split(' - ')[0] : 
                                '');
          
          // Find all classes with the same subject (matching the part before the dash)
          const sameSubjectClasses = allClasses.filter((c: any) => {
            const classSubject = c.subject || 
                               (c.className ? 
                                c.className.split(' - ')[0] : 
                                '');
            return classSubject === currentSubject && c.id !== parseInt(classId!);
          });

          // Update available classes with same subject classes
          setAvailableMultiClasses(
            sameSubjectClasses.map((c: any) => {
              // Format: "Capstone40 - 4A"
              const section = c.section || '';
              const className = c.className || currentSubject;
              // Remove any existing section from className if present
              const baseName = className.split(' - ')[0].trim();
              return {
                id: c.id,
                label: section ? `${baseName} - ${section}` : baseName,
              };
            })
          );
          
          // Update class details
          setClassDetails({
            id: currentClass.id,
            subject: currentSubject,
            section: currentClass.section || 'No section',
            schedule: currentClass.schedule || 'No schedule set',
            edp_code: currentClass.edp_code || 'No EDP code',
            class_name: currentClass.className,
            class_code: currentClass.classCode,
            description: currentClass.description || 'No description'
          });
        }
      }
    } catch (error) {
      console.error('Error refreshing classes:', error);
      toast.error("Failed to refresh classes");
    }
  };

  const fetchClassDetails = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      
      const response = await fetch(`http://localhost:8000/api/classes/teacher.php`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (!response.ok) throw new Error();
      const data = await response.json();
      
      if (data.status === 'success') {
        const allClasses = Array.isArray(data.data) ? data.data : [];
        const currentClass = allClasses.find((c: any) => c.id === parseInt(classId!));
        if (currentClass) {
          setClassDetails({
            id: currentClass.id,
            subject: currentClass.subject || currentClass.className,
            section: currentClass.section || 'No section',
            schedule: currentClass.schedule || 'No schedule set',
            edp_code: currentClass.edp_code || 'No EDP code',
            class_name: currentClass.className,
            class_code: currentClass.classCode,
            description: currentClass.description || 'No description'
          });

          const sameSubject = allClasses.filter((c: any) => {
            const subj = c.subject || c.className;
            const curr = currentClass.subject || currentClass.className;
            return subj === curr;
          });

          setAvailableMultiClasses(
            sameSubject.map((c: any) => ({
              id: c.id,
              label: `${c.className}${c.section ? ` - ${c.section}` : ''}`,
            }))
          );

          setSelectedClassIds([currentClass.id]);
        }
      }
    } catch {
      toast.error("Failed to load class details");
    }
  };

  const fetchAnnouncements = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      
      const response = await fetch(`http://localhost:8000/api/announcements/teacher.php?classId=${classId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (!response.ok) throw new Error();
      const data = await response.json();
      
      if (data.status === 'success') {
        // Map the data to match the Announcement interface
        const formattedAnnouncements = (data.data || []).map((announcement: any) => ({
          id: announcement.id,
          title: announcement.title,
          content: announcement.content,
          createdAt: announcement.createdAt,
          className: announcement.class_name
        }));
        setAnnouncements(formattedAnnouncements);
      }
    } catch {
      toast.error("Failed to load announcements");
    }
  };

  const fetchAnnouncementComments = async (announcementId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API}/api/announcements/comments/list.php?announcementId=${announcementId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const text = await res.text();
      let data: any = {};
      try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to load comments');
      setAnnouncementComments(prev => ({ ...prev, [announcementId]: (data.data || []) as AnnouncementComment[] }));
    } catch (e) {
      toast.error((e as Error).message || 'Failed to load comments');
    }
  };

  const fetchAssignments = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      
      const response = await fetch(`${API}/api/assignments/teacher.php?classId=${classId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      const raw = await response.text();
      let data: any = null;
      try {
        data = raw ? JSON.parse(raw) : null;
      } catch (e) {
        console.error('Teacher assignments API returned non-JSON:', raw?.slice(0, 300));
        throw new Error('Server returned an unexpected response.');
      }
      
      if (!response.ok) {
        const msg = data?.message || `HTTP ${response.status}`;
        throw new Error(msg);
      }
      
      if (data?.status === 'success') {
        setAssignments(data.data);
      } else {
        throw new Error(data?.message || 'Failed to load assignments');
      }
    } catch (error: any) {
      toast.error(error?.message || "Failed to load assignments");
    }
  };

  const fetchStudents = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        console.log('No token found for fetchStudents');
        return;
      }
      
      console.log('Fetching students for classId:', classId);
      const response = await fetch(`http://localhost:8000/api/students/class_students.php?classId=${classId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      console.log('Students API response status:', response.status);
      const responseText = await response.text();
      console.log('Students API raw response:', responseText);
      
      let data;
      try {
        data = JSON.parse(responseText);
        console.log('Students API parsed data:', data);
      } catch (parseError) {
        console.error('JSON parse error:', parseError);
        throw new Error(`Invalid JSON response: ${responseText}`);
      }
      
      if (response.ok && data.status === 'success') {
        // Include both teacher and students in the main list
        const allPeople = [
          data.data.teacher,
          ...(Array.isArray(data.data.students) ? data.data.students : [])
        ];
        
        console.log('Setting students:', allPeople);
        setStudents(allPeople);
      } else {
        console.error('Students API error:', data);
        throw new Error(data.message || 'API returned error');
      }
    } catch (error) {
      console.error('Students fetch error:', error);
      const msg = error instanceof Error ? error.message : String(error);
      toast.error("Failed to load students: " + msg);
    }
  };

  const handleTabChange = (_: React.SyntheticEvent, newValue: number) => setTabValue(newValue);

  const handleAnnouncementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem("token");
      if (!token) return;
      const effectiveIds = selectedClassIds.length
        ? selectedClassIds
        : (classId ? [Number(classId)] : []);
      const payload: any = {
        ...newAnnouncement,
        content: newAnnouncement.content,
      };
      if (effectiveIds.length === 1) {
        payload.classId = effectiveIds[0];
      } else {
        payload.classIds = effectiveIds;
      }

      const response = await fetch('http://localhost:8000/api/announcements/create.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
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
      
      // Create FormData to handle file upload
      const formData = new FormData();
      const effectiveIds = selectedClassIds.length
        ? selectedClassIds
        : (classId ? [Number(classId)] : []);
      if (effectiveIds.length === 1) {
        formData.append('classId', String(effectiveIds[0]));
      } else {
        effectiveIds.forEach((id) => {
          formData.append('classIds[]', String(id));
        });
      }
      formData.append('title', newAssignment.title);
      formData.append('description', newAssignment.description);
      formData.append('dueDate', newAssignment.dueDate);

      if (maxPoints.trim()) {
        formData.append('maxPoints', maxPoints.trim());
      }

      // Optional percentile curve bands configuration
      if (curveBands && curveBands.length) {
        try {
          const cleanedBands = curveBands
            .map(b => ({
              label: b.label.trim() || 'Band',
              minScorePct: Number(b.minScorePct) || 0,
              maxScorePct: Number(b.maxScorePct) || 0,
              sharePct: Number(b.sharePct) || 0,
            }))
            .filter(b => !Number.isNaN(b.minScorePct) && !Number.isNaN(b.maxScorePct));
          if (cleanedBands.length) {
            formData.append('curveBands', JSON.stringify(cleanedBands));
          }
        } catch {
          // ignore curve bands serialization errors so assignment creation still works
        }
      }

      if (rubricRows && rubricRows.length) {
        try {
          const cleaned = rubricRows.map(r => ({
            criterion: r.criterion,
            level1: r.level1,
            level2: r.level2,
            level3: r.level3,
            level4: r.level4,
          }));
          formData.append('rubric', JSON.stringify(cleaned));
        } catch {
          // ignore rubric serialization errors so assignment creation still works
        }
      }

      if (solutionLanguage.trim()) {
        formData.append('solutionLanguage', solutionLanguage.trim());
      }
      if (solutionCode.trim()) {
        formData.append('solutionCode', solutionCode);
      }
      
      // Append multiple attachments
      if (selectedFiles && selectedFiles.length > 0) {
        selectedFiles.forEach((file) => {
          formData.append('attachments[]', file);
        });
      }
      
      const response = await fetch(`${API}/api/assignments/create.php`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });
      
      if (!response.ok) throw new Error();
      toast.success('Assignment created successfully');
      setNewAssignment({ title: '', description: '', dueDate: '' });
      setMaxPoints('');
      setCurveBands([
        { label: 'A', minScorePct: '98', maxScorePct: '100', sharePct: '10' },
        { label: 'B', minScorePct: '95', maxScorePct: '97', sharePct: '20' },
        { label: 'C', minScorePct: '90', maxScorePct: '94', sharePct: '30' },
        { label: 'D', minScorePct: '0',  maxScorePct: '89', sharePct: '40' },
      ]);
      setDueDatePart('');
      setDueTimePart('');
      setSelectedFiles([]);
      setSolutionLanguage('');
      setSolutionCode('');
      setRubricRows([{ criterion: 'Stated Objective or Performance', level1: '', level2: '', level3: '', level4: '' }]);
      setShowAssignmentForm(false);
      fetchAssignments();
    } catch {
      toast.error('Failed to create assignment');
    }
  };

  const handleApplyCurve = async (assignmentId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Missing auth token');
        return;
      }
      const res = await fetch(`${API}/api/assignments/curve.php?assignmentId=${assignmentId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const text = await res.text();
      let data: any = {};
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        data = { message: text };
      }
      if (!res.ok) {
        throw new Error(data.message || 'Failed to apply percentile curve');
      }
      toast.success('Percentile curve applied');
      await fetchAssignments();
    } catch (e: any) {
      toast.error(e?.message || 'Failed to apply percentile curve');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const maxSize = 10 * 1024 * 1024; // 10MB
    const allowed = ['pdf','doc','docx','txt','jpg','jpeg','png'];
    const next: File[] = [];
    for (const f of files) {
      const ext = (f.name.split('.').pop() || '').toLowerCase();
      if (!allowed.includes(ext)) {
        toast.error(`Unsupported file type: ${f.name}`);
        continue;
      }
      if (f.size > maxSize) {
        toast.error(`File too large: ${f.name}`);
        continue;
      }
      next.push(f);
    }
    if (next.length) {
      setSelectedFiles((prev) => {
        // Avoid duplicates by name+size
        const map = new Map<string, File>();
        [...prev, ...next].forEach(f => map.set(`${f.name}:${f.size}`, f));
        return Array.from(map.values());
      });
      toast.success(`${next.length} file(s) added`);
    }
    // reset the input so selecting the same file again re-triggers change
    e.currentTarget.value = '';
  };

  const handleSolutionFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = (e.target.files || [])[0];
    if (!file) return;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!['c', 'java'].includes(ext)) {
      toast.error('Solution file must be .c or .java');
      e.currentTarget.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setSolutionCode(text);
      if (!solutionLanguage) {
        setSolutionLanguage(ext === 'c' ? 'C' : 'Java');
      }
    };
    reader.readAsText(file);
  };

  const handleRemoveFile = (name: string, size: number) => {
    setSelectedFiles((prev) => prev.filter(f => !(f.name === name && f.size === size)));
  };

  const handleCommentChange = (assignmentId: number, value: string) => {
    setComment((prev) => ({ ...prev, [assignmentId]: value }));
  };

  const feedbackKey = (assignmentId: number, studentId: number) => `${assignmentId}:${studentId}`;

  const handleFeedbackChange = (assignmentId: number, studentId: number, value: string) => {
    setFeedbackByStudent(prev => ({ ...prev, [feedbackKey(assignmentId, studentId)]: value }));
  };

  const handleSaveFeedback = async (assignmentId: number, studentId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const key = feedbackKey(assignmentId, studentId);
      const feedback = (feedbackByStudent[key] ?? '').trim();
      const res = await fetch(`${API}/api/submissions/note.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ assignmentId, studentId, note: feedback })
      });
      const text = await res.text();
      let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { success: false, message: text }; }
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to save feedback');
      toast.success('Note saved');
      // Refresh submissions to reflect latest feedback
      await fetchAssignments();
    } catch (e:any) {
      toast.error(e.message || 'Failed to save feedback');
    }
  };

  if (loading || !classDetails) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <>
    <Box sx={{ display: 'flex', width: '100vw', height: '100vh', bgcolor: '#f7f7fa' }}>
      {/* Header */}
      <Box sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1201, bgcolor: '#232b3e', color: '#fff' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', p: 2 }}>
          <Button
            variant="outlined"
            sx={{ mr: 2, color: '#fff', borderColor: '#fff' }}
            onClick={() => navigate('/teacher/dashboard')}
          >
            ← Back to Dashboard
          </Button>
          <Typography variant="h6" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
            {classDetails?.class_name || 'Classroom'}
          </Typography>
        </Box>
      </Box>

      {/* Main Content */}
      <Box sx={{ 
        flex: 1, 
        display: 'flex', 
        flexDirection: 'column',
        mt: '80px', // Account for fixed header height
        overflow: 'hidden'
      }}>
        <Paper elevation={3} sx={{ 
          m: 2, 
          flex: 1, 
          display: 'flex', 
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          {/* Class Info Header */}
          <Box sx={{ 
            p: 3, 
            bgcolor: '#232b3e',
            color: '#fff',
            borderRadius: '8px 8px 0 0'
          }}>
            <Typography variant="h4" sx={{ fontWeight: 700, fontFamily: 'monospace', mb: 2 }}>
              {classDetails.class_name}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
              <Chip 
                label={`Code: ${classDetails.class_code}`}
                sx={{ 
                  bgcolor: '#1976d2', 
                  color: '#fff',
                  fontFamily: 'monospace',
                  fontWeight: 600
                }}
              />
              <Chip 
                label={classDetails.subject}
                sx={{ 
                  bgcolor: 'rgba(255,255,255,0.15)', 
                  color: '#fff',
                  fontFamily: 'monospace'
                }}
              />
              <Chip 
                label={classDetails.section}
                sx={{ 
                  bgcolor: 'rgba(255,255,255,0.15)', 
                  color: '#fff',
                  fontFamily: 'monospace'
                }}
              />
              <Chip 
                label={`📅 ${classDetails.schedule}`}
                sx={{ 
                  bgcolor: 'rgba(255,255,255,0.15)', 
                  color: '#fff',
                  fontFamily: 'monospace'
                }}
              />
              <Chip 
                label={`EDP: ${classDetails.edp_code}`}
                sx={{ 
                  bgcolor: 'rgba(255,255,255,0.15)', 
                  color: '#fff',
                  fontFamily: 'monospace'
                }}
              />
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
                textTransform: 'none',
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
            <Box>
              {/* Class Highlight Card */}
              <Card sx={{ 
                mb: 3, 
                boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
                borderRadius: 2,
                overflow: 'hidden'
              }}>
                <CardContent sx={{ bgcolor: '#f5f7fa' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                    <Box sx={{ 
                      width: 48, 
                      height: 48, 
                      borderRadius: '50%', 
                      bgcolor: '#232b3e', 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center',
                      mr: 2
                    }}>
                      <AnnouncementIcon sx={{ color: '#fff', fontSize: 28 }} />
                    </Box>
                    <Box>
                      <Typography variant="h6" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                        {classDetails.class_name}
                      </Typography>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                        {classDetails.schedule}
                      </Typography>
                    </Box>
                  </Box>
                </CardContent>
              </Card>
              {/* New Announcement Form */}
              <Paper elevation={2} sx={{ p: 3, mb: 3, borderRadius: 2 }}>
                <Typography variant="h6" sx={{ mb: 2, fontFamily: 'monospace', fontWeight: 600 }}>
                  Create Announcement
                </Typography>
                <form onSubmit={handleAnnouncementSubmit}>
                  {availableMultiClasses.length > 0 && (
                    <TextField
                      select
                      fullWidth
                      label="For classes"
                      value={selectedClassIds.map((id) => String(id))}
                      onChange={(e) => {
                        const rawValue = e.target.value as unknown;
                        const value = rawValue as string | string[];
                        const values = Array.isArray(value) ? value : [value];
                        const ids = values.map((v: string) => Number(v));
                        setSelectedClassIds(ids);
                      }}
                      SelectProps={{
                        multiple: true,
                      }}
                      sx={{
                        mb: 2,
                        bgcolor: '#fff',
                        borderRadius: 1,
                      }}
                    >
                      {availableMultiClasses.map((c) => (
                        <MenuItem key={c.id} value={String(c.id)}>
                          {c.label}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                  <TextField
                    fullWidth
                    multiline
                    rows={3}
                    placeholder="Announce something to your class..."
                    value={newAnnouncement.content}
                    onChange={e => setNewAnnouncement({ ...newAnnouncement, content: e.target.value })}
                    sx={{ 
                      bgcolor: '#fff', 
                      borderRadius: 1, 
                      mb: 2,
                      '& .MuiOutlinedInput-root': {
                        '& fieldset': { borderColor: '#e0e0e0' },
                        '&:hover fieldset': { borderColor: '#1976d2' },
                        '&.Mui-focused fieldset': { borderColor: '#1976d2' }
                      }
                    }}
                  />
                  <Button 
                    type="submit" 
                    variant="contained" 
                    sx={{ 
                      bgcolor: '#232b3e',
                      fontFamily: 'monospace',
                      fontWeight: 600,
                      px: 3,
                      '&:hover': { bgcolor: '#1a1f2e' }
                    }}
                  >
                    📢 Post Announcement
                  </Button>
                </form>
              </Paper>
              {/* Announcements List */}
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
                    Create your first announcement above
                  </Typography>
                </Box>
              ) : (
                announcements.map((a) => (
                  <Card 
                    key={a.id} 
                    sx={{ 
                      mb: 2,
                      boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                      borderRadius: 2,
                      transition: 'transform 0.2s, box-shadow 0.2s',
                      '&:hover': {
                        transform: 'translateY(-2px)',
                        boxShadow: '0 4px 16px rgba(0,0,0,0.12)'
                      }
                    }}
                  >
                    <CardContent>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <Box sx={{ 
                            width: 36, 
                            height: 36, 
                            borderRadius: '50%', 
                            bgcolor: '#232b3e', 
                            display: 'flex', 
                            alignItems: 'center', 
                            justifyContent: 'center',
                            mr: 1.5
                          }}>
                            <Typography sx={{ fontSize: 18 }}>📢</Typography>
                          </Box>
                          <Typography variant="h6" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                            {a.title || 'Announcement'}
                          </Typography>
                        </Box>
                        <Tooltip title="Delete announcement">
                          <IconButton size="small" color="error" onClick={() => handleDeleteAnnouncement(a.id)}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Box>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace', lineHeight: 1.6, mb: 2 }}>
                        {a.content}
                      </Typography>
                      <Typography variant="caption" color="textSecondary" sx={{ fontFamily: 'monospace' }}>
                        📅 {new Date(a.createdAt).toLocaleString()}
                      </Typography>
                      <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={async () => {
                            const next = expandedAnnouncement === a.id ? null : a.id;
                            setExpandedAnnouncement(next);
                            if (next && !announcementComments[a.id]) {
                              await fetchAnnouncementComments(a.id);
                            }
                          }}
                          sx={{ textTransform: 'none' }}
                        >
                          {expandedAnnouncement === a.id ? 'Hide comments' : 'View comments'}
                        </Button>

                        {announcementComments[a.id] && (
                          <Chip
                            size="small"
                            variant="outlined"
                            label={`${(announcementComments[a.id] || []).length} comment${(announcementComments[a.id] || []).length !== 1 ? 's' : ''}`}
                          />
                        )}

                        <Tooltip title="Refresh commenters">
                          <span>
                            <IconButton
                              size="small"
                              onClick={async () => {
                                await fetchAnnouncementComments(a.id);
                                toast.success('Commenters refreshed');
                              }}
                              sx={{ ml: 0.5 }}
                            >
                              <RefreshIcon fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>

                        {expandedAnnouncement === a.id && (
                          <Box sx={{ mt: 2 }}>
                            {(() => {
                              const comments = announcementComments[a.id] || [];
                              if (!comments.length) {
                                return (
                                  <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                                    No comments yet.
                                  </Typography>
                                );
                              }
                              return (
                                <>
                                  <Typography variant="subtitle2" sx={{ fontFamily: 'monospace', mb: 1 }}>
                                    {`${comments.length} comment${comments.length !== 1 ? 's' : ''}`}
                                  </Typography>
                                  <List>
                                    {comments.map(c => {
                                      const nameFromRoster = getStudentName(c.userId);
                                      const fallbackName = `${(c.firstName || '').trim()} ${(c.lastName || '').trim()}`.trim() || c.email;
                                      const display = nameFromRoster && !nameFromRoster.startsWith('Student #') ? nameFromRoster : fallbackName;
                                      return (
                                        <ListItem key={`comment-${a.id}-${c.id}`} alignItems="flex-start" divider>
                                          <ListItemText
                                            primary={
                                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                                                <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>{display}</Typography>
                                                <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                                                  {new Date(c.createdAt).toLocaleString()}
                                                </Typography>
                                              </Box>
                                            }
                                            secondary={
                                              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', fontFamily: 'monospace' }}>
                                                {c.content}
                                              </Typography>
                                            }
                                          />
                                        </ListItem>
                                      );
                                    })}
                                  </List>
                                  <Box sx={{ mt: 1 }}>
                                    <TextField
                                      fullWidth
                                      placeholder="Write a comment..."
                                      value={newAnnouncementComment[a.id] || ''}
                                      onChange={(e) => setNewAnnouncementComment(prev => ({ ...prev, [a.id]: e.target.value }))}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                          e.preventDefault();
                                          if ((newAnnouncementComment[a.id] || '').trim()) {
                                            handlePostAnnouncementComment(a.id);
                                          }
                                        }
                                      }}
                                      sx={{ bgcolor: '#fff' }}
                                      InputProps={{
                                        endAdornment: (
                                          <InputAdornment position="end">
                                            <IconButton
                                              size="small"
                                              disabled={postingComment[a.id] || !(newAnnouncementComment[a.id] || '').trim()}
                                              onClick={() => handlePostAnnouncementComment(a.id)}
                                            >
                                              <SendIcon fontSize="small" />
                                            </IconButton>
                                          </InputAdornment>
                                        )
                                      }}
                                    />
                                  </Box>
                                </>
                              );
                            })()}
                          </Box>
                        )}
                      </Box>
                    </CardContent>
                  </Card>
                ))
              )}
            </Box>
          )}
          {tabValue === 1 && (
            <Box>
              {/* Toggleable Assignment Creation */}
              {!showAssignmentForm ? (
                <Button
                  variant="contained"
                  sx={{ 
                    mb: 3,
                    bgcolor: '#232b3e',
                    fontFamily: 'monospace',
                    fontWeight: 600,
                    px: 3,
                    '&:hover': { bgcolor: '#1a1f2e' }
                  }}
                  onClick={() => setShowAssignmentForm(true)}
                >
                  ➕ Create Assignment
                </Button>
              ) : (
                <Paper elevation={2} sx={{ p: 3, mb: 3, bgcolor: '#f8f9fa', borderRadius: 2, boxShadow: '0 2px 12px rgba(0,0,0,0.08)' }}>
                  <Typography variant="h6" sx={{ mb: 2, fontFamily: 'monospace', fontWeight: 600 }}>
                    📝 Create Assignment
                  </Typography>
                  <form onSubmit={handleAssignmentSubmit}>
                    {availableMultiClasses.length > 0 && (
                      <Box sx={{ mb: 2 }}>
                        <Typography variant="body2" sx={{ mb: 1, fontWeight: 500 }}>
                          For classes
                        </Typography>
                        <TextField
                          select
                          fullWidth
                          label="Select classes"
                          value={selectedClassIds.map((id) => String(id))}
                          onChange={(e) => {
                            const rawValue = e.target.value as unknown;
                            const value = rawValue as string | string[];
                            const values = Array.isArray(value) ? value : [value];
                            const ids = values.map((v: string) => Number(v));
                            setSelectedClassIds(ids);
                          }}
                          SelectProps={{ multiple: true }}
                          sx={{
                            bgcolor: '#fff',
                            borderRadius: 1,
                          }}
                        >
                          {availableMultiClasses.map((c) => (
                            <MenuItem key={c.id} value={String(c.id)}>
                              {c.label}
                            </MenuItem>
                          ))}
                        </TextField>
                      </Box>
                    )}
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="body2" sx={{ mb: 1, fontWeight: 500 }}>
                        Assignment Title
                      </Typography>
                      <TextField
                        fullWidth
                        placeholder="Enter assignment title"
                        value={newAssignment.title}
                        onChange={e => setNewAssignment({ ...newAssignment, title: e.target.value })}
                        sx={{ 
                          bgcolor: '#fff', 
                          borderRadius: 1,
                          '& .MuiOutlinedInput-root': {
                            '& fieldset': {
                              borderColor: '#e0e0e0',
                            },
                            '&:hover fieldset': {
                              borderColor: '#1976d2',
                            },
                          }
                        }}
                        required
                      />
                    </Box>
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="body2" sx={{ mb: 1, fontWeight: 500 }}>
                        Assignment Description
                      </Typography>
                      <TextField
                        fullWidth
                        multiline
                        rows={4}
                        placeholder="Enter assignment description and instructions"
                        value={newAssignment.description}
                        onChange={e => setNewAssignment({ ...newAssignment, description: e.target.value })}
                        sx={{ 
                          bgcolor: '#fff', 
                          borderRadius: 1,
                          '& .MuiOutlinedInput-root': {
                            '& fieldset': {
                              borderColor: '#e0e0e0',
                            },
                            '&:hover fieldset': {
                              borderColor: '#1976d2',
                            },
                          }
                        }}
                        required
                      />
                    </Box>
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="body2" sx={{ mb: 1, fontWeight: 500 }}>
                        Max points (perfect score)
                      </Typography>
                      <TextField
                        fullWidth
                        type="number"
                        inputProps={{ min: 1 }}
                        placeholder="e.g. 25"
                        value={maxPoints}
                        onChange={e => setMaxPoints(e.target.value)}
                        sx={{ 
                          bgcolor: '#fff', 
                          borderRadius: 1,
                          '& .MuiOutlinedInput-root': {
                            '& fieldset': {
                              borderColor: '#e0e0e0',
                            },
                            '&:hover fieldset': {
                              borderColor: '#1976d2',
                            },
                          }
                        }}
                      />
                      <Typography variant="caption" color="textSecondary">
                        System grade will be computed out of this value instead of 100.
                      </Typography>
                    </Box>
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="body2" sx={{ mb: 1, fontWeight: 500 }}>
                        Teacher solution (optional)
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 1 }}>
                        <TextField
                          label="Solution language"
                          placeholder="e.g. C or Java"
                          value={solutionLanguage}
                          onChange={e => setSolutionLanguage(e.target.value)}
                          sx={{ bgcolor: '#fff', borderRadius: 1, minWidth: 180 }}
                          size="small"
                        />
                        <Button
                          variant="outlined"
                          component="label"
                          sx={{ textTransform: 'none' }}
                        >
                          Upload solution file (.c / .java)
                          <input
                            type="file"
                            hidden
                            accept=".c,.java"
                            onChange={handleSolutionFileChange}
                          />
                        </Button>
                      </Box>
                      <TextField
                        fullWidth
                        multiline
                        minRows={6}
                        placeholder="Paste the reference solution code here"
                        value={solutionCode}
                        onChange={e => setSolutionCode(e.target.value)}
                        sx={{ bgcolor: '#fff', borderRadius: 1 }}
                      />
                      <Typography variant="caption" color="textSecondary">
                        This solution is used only by the system to check correctness and plagiarism; it is not shown to students.
                      </Typography>
                    </Box>
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="body2" sx={{ mb: 1, fontWeight: 500 }}>
                        Curve bands (optional)
                      </Typography>
                      <Typography variant="caption" color="textSecondary" sx={{ display: 'block', mb: 1 }}>
                        Define how many students fall into each score range, as a percent of the class. Ranges are percentages of max points.
                      </Typography>
                      <Box sx={{
                        display: 'grid',
                        gridTemplateColumns: '1fr repeat(3, 1fr)',
                        gap: 1,
                        mb: 1
                      }}>
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>Label</Typography>
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>Min %</Typography>
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>Max %</Typography>
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>% of class</Typography>
                      </Box>
                      {curveBands.map((band, idx) => (
                        <Box
                          key={idx}
                          sx={{
                            display: 'grid',
                            gridTemplateColumns: '1fr repeat(3, 1fr)',
                            gap: 1,
                            mb: 0.5
                          }}
                        >
                          <TextField
                            value={band.label}
                            onChange={e => {
                              const v = e.target.value;
                              setCurveBands(prev => prev.map((b, i) => i === idx ? { ...b, label: v } : b));
                            }}
                            size="small"
                            sx={{ bgcolor: '#fff', borderRadius: 1 }}
                          />
                          <TextField
                            value={band.minScorePct}
                            onChange={e => {
                              const v = e.target.value;
                              setCurveBands(prev => prev.map((b, i) => i === idx ? { ...b, minScorePct: v } : b));
                            }}
                            size="small"
                            type="number"
                            sx={{ bgcolor: '#fff', borderRadius: 1 }}
                          />
                          <TextField
                            value={band.maxScorePct}
                            onChange={e => {
                              const v = e.target.value;
                              setCurveBands(prev => prev.map((b, i) => i === idx ? { ...b, maxScorePct: v } : b));
                            }}
                            size="small"
                            type="number"
                            sx={{ bgcolor: '#fff', borderRadius: 1 }}
                          />
                          <TextField
                            value={band.sharePct}
                            onChange={e => {
                              const v = e.target.value;
                              setCurveBands(prev => prev.map((b, i) => i === idx ? { ...b, sharePct: v } : b));
                            }}
                            size="small"
                            type="number"
                            sx={{ bgcolor: '#fff', borderRadius: 1 }}
                          />
                        </Box>
                      ))}
                    </Box>
                    <Box sx={{ mb: 2 }}>
                      <Typography variant="body2" sx={{ mb: 1, fontWeight: 500 }}>
                        Attachments (Optional)
                      </Typography>
                      <Box sx={{ 
                        border: '2px dashed #e0e0e0', 
                        borderRadius: 1, 
                        p: 2, 
                        textAlign: 'center',
                        bgcolor: '#fff',
                        '&:hover': {
                          borderColor: '#1976d2',
                          bgcolor: '#f5f5f5'
                        }
                      }}>
                        <input
                          type="file"
                          id="assignment-attachment"
                          style={{ display: 'none' }}
                          onChange={handleFileChange}
                          multiple
                          accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png"
                        />
                        <label htmlFor="assignment-attachment" style={{ cursor: 'pointer' }}>
                          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                            <Typography variant="body2" color="primary" sx={{ mb: 1 }}>
                              📎 Click to attach file
                            </Typography>
                            <Typography variant="caption" color="textSecondary">
                              Supported: PDF, DOC, DOCX, TXT, JPG, PNG (Max 10MB each)
                            </Typography>
                            {selectedFiles.length > 0 && (
                              <Box sx={{ mt: 2, width: '100%', textAlign: 'left' }}>
                                {selectedFiles.map((f) => (
                                  <Box key={`${f.name}:${f.size}`} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', bgcolor: '#f7f7fa', p: 1, mb: 0.5, borderRadius: 1 }}>
                                    <Typography variant="body2" sx={{ mr: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      ✓ {f.name}
                                    </Typography>
                                    <Button size="small" color="error" onClick={() => handleRemoveFile(f.name, f.size)} sx={{ textTransform: 'none' }}>
                                      Remove
                                    </Button>
                                  </Box>
                                ))}
                              </Box>
                            )}
                          </Box>
                        </label>
                      </Box>
                    </Box>
                    <Box sx={{ mb: 3 }}>
                      <Typography variant="body2" sx={{ mb: 1, fontWeight: 500 }}>
                        Due Date
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                        <TextField
                          label="Date"
                          type="date"
                          value={dueDatePart}
                          onChange={e => {
                            const v = e.target.value;
                            setDueDatePart(v);
                            const combined = v && dueTimePart ? `${v}T${dueTimePart}` : '';
                            setNewAssignment(prev => ({ ...prev, dueDate: combined }));
                          }}
                          sx={{ 
                            bgcolor: '#fff', 
                            borderRadius: 1,
                            '& .MuiOutlinedInput-root': {
                              '& fieldset': { borderColor: '#e0e0e0' },
                              '&:hover fieldset': { borderColor: '#1976d2' },
                            }
                          }}
                          InputLabelProps={{ shrink: true }}
                          required
                        />
                        <TextField
                          label="Time"
                          type="time"
                          value={dueTimePart}
                          onChange={e => {
                            const v = e.target.value;
                            setDueTimePart(v);
                            const combined = dueDatePart && v ? `${dueDatePart}T${v}` : '';
                            setNewAssignment(prev => ({ ...prev, dueDate: combined }));
                          }}
                          sx={{ 
                            bgcolor: '#fff', 
                            borderRadius: 1,
                            '& .MuiOutlinedInput-root': {
                              '& fieldset': { borderColor: '#e0e0e0' },
                              '&:hover fieldset': { borderColor: '#1976d2' },
                            }
                          }}
                          InputLabelProps={{ shrink: true }}
                          required
                        />
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 2 }}>
                      <Button 
                        type="submit" 
                        variant="contained" 
                        sx={{ 
                          px: 4,
                          py: 1.5,
                          textTransform: 'none',
                          fontWeight: 600,
                          borderRadius: 2,
                          bgcolor: '#1976d2',
                          fontFamily: 'monospace',
                          '&:hover': { bgcolor: '#1565c0' }
                        }}
                      >
                        ✓ Add Assignment
                      </Button>
                      <Button 
                        variant="outlined" 
                        onClick={() => {
                          setNewAssignment({ title: '', description: '', dueDate: '' });
                          setSelectedFiles([]);
                          setShowAssignmentForm(false);
                        }}
                        sx={{ 
                          px: 4,
                          py: 1.5,
                          textTransform: 'none',
                          fontWeight: 600,
                          borderRadius: 2
                        }}
                      >
                        Cancel
                      </Button>
                    </Box>
                  </form>
                </Paper>
              )}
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
                    Create your first assignment above
                  </Typography>
                </Box>
              ) : (
                assignments.map((assignment) => (
                  <Card
                    key={assignment.id}
                    sx={{
                      mb: 2,
                      bgcolor: '#bcbcf8',
                      borderRadius: 2,
                      boxShadow: 2,
                      transition: 'all 0.2s ease-in-out',
                      cursor: 'pointer',
                      '&:hover': {
                        boxShadow: 4,
                        transform: 'translateY(-2px)'
                      }
                    }}
                    onClick={() => setExpandedAssignment(prev => prev === assignment.id ? null : assignment.id)}
                  >
                    <CardContent>
                      {/* Header */}
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <Box sx={{
                            width: 40,
                            height: 40,
                            borderRadius: 1.5,
                            bgcolor: '#1976d2',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            mr: 1.5
                          }}>
                            <AssignmentIcon sx={{ color: '#fff', fontSize: 24 }} />
                          </Box>
                          <Box>
                            <Typography variant="h6" sx={{ fontFamily: 'monospace', fontWeight: 700, mb: 0.5 }}>
                              {assignment.title}
                            </Typography>
                            <Typography variant="caption" color="textSecondary" sx={{ fontFamily: 'monospace' }}>
                              {(() => {
                                const rawMp: any = assignment as any;
                                const mp = (typeof rawMp.maxPoints === 'number' && rawMp.maxPoints > 0)
                                  ? rawMp.maxPoints
                                  : (typeof rawMp.max_points === 'number' && rawMp.max_points > 0 ? rawMp.max_points : 100);
                                return `Max points: ${mp} pts`;
                              })()}
                            </Typography>
                          </Box>
                        </Box>
                        <Box sx={{ display: 'flex', gap: 0.5 }}>
                          <Tooltip title="Copy to other sections">
                            <IconButton
                              size="small"
                              color="primary"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyAssignment(assignment);
                              }}
                            >
                              <ContentCopyIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Delete assignment">
                            <IconButton
                              size="small"
                              color="error"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteAssignment(assignment.id);
                              }}
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        </Box>
                      </Box>

                      {/* Summary */}
                      <Typography variant="body2" sx={{ fontFamily: 'monospace', lineHeight: 1.6, mb: 1.5 }}>
                        {assignment.description}
                      </Typography>
                      {/* Attachments (if any) */}
                      {(() => {
                        const hasArray = Array.isArray(assignment.attachments) && assignment.attachments.length > 0;
                        const legacy = (assignment as any).attachmentPath || (assignment as any).attachment_path || '';
                        if (!hasArray && !legacy) return null;
                        const makeAbs = (href: string) => {
                          if (!href) return '';
                          const h = href.trim();
                          if (/^https?:\/\//i.test(h)) return h;
                          return `${API}${h.startsWith('/') ? '' : '/'}${h}`;
                        };
                        return (
                        <Box sx={{ mb: 1.5, p: 1.25, bgcolor: 'rgba(25,118,210,0.08)', border: '1px solid #90caf9', borderRadius: 1 }}>
                          <Typography variant="subtitle2" sx={{ fontFamily: 'monospace', fontWeight: 700, mb: 0.5 }}>
                            📎 Attachments
                          </Typography>
                          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                            {hasArray && assignment.attachments!.map((att, idx) => (
                              <Button
                                key={`${assignment.id}-att-${idx}`}
                                component="a"
                                href={att.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                variant="text"
                                size="small"
                                sx={{ justifyContent: 'flex-start', textTransform: 'none', fontFamily: 'monospace' }}
                                onClick={(e) => { e.stopPropagation(); }}
                              >
                                {att.name || att.path.split('/').pop() || `Attachment ${idx + 1}`}
                              </Button>
                            ))}
                            {!hasArray && legacy && (
                              <Button
                                key={`${assignment.id}-att-legacy`}
                                component="a"
                                href={makeAbs(legacy)}
                                target="_blank"
                                rel="noopener noreferrer"
                                variant="text"
                                size="small"
                                sx={{ justifyContent: 'flex-start', textTransform: 'none', fontFamily: 'monospace' }}
                                onClick={(e) => { e.stopPropagation(); }}
                              >
                                {legacy.split('/').pop() || 'Attachment'}
                              </Button>
                            )}
                          </Box>
                        </Box>
                        );
                      })()}

                      <Box sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 2,
                        mb: expandedAssignment === assignment.id ? 1 : 2,
                        p: 1.5,
                        bgcolor: 'rgba(255,255,255,0.5)',
                        borderRadius: 1
                      }}>
                        <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                          📅 Due: {new Date(assignment.dueDate).toLocaleString()}
                        </Typography>
                        <Button
                          size="small"
                          variant="outlined"
                          color="primary"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleApplyCurve(assignment.id);
                          }}
                          sx={{ textTransform: 'none', fontFamily: 'monospace' }}
                        >
                          Apply percentile curve
                        </Button>
                      </Box>

                      {/* Expanded: Submissions */}
                      {expandedAssignment === assignment.id && (
                        <Box sx={{ mt: 1 }}>
                          <Typography variant="subtitle1" sx={{ fontFamily: 'monospace', fontWeight: 700, mb: 1 }}>
                            📨 Submissions
                          </Typography>
                          {Array.isArray(assignment.submissions) && assignment.submissions.length > 0 ? (
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                              {assignment.submissions.map((s, idx) => (
                                <Box key={idx} sx={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 1,
                                  p: 1.25,
                                  bgcolor: '#fff',
                                  borderRadius: 1
                                }}>
                                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                    <Box>
                                      <Typography sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                                        {getStudentName(s.studentId)}
                                      </Typography>
                                      <Typography variant="caption" color="textSecondary" sx={{ fontFamily: 'monospace' }}>
                                        Submitted: {new Date(s.submittedAt).toLocaleString()}
                                      </Typography>
                                    </Box>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                      {(() => {
                                        const rawMp: any = assignment as any;
                                        const maxPoints = (typeof rawMp.maxPoints === 'number' && rawMp.maxPoints > 0)
                                          ? rawMp.maxPoints
                                          : (typeof rawMp.max_points === 'number' && rawMp.max_points > 0 ? rawMp.max_points : 100);
                                        const gradeVal = typeof s.grade === 'number' ? s.grade : null;
                                        const pct = gradeVal !== null && maxPoints > 0
                                          ? Math.round((gradeVal / maxPoints) * 100)
                                          : null;
                                        const label = gradeVal !== null
                                          ? `Grade: ${gradeVal} / ${maxPoints}${pct !== null ? ` (${pct}%)` : ''}`
                                          : 'Grade: —';
                                        return <Chip label={label} size="small" />;
                                      })()}
                                      {(() => {
                                        const due = new Date(assignment.dueDate).getTime();
                                        const sub = new Date(s.submittedAt).getTime();
                                        const late = isFinite(due) && isFinite(sub) && sub > due;
                                        return late ? (
                                          <Chip
                                            label="Late"
                                            size="small"
                                            sx={{ bgcolor: '#ffebee', color: '#c62828', fontWeight: 700 }}
                                          />
                                        ) : null;
                                      })()}
                                      {typeof s.originality_score === 'number' && (
                                        <Chip
                                          label={`Originality ${Math.round(s.originality_score)}%`}
                                          size="small"
                                          sx={{
                                            bgcolor: (s.originality_score ?? 0) >= 70 ? '#e8f5e9' : '#fff3e0',
                                            color: (s.originality_score ?? 0) >= 70 ? '#2e7d32' : '#ef6c00',
                                            fontWeight: 600
                                          }}
                                        />
                                      )}
                                      {(() => {
                                        const hasText = (s.textAnswer || '').trim().length > 0;
                                        const files = Array.isArray(s.attachments) ? s.attachments : [];
                                        const first = files[0] || '';
                                        const ext = first.split('.').pop()?.toLowerCase();
                                        const hasFiles = files.length > 0;
                                        const label = hasText ? 'Text' : (hasFiles ? (ext ? `${ext.toUpperCase()} file` : 'File') : undefined);
                                        if (!label) return null;
                                        return <Chip label={label} size="small" variant="outlined" />;
                                      })()}
                                      <Button
                                        size="small"
                                        variant="outlined"
                                        onClick={(e) => { e.stopPropagation(); handleViewSubmission(assignment.id, s.studentId); }}
                                      >
                                        View Answer
                                      </Button>
                                    </Box>
                                  </Box>
                                  <Box sx={{ display: 'flex', gap: 1 }}>
                                    <TextField
                                      fullWidth
                                      size="small"
                                      multiline
                                      minRows={2}
                                      placeholder="Add comment/notes for this student..."
                                      value={feedbackByStudent[feedbackKey(assignment.id, s.studentId)] ?? ''}
                                      onChange={(e) => handleFeedbackChange(assignment.id, s.studentId, e.target.value)}
                                      onClick={(e) => { e.stopPropagation(); }}
                                      onFocus={(e) => { e.stopPropagation(); }}
                                    />
                                    <Button
                                      variant="contained"
                                      onClick={(e) => { e.stopPropagation(); handleSaveFeedback(assignment.id, s.studentId); }}
                                      sx={{ whiteSpace: 'nowrap' }}
                                    >
                                      Save
                                    </Button>
                                  </Box>
                                </Box>
                              ))}
                            </Box>
                          ) : (
                            <Typography variant="body2" color="textSecondary" sx={{ fontFamily: 'monospace' }}>
                              No submissions yet.
                            </Typography>
                          )}
                          <Divider sx={{ my: 1.5 }} />
                        </Box>
                      )}

                      {Array.isArray(assignmentComments[assignment.id]) && assignmentComments[assignment.id].length > 0 && (
                        <Box sx={{ mt: 1, mb: 1 }}>
                          <List dense sx={{ bgcolor: '#fff', borderRadius: 1 }}>
                            {assignmentComments[assignment.id].map((c) => {
                              const name = `${(c.firstName || '').trim()} ${(c.lastName || '').trim()}`.trim() || c.email || `User #${c.userId}`;
                              return (
                                <ListItem key={`assc-${assignment.id}-${c.id}`} alignItems="flex-start" divider>
                                  <ListItemText
                                    primary={
                                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                                        <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>{name}</Typography>
                                        <Typography variant="caption" color="textSecondary" sx={{ fontFamily: 'monospace' }}>{new Date(c.createdAt).toLocaleString()}</Typography>
                                      </Box>
                                    }
                                    secondary={<Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', fontFamily: 'monospace' }}>{c.content}</Typography>}
                                  />
                                </ListItem>
                              );
                            })}
                          </List>
                        </Box>
                      )}
                      <TextField
                        fullWidth
                        placeholder="Write a comment or note..."
                        value={comment[assignment.id] || ''}
                        onChange={e => handleCommentChange(assignment.id, e.target.value)}
                        sx={{
                          bgcolor: '#fff',
                          borderRadius: 1,
                          '& .MuiOutlinedInput-root': {
                            '& fieldset': { borderColor: '#e0e0e0' },
                            '&:hover fieldset': { borderColor: '#1976d2' }
                          }
                        }}
                        onClick={(e) => { e.stopPropagation(); }}
                        onFocus={(e) => { e.stopPropagation(); }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            const v = (comment[assignment.id] || '').trim();
                            if (v) { handlePostAssignmentComment(assignment.id); }
                          }
                        }}
                        InputProps={{
                          endAdornment: (
                            <InputAdornment position="end">
                              <IconButton
                                size="small"
                                disabled={postingAssignmentComment[assignment.id] || !(comment[assignment.id] || '').trim()}
                                onClick={(e) => { e.stopPropagation(); handlePostAssignmentComment(assignment.id); }}
                              >
                                <SendIcon fontSize="small" />
                              </IconButton>
                            </InputAdornment>
                          )
                        }}
                      />
                    </CardContent>
                  </Card>
                ))
              )}
            </Box>
          )}
          {tabValue === 2 && (
            <Box>
              <Typography variant="h6" sx={{ mb: 3, fontFamily: 'monospace', fontWeight: 700 }}>
                👥 Class Members ({students.length})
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
                  <Typography variant="h6" color="textSecondary" sx={{ mb: 1, fontFamily: 'monospace' }}>
                    🔍 No matching members
                  </Typography>
                  <Typography variant="body2" color="textSecondary" sx={{ fontFamily: 'monospace' }}>
                    Try a different search or clear the search box
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {filteredMembers.map((person, index) => (
                    <Card 
                      key={person.id || index}
                      sx={{
                        boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                        borderRadius: 2,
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
                            {person.enrolledAt && (
                              <Typography variant="caption" color="textSecondary" sx={{ fontFamily: 'monospace' }}>
                                📅 Enrolled: {new Date(person.enrolledAt).toLocaleDateString()}
                              </Typography>
                            )}
                          </Box>
                        </Box>
                      </CardContent>
                    </Card>
                  ))}
                </Box>
              )}
            </Box>
          )}
          {tabValue === 3 && (
            <Box sx={{ width: '100%' }}>
              {classId ? (
                <GradebookGrid classId={classId} />
              ) : (
                <Typography variant="body1" color="textSecondary">No class selected.</Typography>
              )}
            </Box>
          )}
          </Box>
        </Paper>
      </Box>
    </Box>

    {/* View Submission Dialog */}
    <Dialog open={viewOpen} onClose={() => setViewOpen(false)} fullWidth maxWidth="md">
      <DialogTitle sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
        {viewData?.studentName || 'Submission'}
      </DialogTitle>
      <DialogContent dividers sx={{ bgcolor: '#fafbfc' }}>
        {viewLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress />
          </Box>
        ) : viewData ? (
          <Box>
            {viewData.submittedAt && (
              <Typography variant="caption" sx={{ display: 'block', mb: 1, color: 'text.secondary', fontFamily: 'monospace' }}>
                Submitted: {new Date(viewData.submittedAt as string).toLocaleString()}
              </Typography>
            )}
            {viewData.grade !== undefined && (
              <Typography variant="body2" sx={{ mb: 0.5, fontFamily: 'monospace' }}>
                Grade: {viewData.grade ?? '—'}
              </Typography>
            )}
            {viewData.feedback && (
              <Typography variant="body2" sx={{ mb: 2, fontFamily: 'monospace' }}>
                Feedback: {viewData.feedback}
              </Typography>
            )}
            <Typography variant="subtitle2" sx={{ mb: 1, fontFamily: 'monospace', fontWeight: 700 }}>Answer</Typography>
            <Box
              sx={{
                p: 2,
                bgcolor: '#fff',
                border: '1px solid #e0e0e0',
                borderRadius: 1,
                fontFamily: 'monospace',
                fontSize: 14,
                whiteSpace: 'pre',
                overflowX: 'auto',
              }}
            >
              {(() => {
                const raw = viewData.answer || '';
                if (!raw.trim()) {
                  return <Typography variant="body2" color="textSecondary">(empty)</Typography>;
                }
                return raw;
              })()}
            </Box>

            <Box sx={{ mt: 3 }}>
              <Typography variant="subtitle2" sx={{ mb: 1, fontFamily: 'monospace', fontWeight: 700 }}>
                Matching Code Lines
              </Typography>
              <Box
                sx={{
                  p: 2,
                  bgcolor: '#fff',
                  border: '1px dashed #e0e0e0',
                  borderRadius: 1,
                  fontFamily: 'monospace',
                  fontSize: 13,
                  maxHeight: 220,
                  overflow: 'auto',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {(() => {
                  const lc = viewData.plagiarismLineCounts || {};
                  const entries = Object.entries(lc).filter(([line, count]) => (line || '').trim() && (count as number) > 0);
                  if (!entries.length) {
                    return (
                      <Typography variant="body2" color="textSecondary" sx={{ fontFamily: 'monospace' }}>
                        No matching lines were detected against other submissions.
                      </Typography>
                    );
                  }
                  return entries.map(([line, count], idx) => (
                    <Box key={idx} sx={{ mb: 0.5 }}>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                        [{count}×] {line}
                      </Typography>
                    </Box>
                  ));
                })()}
              </Box>
            </Box>
          </Box>
        ) : (
          <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>No submission found</Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setViewOpen(false)}>Close</Button>
      </DialogActions>
    </Dialog>

    {/* Copy Assignment Dialog */}
    <Dialog 
      open={copyDialogOpen} 
      onClose={() => !isCopying && setCopyDialogOpen(false)} 
      maxWidth="sm" 
      fullWidth
      sx={{ '& .MuiDialog-paper': { minHeight: '200px' } }}
    >
      <DialogTitle>Copy Assignment to Sections</DialogTitle>
      <DialogContent>
        <Typography variant="body1" gutterBottom>
          Select sections to copy "{copyingAssignment?.title}" to:
        </Typography>
        <List dense sx={{ width: '100%', maxWidth: '100%', bgcolor: 'background.paper' }}>
          {availableMultiClasses.map((section) => (
            <ListItem 
              key={section.id}
              disablePadding
              sx={{ width: '100%', pr: 1 }}
            >
              <ListItemButton 
                onClick={() => handleSectionToggle(section.id)}
                disabled={isCopying}
                sx={{ 
                  width: '100%',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  px: 2,
                  py: 1
                }}
              >
                <ListItemText 
                  primary={section.label} 
                  primaryTypographyProps={{
                    noWrap: false,
                    style: { 
                      whiteSpace: 'normal',
                      wordBreak: 'break-word',
                      paddingRight: '16px' // Add some right padding
                    }
                  }}
                />
                <Checkbox
                  edge="end"
                  checked={selectedSections.includes(section.id)}
                  tabIndex={-1}
                  disableRipple
                  sx={{ 
                    ml: 2,
                    '& .MuiSvgIcon-root': { fontSize: 28 } // Make the checkbox slightly larger
                  }}
                />
              </ListItemButton>
            </ListItem>
            ))}
          {availableMultiClasses.length <= 1 && (
            <Typography variant="body2" color="textSecondary" sx={{ mt: 2, textAlign: 'center' }}>
              No other sections available to copy to.
            </Typography>
          )}
        </List>
      </DialogContent>
      <DialogActions>
        <Button 
          onClick={() => setCopyDialogOpen(false)}
          disabled={isCopying}
        >
          Cancel
        </Button>
        <Button 
          onClick={handleCopySubmit} 
          color="primary" 
          variant="contained"
          disabled={selectedSections.length === 0 || isCopying}
        >
          {isCopying ? 'Copying...' : `Copy to ${selectedSections.length} section${selectedSections.length !== 1 ? 's' : ''}`}
        </Button>
      </DialogActions>
    </Dialog>
    </>
  );
};

export default TeacherClassroom;