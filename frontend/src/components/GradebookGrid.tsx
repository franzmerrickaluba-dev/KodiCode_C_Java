import React, { useEffect, useMemo, useState } from 'react';
import { Box, Button, CircularProgress, IconButton, Paper, TextField, Tooltip, Typography, Chip, Dialog, DialogTitle, DialogContent, DialogActions, Menu, MenuItem } from '@mui/material';
import InfoIcon from '@mui/icons-material/Info';
import DownloadIcon from '@mui/icons-material/Download';
import PersonIcon from '@mui/icons-material/Person';
import AssignmentIcon from '@mui/icons-material/Assignment';
import { toast } from 'react-toastify';

interface Assignment {
  id: number;
  title: string;
  dueDate: string;
  maxPoints?: number | null;
  submissions?: Array<{
    studentId: number;
    grade: number | null;
    feedback?: string | null;
    originality?: number | null;
    matchCount?: number | null;
    submittedAt?: string;
    correctness?: number | null;
    similarity?: number | null;
  }>;
}

interface Student {
  id: number;
  firstName?: string;
  lastName?: string;
  name?: string;
  email: string;
  role: 'Teacher' | 'Student';
}

interface GradebookGridProps {
  classId: string;
}

const GradebookGrid: React.FC<GradebookGridProps> = ({ classId }) => {
  const API = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8000';
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [editing, setEditing] = useState<{ assignmentId: number; studentId: number; type: 'grade' | 'feedback' } | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [currentFeedback, setCurrentFeedback] = useState<{ [key: string]: string }>({});
  const [feedbackDialog, setFeedbackDialog] = useState<{ open: boolean; assignmentId: number | null; studentId: number | null; value: string }>({ open: false, assignmentId: null, studentId: null, value: '' });
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [exportAnchorEl, setExportAnchorEl] = useState<null | HTMLElement>(null);

  useEffect(() => {
    if (classId) fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      if (!token) return;

      const [assRes, stuRes] = await Promise.all([
        fetch(`${API}/api/assignments/teacher.php?classId=${classId}`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API}/api/students/class_students.php?classId=${classId}`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      const [assText, stuText] = await Promise.all([assRes.text(), stuRes.text()]);
      let assData: any = {}; try { assData = assText ? JSON.parse(assText) : {}; } catch { assData = {}; }

      if (assRes.ok) {
        const list = Array.isArray(assData?.data?.assignments)
          ? assData.data.assignments
          : (Array.isArray(assData?.assignments)
            ? assData.assignments
            : (Array.isArray(assData?.data)
              ? assData.data
              : []));
        setAssignments(list || []);
      } else {
        toast.error((assData && (assData.message || assData.error)) || 'Failed to load assignments');
      }

      try {
        const parsed = JSON.parse(stuText);
        if (stuRes.ok && parsed.status === 'success') {
          const stus = Array.isArray(parsed.data?.students) ? parsed.data.students.filter((s: any) => s.role !== 'Teacher') : [];
          setStudents(stus);
        } else {
          toast.error(parsed.message || 'Failed to load students');
          setStudents([]);
        }
      } catch (err) {
        toast.error('Invalid students response');
        setStudents([]);
      }
    } catch (e: any) {
      toast.error(e.message || 'Failed to load gradebook');
    } finally {
      setLoading(false);
    }
  };

  const filteredAssignments = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return assignments;
    return assignments.filter(a => (a.title || '').toLowerCase().includes(q));
  }, [assignments, searchTerm]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return students;
    return students.filter(s => {
      const nm = (s.name || `${s.firstName || ''} ${s.lastName || ''}` || '').toLowerCase();
      const email = (s.email || '').toLowerCase();
      return nm.includes(q) || email.includes(q);
    });
  }, [students, searchTerm]);

  const maxPointsFor = (a: Assignment): number => {
    const raw: any = a as any;
    const mp = typeof raw.maxPoints === 'number' ? raw.maxPoints : (raw.max_points ?? null);
    return mp && mp > 0 ? mp : 100;
  };

  const percentageFor = (a: Assignment, grade: number | null | undefined): number | null => {
    if (grade === null || grade === undefined) return null;
    const mp = maxPointsFor(a);
    if (!mp || mp <= 0) return null;
    return (grade / mp) * 100;
  };

  const rows = useMemo(() => {
    const byStudent = filteredStudents.map((s) => {
      const gradeMap: Record<number, { grade: number | null; maxPoints: number }> = {};
      for (const a of filteredAssignments) {
        const sub = a.submissions?.find((x) => x.studentId === s.id);
        const g = sub?.grade ?? null;
        gradeMap[a.id] = { grade: g, maxPoints: maxPointsFor(a) };
      }
      return { student: s, grades: gradeMap };
    });
    return byStudent;
  }, [filteredStudents, filteredAssignments]);

  const studentAverage = (grades: Record<number, { grade: number | null; maxPoints: number }>) => {
    const vals = Object.values(grades)
      .map(({ grade, maxPoints }) => {
        if (grade === null || grade === undefined || !maxPoints) return null;
        return (grade / maxPoints) * 100;
      })
      .filter((g): g is number => typeof g === 'number');
    if (!vals.length) return null;
    const sum = vals.reduce((a, b) => a + b, 0);
    return Math.round((sum / vals.length) * 100) / 100;
  };

  const assignmentAverage = (assignmentId: number) => {
    const vals: number[] = [];
    for (const r of rows) {
      const entry = r.grades[assignmentId];
      if (!entry || entry.grade === null || entry.grade === undefined) continue;
      if (!entry.maxPoints) continue;
      vals.push((entry.grade / entry.maxPoints) * 100);
    }
    if (!vals.length) return null;
    const sum = vals.reduce((a, b) => a + b, 0);
    return Math.round((sum / vals.length) * 100) / 100;
  };

  const startEdit = (assignmentId: number, studentId: number, current: number | null, type: 'grade' | 'feedback' = 'grade', currentFeedback: string = '') => {
    setEditing({ assignmentId, studentId, type });
    setEditValue(type === 'grade' ? (current !== null && current !== undefined ? String(current) : '') : currentFeedback);
  };

  const openFeedbackDialog = (assignmentId: number, studentId: number, initial: string = '') => {
    setFeedbackDialog({ open: true, assignmentId, studentId, value: initial });
  };

  const closeFeedbackDialog = () => {
    setFeedbackDialog({ open: false, assignmentId: null, studentId: null, value: '' });
  };

  const saveFeedback = async () => {
    if (!feedbackDialog.open || feedbackDialog.assignmentId == null || feedbackDialog.studentId == null) return;
    const assignmentId = feedbackDialog.assignmentId;
    const studentId = feedbackDialog.studentId;
    const val = feedbackDialog.value.trim();
    try {
      const token = localStorage.getItem('token');
      const requestBody: any = { assignmentId, studentId, feedback: val };
      const res = await fetch(`${API}/api/submissions/grade.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(requestBody)
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to save feedback');
      setAssignments((prev) => prev.map((a) => {
        if (a.id !== assignmentId) return a;
        const subs = a.submissions ? [...a.submissions] : [];
        const idx = subs.findIndex(s => s.studentId === studentId);
        if (idx >= 0) {
          subs[idx] = { ...subs[idx], feedback: val };
        } else {
          subs.push({ studentId, grade: null, feedback: val } as any);
        }
        return { ...a, submissions: subs };
      }));
      toast.success('Feedback saved');
      closeFeedbackDialog();
    } catch (e: any) {
      toast.error(e.message || 'Failed to save feedback');
    }
  };

  const saveEdit = async () => {
    if (!editing) return;
    const { assignmentId, studentId, type } = editing;
    const val = editValue.trim();
    
    if (type === 'grade') {
      if (val === '') { setEditing(null); return; }
      const num = Number(val);
      if (!Number.isFinite(num) || num < 0 || num > 100) {
        toast.error('Grade must be a number between 0 and 100');
        return;
      }
    }
    try {
      const token = localStorage.getItem('token');
      const isUpdatingFeedback = type === 'feedback';
      const requestBody: any = { assignmentId, studentId };
      
      if (type === 'grade') {
        requestBody.grade = Number(val);
      } else if (type === 'feedback') {
        requestBody.feedback = val;
      }
      
      const res = await fetch('http://localhost:8000/api/submissions/grade.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(requestBody)
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to save grade');
      // Optimistically update local state
      setAssignments((prev) => prev.map((a) => {
        if (a.id !== assignmentId) return a;
        const subs = a.submissions ? [...a.submissions] : [];
        const idx = subs.findIndex(s => s.studentId === studentId);
        
        if (idx >= 0) {
          const updatedSubmission = { ...subs[idx] };
          if (type === 'grade') {
            updatedSubmission.grade = Number(val);
          } else if (type === 'feedback') {
            updatedSubmission.feedback = val;
          }
          subs[idx] = updatedSubmission;
        } else {
          const newSubmission: any = { studentId };
          if (type === 'grade') {
            newSubmission.grade = Number(val);
          } else if (type === 'feedback') {
            newSubmission.feedback = val;
          }
          subs.push(newSubmission);
        }
        return { ...a, submissions: subs };
      }));
      setEditing(null);
      toast.success('Grade saved');
    } catch (e: any) {
      toast.error(e.message || 'Failed to save grade');
    }
  };

  const exportCsv = () => {
    const headers = ['Student', ...filteredAssignments.map((a) => a.title), 'Average'];
    const lines: string[] = [];
    lines.push(headers.map((h) => '"' + h.replace(/"/g, '""') + '"').join(','));

    for (const r of rows) {
      const fullName = r.student.name || `${r.student.firstName || ''} ${r.student.lastName || ''}`.trim();
      const vals = filteredAssignments.map((a) => r.grades[a.id] ?? '');
      const avg = studentAverage(r.grades);
      lines.push(['"' + fullName.replace(/"/g, '""') + '"', ...vals, avg ?? ''].join(','));
    }

    const footer = ['Average', ...filteredAssignments.map((a) => assignmentAverage(a.id) ?? ''), ''];
    lines.push(footer.join(','));

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const fname = `gradebook_${classId}_${new Date().toISOString().slice(0,10)}.csv`;
    a.setAttribute('download', fname);
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPdf = () => {
    if (!filteredStudents.length || !filteredAssignments.length) return;

    const now = new Date();
    const generated = now.toLocaleString();

    const sections = filteredStudents.map((student) => {
      const fullName = (student.name || `${student.firstName || ''} ${student.lastName || ''}`.trim()).replace(/</g, '&lt;');
      const email = (student.email || '').replace(/</g, '&lt;');
      const studentRow = rows.find(r => r.student.id === student.id);
      const avg = studentRow ? studentAverage(studentRow.grades) : null;

      const assignmentsHtml = filteredAssignments.map((a) => {
        const sub = a.submissions?.find(s => s.studentId === student.id);
        const gradeEntry = studentRow ? studentRow.grades[a.id] : null;
        const grade = gradeEntry ? gradeEntry.grade : null;
        const originality = typeof sub?.originality === 'number' ? Math.round(sub.originality) : null;
        const matchCount = typeof sub?.matchCount === 'number' ? sub.matchCount : null;
        const correctness = typeof sub?.correctness === 'number' ? Math.round(sub.correctness) : null;
        const similarity = typeof sub?.similarity === 'number' ? Math.round(sub.similarity) : null;
        return `
          <tr>
            <td style="padding:4px 8px;border-bottom:1px solid #eee;">${(a.title || '').replace(/</g,'&lt;')}</td>
            <td style="padding:4px 8px;border-bottom:1px solid #eee;">${grade !== null ? grade : '-'}${originality !== null ? ` (Originality: ${originality}%${matchCount !== null ? ` (matches: ${matchCount})` : ''})` : ''}${correctness !== null ? ` (Correctness: ${correctness}%)` : ''}${similarity !== null ? ` (Similarity: ${similarity}%)` : ''}</td>
          </tr>`;
      }).join('');

      return `
        <section style="page-break-after: always; margin: 24px auto; max-width: 900px; border: 1px solid #cfd8dc; border-radius: 8px; padding: 24px; background-color: #ffffff; box-shadow: 0 2px 6px rgba(0,0,0,0.06);">
          <header style="display: flex; align-items: center; border-bottom: 2px solid #90a4ae; padding-bottom: 12px; margin-bottom: 16px;">
            <div style="width: 52px; height: 52px; border-radius: 50%; background-color: #1e88e5; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: bold; font-size: 24px; margin-right: 16px; font-family: 'Segoe UI', Arial, sans-serif;">
              S
            </div>
            <div>
              <div style="font-size: 18px; font-weight: 700; font-family: 'Segoe UI', Arial, sans-serif; color: #263238;">Kodi Code</div>
              <div style="font-size: 12px; font-family: 'Segoe UI', Arial, sans-serif; color: #607d8b;">Official Student Grade Report</div>
            </div>
          </header>

          <div style="margin-bottom: 16px;">
            <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 14px; margin: 2px 0;"><strong>Student Name:</strong> ${fullName}</div>
            ${email ? `<div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 14px; margin: 2px 0;"><strong>Email:</strong> ${email}</div>` : ''}
            <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 14px; margin: 2px 0;"><strong>Class ID:</strong> ${classId}</div>
            <div style="font-family: 'Segoe UI', Arial, sans-serif; font-size: 13px; margin: 2px 0; color: #607d8b;"><strong>Generated:</strong> ${generated}</div>
          </div>

          <div style="margin: 12px 0 8px 0; padding: 8px 10px; background-color: #eceff1; border-radius: 4px; font-family: 'Segoe UI', Arial, sans-serif; font-size: 13px; font-weight: 600; color: #37474f;">
            Assignment Breakdown
          </div>

          <table style="border-collapse: collapse; width: 100%; font-family: 'Segoe UI', Arial, sans-serif; font-size: 12px;">
            <thead>
              <tr>
                <th style="text-align:left;padding:6px 8px;border-bottom:1px solid #b0bec5; background-color:#eceff1;">Title</th>
                <th style="text-align:left;padding:6px 8px;border-bottom:1px solid #b0bec5; background-color:#eceff1;">Details</th>
              </tr>
            </thead>
            <tbody>
              ${assignmentsHtml}
            </tbody>
          </table>

          <div style="margin-top: 12px; padding-top: 8px; border-top: 1px dashed #cfd8dc; font-family: 'Segoe UI', Arial, sans-serif; font-size: 13px;">
            <strong>Overall average grade:</strong> ${avg !== null ? avg : '-'}
          </div>
        </section>`;
    }).join('\n');

    const html = `<!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Class Gradebook – Student Reports</title>
        </head>
        <body style="font-family: 'Segoe UI', Arial, sans-serif; padding: 32px; background-color:#eceff1;">
          <main>
            ${sections}
          </main>
        </body>
      </html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const fname = `gradebook_${classId}_${new Date().toISOString().slice(0,10)}_reports.html`;
    a.setAttribute('download', fname);
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportButtonClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    setExportAnchorEl(event.currentTarget);
  };

  const handleExportClose = () => {
    setExportAnchorEl(null);
  };

  const handleExportCsv = () => {
    exportCsv();
    handleExportClose();
  };

  const handleExportPdf = () => {
    downloadPdf();
    handleExportClose();
  };

  return (
    <Paper sx={{ width: '100%', overflow: 'auto', borderRadius: 2, boxShadow: '0 2px 12px rgba(0,0,0,0.08)' }}>
      {/* Header */}
      <Box sx={{ 
        p: 3, 
        bgcolor: '#232b3e',
        color: '#fff',
        borderRadius: '8px 8px 0 0',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <Box>
          <Typography variant="h5" sx={{ fontFamily: 'monospace', fontWeight: 700, mb: 0.5 }}>
            📊 Class Gradebook
          </Typography>
          <Typography variant="body2" sx={{ fontFamily: 'monospace', opacity: 0.9 }}>
            {filteredStudents.length} Students • {filteredAssignments.length} Assignments
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <TextField
            placeholder="Search students or assignments"
            size="small"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            sx={{
              bgcolor: 'rgba(255,255,255,0.12)',
              borderRadius: 1,
              input: { color: '#fff', fontFamily: 'monospace' }
            }}
            InputProps={{ style: { color: '#fff' } }}
          />
          <>
            <Button
              variant="contained"
              startIcon={<DownloadIcon />}
              onClick={handleExportButtonClick}
              disabled={loading || !classId || !filteredAssignments.length || !filteredStudents.length}
              sx={{
                bgcolor: '#1976d2',
                fontFamily: 'monospace',
                fontWeight: 600,
                '&:hover': { bgcolor: '#1565c0' },
                '&:disabled': { bgcolor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.3)' }
              }}
            >
              Export
            </Button>
            <Menu
              anchorEl={exportAnchorEl}
              open={Boolean(exportAnchorEl)}
              onClose={handleExportClose}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
              <MenuItem onClick={handleExportCsv}>Export CSV</MenuItem>
              <MenuItem onClick={handleExportPdf}>Download as PDF</MenuItem>
            </Menu>
          </>
        </Box>
      </Box>

      <Box sx={{ p: 3 }}>

      {!classId ? (
        <Box sx={{ 
          textAlign: 'center', 
          py: 8,
          bgcolor: '#f9fafb',
          borderRadius: 2,
          border: '2px dashed #e0e0e0'
        }}>
          <Typography variant="h6" color="text.secondary" sx={{ mb: 1, fontFamily: 'monospace' }}>
            📊 No class selected
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
            Select a class to view the gradebook
          </Typography>
        </Box>
      ) : loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '40vh' }}>
          <CircularProgress sx={{ color: '#232b3e' }} />
        </Box>
      ) : assignments.length === 0 ? (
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
            Create assignments to start tracking grades
          </Typography>
        </Box>
      ) : (
        <Box sx={{ width: '100%', overflow: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0 }}>
            <thead>
              <tr>
                <th style={{ 
                  textAlign: 'left', 
                  padding: '16px', 
                  borderBottom: '2px solid #232b3e',
                  backgroundColor: '#f5f7fa',
                  minWidth: 220,
                  fontFamily: 'monospace',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  position: 'sticky',
                  left: 0,
                  zIndex: 2
                }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PersonIcon sx={{ fontSize: 18, color: '#232b3e' }} />
                    Student
                  </Box>
                </th>
                {filteredAssignments.map((a) => (
                  <th key={a.id} style={{ 
                    textAlign: 'center', 
                    padding: '16px 12px', 
                    borderBottom: '2px solid #232b3e',
                    backgroundColor: '#f5f7fa',
                    minWidth: 150,
                    fontFamily: 'monospace'
                  }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.25 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <AssignmentIcon sx={{ fontSize: 16, color: '#1976d2' }} />
                        <Typography sx={{ fontWeight: 600, fontSize: '0.85rem', fontFamily: 'monospace' }}>
                          {a.title}
                        </Typography>
                      </Box>
                      <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                        📅 {new Date(a.dueDate).toLocaleDateString()}
                      </Typography>
                      <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                        {(() => {
                          const mp = maxPointsFor(a);
                          return `Max: ${mp} pts`;
                        })()}
                      </Typography>
                    </Box>
                  </th>
                ))}
                <th style={{ 
                  textAlign: 'center', 
                  padding: '16px 12px', 
                  borderBottom: '2px solid #232b3e',
                  backgroundColor: '#f5f7fa',
                  minWidth: 120,
                  fontFamily: 'monospace',
                  fontWeight: 700,
                  fontSize: '0.9rem'
                }}>
                  Average
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={filteredAssignments.length + 2} style={{ textAlign: 'center', padding: 32 }}>
                    <Box sx={{ 
                      py: 4,
                      bgcolor: '#f9fafb',
                      borderRadius: 2,
                      border: '2px dashed #e0e0e0'
                    }}>
                      <Typography variant="h6" color="text.secondary" sx={{ mb: 1, fontFamily: 'monospace' }}>
                        👥 No students yet
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                        Students will appear here once they join the class
                      </Typography>
                    </Box>
                  </td>
                </tr>
              ) : rows.map((r) => {
                const fullName = r.student.name || `${r.student.firstName || ''} ${r.student.lastName || ''}`.trim();
                const avg = studentAverage(r.grades);
                return (
                  <tr 
                    key={r.student.id} 
                    style={{ 
                      borderBottom: '1px solid #f0f0f0',
                      transition: 'background-color 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f5f7fa'}
                    onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    <td style={{ 
                      padding: '16px', 
                      fontWeight: 600,
                      fontFamily: 'monospace',
                      fontSize: '0.9rem',
                      position: 'sticky',
                      left: 0,
                      backgroundColor: 'inherit',
                      zIndex: 1
                    }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ 
                          width: 32, 
                          height: 32, 
                          borderRadius: '50%', 
                          bgcolor: '#4caf50',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 16
                        }}>
                          🎓
                        </Box>
                        {fullName}
                      </Box>
                    </td>
                    {filteredAssignments.map((a) => {
                      const entry = r.grades[a.id];
                      const g = entry ? entry.grade : null;
                      const isEditing = editing && editing.assignmentId === a.id && editing.studentId === r.student.id;
                      const sub = a.submissions?.find(s => s.studentId === r.student.id);
                      const feedback = sub?.feedback;
                      const originality = typeof sub?.originality === 'number' ? Math.round(sub!.originality!) : null;
                      const matchCount = typeof sub?.matchCount === 'number' ? sub!.matchCount! : null;
                      const correctness = typeof sub?.correctness === 'number' ? Math.round(sub!.correctness!) : null;
                      const similarity = typeof sub?.similarity === 'number' ? Math.round(sub!.similarity!) : null;
                      const pct = percentageFor(a, typeof g === 'number' ? g : null);
                      const displayColor = typeof pct === 'number'
                        ? (pct >= 90 ? '#4caf50' : pct >= 75 ? '#8bc34a' : pct >= 60 ? '#ffc107' : '#f44336')
                        : (typeof g === 'number'
                          ? (g >= 90 ? '#4caf50' : g >= 75 ? '#8bc34a' : g >= 60 ? '#ffc107' : '#f44336')
                          : '#e0e0e0');
                      const textColor = typeof g === 'number' ? '#fff' : '#999';
                      const mp = maxPointsFor(a);
                      return (
                        <td key={`${r.student.id}-${a.id}`} style={{ textAlign: 'center', padding: '12px' }}>
                          {isEditing ? (
                            <TextField
                              size="small"
                              autoFocus
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              onBlur={saveEdit}
                              onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') setEditing(null); }}
                              inputProps={{ inputMode: 'numeric', pattern: '[0-9]*', style: { textAlign: 'center', width: 64 } }}
                            />
                          ) : (
                            <Box
                              onClick={() => startEdit(a.id, r.student.id, typeof g === 'number' ? g : null)}
                              sx={{
                                p: 1.5,
                                borderRadius: 2,
                                bgcolor: displayColor,
                                color: textColor,
                                display: 'inline-flex',
                                flexDirection: 'column',
                                minWidth: '60px',
                                justifyContent: 'center',
                                alignItems: 'center',
                                cursor: 'pointer',
                                transition: 'all 0.2s',
                                fontFamily: 'monospace',
                                '&:hover': {
                                  transform: 'scale(1.05)',
                                  boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
                                }
                              }}
                              title="Click to edit grade"
                            >
                              <Typography variant="body1" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
                                {typeof g === 'number' ? g : '-'}
                              </Typography>
                              {typeof g === 'number' && (
                                <Typography variant="caption" sx={{ mt: 0.25, color: 'inherit' }}>
                                  {`/ ${mp}${typeof pct === 'number' ? ` (${pct.toFixed(1)}%)` : ''}`}
                                </Typography>
                              )}
                              {(() => {
                                const submittedAt = sub?.submittedAt ? new Date(sub.submittedAt).getTime() : NaN;
                                const dueAt = a.dueDate ? new Date(a.dueDate).getTime() : NaN;
                                const isLate = Number.isFinite(submittedAt) && Number.isFinite(dueAt) && submittedAt > dueAt;
                                return isLate ? (
                                  <Chip 
                                    label="Late" 
                                    size="small" 
                                    sx={{ mt: 0.5, bgcolor: '#ffebee', color: '#c62828', fontWeight: 700 }} 
                                  />
                                ) : null;
                              })()}
                              {originality !== null && (
                                <Typography variant="caption" sx={{ mt: 0.5, color: 'inherit' }}>
                                  Originality: {originality}%{matchCount !== null ? ` (matches: ${matchCount})` : ''}
                                </Typography>
                              )}
                              {correctness !== null && (
                                <Typography variant="caption" sx={{ mt: 0.25, color: 'inherit' }}>
                                  Correctness: {correctness}%
                                </Typography>
                              )}
                              {similarity !== null && (
                                <Typography variant="caption" sx={{ mt: 0.25, color: 'inherit' }}>
                                  Similarity: {similarity}%
                                </Typography>
                              )}
                              {feedback ? (
                                <Tooltip title="Edit feedback" arrow>
                                  <IconButton 
                                    size="small" 
                                    sx={{ ml: 0.5, color: 'inherit' }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setCurrentFeedback(prev => ({
                                        ...prev,
                                        [`${a.id}-${r.student.id}`]: feedback || ''
                                      }));
                                      openFeedbackDialog(a.id, r.student.id, feedback || '');
                                    }}
                                  >
                                    <InfoIcon fontSize="inherit" />
                                  </IconButton>
                                </Tooltip>
                              ) : null}
                            </Box>
                          )}
                        </td>
                      );
                    })}
                    <td style={{ textAlign: 'center', padding: '12px' }}>
                      <Chip 
                        label={avg !== null ? `${avg}` : '-'}
                        sx={{
                          bgcolor: avg !== null 
                            ? (avg >= 90 ? '#4caf50' : avg >= 75 ? '#8bc34a' : avg >= 60 ? '#ffc107' : '#f44336')
                            : '#e0e0e0',
                          color: avg !== null ? '#fff' : '#999',
                          fontWeight: 700,
                          fontFamily: 'monospace',
                          fontSize: '0.9rem'
                        }}
                      />
                    </td>
                  </tr>
                );
              })}
              <tr style={{ backgroundColor: '#f5f7fa' }}>
                <td style={{ 
                  padding: '16px', 
                  fontWeight: 700, 
                  borderTop: '2px solid #232b3e',
                  fontFamily: 'monospace',
                  fontSize: '0.9rem',
                  position: 'sticky',
                  left: 0,
                  backgroundColor: '#f5f7fa',
                  zIndex: 1
                }}>
                  📊 Class Average
                </td>
                {filteredAssignments.map((a) => {
                  const avg = assignmentAverage(a.id);
                  return (
                    <td key={`avg-${a.id}`} style={{ textAlign: 'center', padding: '12px', borderTop: '2px solid #232b3e' }}>
                      <Chip 
                        label={avg !== null ? `${avg}%` : '-'}
                        size="small"
                        sx={{
                          bgcolor: avg !== null 
                            ? (avg >= 90 ? '#4caf50' : avg >= 75 ? '#8bc34a' : avg >= 60 ? '#ffc107' : '#f44336')
                            : '#e0e0e0',
                          color: avg !== null ? '#fff' : '#999',
                          fontWeight: 600,
                          fontFamily: 'monospace'
                        }}
                      />
                    </td>
                  );
                })}
                <td style={{ borderTop: '2px solid #232b3e' }}></td>
              </tr>
            </tbody>
          </table>
        </Box>
      )}
      {/* Feedback Edit Dialog */}
      <Dialog open={feedbackDialog.open} onClose={closeFeedbackDialog} fullWidth maxWidth="sm">
        <DialogTitle>Edit Feedback</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={4}
            value={feedbackDialog.value}
            onChange={(e) => setFeedbackDialog((prev) => ({ ...prev, value: e.target.value }))}
            placeholder="Enter feedback..."
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={closeFeedbackDialog}>Cancel</Button>
          <Button variant="contained" onClick={saveFeedback}>Save</Button>
        </DialogActions>
      </Dialog>
      </Box>
    </Paper>
  );
};

export default GradebookGrid;
