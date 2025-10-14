import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Paper,
  List,
  ListItem,
  ListItemText,
  CircularProgress,
  Tabs,
  Tab,
  Button,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Snackbar,
  Alert,
  IconButton,
  InputBase,
  Divider,
  Chip,
} from '@mui/material';
import ArrowBackIosNewIcon from '@mui/icons-material/ArrowBackIosNew';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import CloseIcon from '@mui/icons-material/Close';
import CheckIcon from '@mui/icons-material/Check';

type Feedback = {
  message: string;
  user: string;
  date: string;
};

type User = {
  id: number;
  name: string;
  email: string;
  role: string;
};

type Application = {
  id: number;
  name: string;
  email: string;
  role: string;
  request_type?: 'registration' | 'admin';
};

const AdminDashboard = () => {
  const [tab, setTab] = useState(0);
  const navigate = useNavigate();

  // Feedback state
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [loadingFeedback, setLoadingFeedback] = useState(true);

  // Users state (active and archived)
  const [usersActive, setUsersActive] = useState<User[]>([]);
  const [usersArchived, setUsersArchived] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [studentQuery, setStudentQuery] = useState('');
  const [teacherQuery, setTeacherQuery] = useState('');
  const [editUser, setEditUser] = useState<User | null>(null);
  const [editForm, setEditForm] = useState({ name: '', email: '', role: '' });
  const [saving, setSaving] = useState(false);
  const [innerTab, setInnerTab] = useState<0 | 1>(0); // 0=Active, 1=Archived

  // Snackbar state
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  // Pending admin applications (Validate User tab)
  const [apps, setApps] = useState<Application[]>([]);
  const [appsQuery, setAppsQuery] = useState('');
  const [loadingApps, setLoadingApps] = useState(true);

  // Validate Users per-section queries
  const [valStudentQuery, setValStudentQuery] = useState('');
  const [valTeacherQuery, setValTeacherQuery] = useState('');
  const [valAdminQuery, setValAdminQuery] = useState('');

  // (Removed unauthenticated feedback fetch that caused 401)

  // Fetch feedbacks (authorized)
  useEffect(() => {
    const token = localStorage.getItem('token');
    fetch('http://localhost:8000/api/feedback/getAll.php', {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    })
      .then(async res => {
        const text = await res.text();
        let data: any = {};
        try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
        if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to load feedback');
        setFeedbacks(data.feedbacks || []);
      })
      .catch(() => setFeedbacks([]))
      .finally(() => setLoadingFeedback(false));
  }, []);

  // Fetch users (active and archived)
  const loadUsers = () => {
    setLoadingUsers(true);
    const token = localStorage.getItem('token');
    const fetchList = (status: 'active' | 'deleted') =>
      fetch(`http://localhost:8000/api/users/getAll.php?status=${status}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      }).then(async res => {
        const text = await res.text();
        let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
        if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to load users');
        return Array.isArray(data.users) ? data.users : [];
      });

    Promise.all([fetchList('active'), fetchList('deleted')])
      .then(([active, archived]) => {
        setUsersActive(active);
        setUsersArchived(archived);
      })
      .catch(err => {
        setUsersActive([]);
        setUsersArchived([]);
        setSnackbar({ open: true, message: err.message || 'Failed to load users', severity: 'error' });
      })
      .finally(() => setLoadingUsers(false));
  };

  useEffect(() => { loadUsers(); }, []);

  // Load pending admin applications
  const loadApplications = () => {
    setLoadingApps(true);
    const token = localStorage.getItem('token');
    fetch('http://localhost:8000/api/admin/applications/list.php', {
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(async res => {
        const text = await res.text();
        let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
        if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to load applications');
        const items = (Array.isArray(data.applications) ? data.applications : []).map((a: any) => ({
          id: a.id,
          name: a.name ?? '',
          email: a.email ?? '',
          role: a.role ?? '',
          request_type: a.request_type as 'registration' | 'admin' | undefined,
        }));
        setApps(items);
      })
      .catch(err => {
        setApps([]);
        setSnackbar({ open: true, message: err.message || 'Failed to load applications', severity: 'error' });
      })
      .finally(() => setLoadingApps(false));
  };

  useEffect(() => { loadApplications(); }, []);

  // When applications load, switch to Validate tab if there are any; otherwise show Delete/Restore
  useEffect(() => {
    if (!loadingApps) {
      setTab(apps.length > 0 ? 0 : 1);
    }
  }, [loadingApps, apps.length]);

  const approveApplication = async (app: Application) => {
    try {
      const token = localStorage.getItem('token');
      const url = app.request_type === 'admin'
        ? 'http://localhost:8000/api/admin/applications/approve_admin.php'
        : 'http://localhost:8000/api/admin/applications/approve.php';
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ user_id: app.id })
      });
      const text = await res.text();
      let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Approve failed');
      setSnackbar({ open: true, message: data.message || 'Approved', severity: 'success' });
      setApps(prev => prev.filter(a => a.id !== app.id));
      // Refresh users because approvals may move users to Active or change role to admin
      loadUsers();
    } catch (e: any) {
      setSnackbar({ open: true, message: e.message || 'Approve failed', severity: 'error' });
    }
  };

  const rejectApplication = async (app: Application) => {
    try {
      const token = localStorage.getItem('token');
      const url = app.request_type === 'admin'
        ? 'http://localhost:8000/api/admin/applications/reject_admin.php'
        : 'http://localhost:8000/api/admin/applications/reject.php';
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ user_id: app.id })
      });
      const text = await res.text();
      let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Reject failed');
      setSnackbar({ open: true, message: data.message || 'Rejected', severity: 'success' });
      setApps(prev => prev.filter(a => a.id !== app.id));
    } catch (e: any) {
      setSnackbar({ open: true, message: e.message || 'Reject failed', severity: 'error' });
    }
  };

  const updateUserRole = async (id: number, role: string) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/users/update.php?id=${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ role })
      });
      const text = await res.text();
      let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to update role');
      setUsersActive(prev => prev.map(u => (u.id === id ? { ...u, role } : u)));
      setSnackbar({ open: true, message: data.message || 'Role updated', severity: 'success' });
    } catch (e: any) {
      setSnackbar({ open: true, message: e.message || 'Failed to update role', severity: 'error' });
    }
  };

  // Archive (soft delete) user -> moves from active to archived
  const deleteUser = async (id: number) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/users/delete.php?id=${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const text = await res.text();
      let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to delete user');
      setUsersActive(prev => prev.filter(u => u.id !== id));
      // push into archived list (optional refetch for accuracy)
      loadUsers();
      setSnackbar({ open: true, message: data.message || 'User deleted', severity: 'success' });
    } catch (e: any) {
      setSnackbar({ open: true, message: e.message || 'Failed to delete user', severity: 'error' });
    }
  };

  // Restore user -> move from archived to active
  const restoreUser = async (id: number) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`http://localhost:8000/api/users/restore.php?id=${id}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      const text = await res.text();
      let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to restore user');
      setUsersArchived(prev => prev.filter(u => u.id !== id));
      loadUsers();
      setSnackbar({ open: true, message: data.message || 'User restored', severity: 'success' });
    } catch (e: any) {
      setSnackbar({ open: true, message: e.message || 'Failed to restore user', severity: 'error' });
    }
  };

  // Handle edit user
  const handleEditClick = (user: User) => {
    setEditUser(user);
    setEditForm({ name: user.name, email: user.email, role: user.role });
  };

  const handleEditChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEditForm({ ...editForm, [e.target.name]: e.target.value });
  };

  const handleEditSave = () => {
    if (!editForm.name || !editForm.email || !editForm.role) {
      setSnackbar({ open: true, message: 'All fields are required.', severity: 'error' });
      return;
    }
    setSaving(true);
    const token = localStorage.getItem('token');
    fetch(`http://localhost:8000/api/users/update.php?id=${editUser?.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(editForm),
    })
      .then(async res => {
        const text = await res.text();
        let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
        if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to update user');
        setUsersActive(prev => prev.map(u => (u.id === editUser?.id ? { ...u, ...editForm } : u)));
        setEditUser(null);
        setSnackbar({ open: true, message: data.message || 'User updated.', severity: 'success' });
      })
      .catch(err => setSnackbar({ open: true, message: err.message || 'Failed to update user.', severity: 'error' }))
      .finally(() => setSaving(false));
  };

  const handleDelete = (id: number) => {
    if (!window.confirm('Are you sure you want to delete this user?')) return;
    const token = localStorage.getItem('token');
    fetch(`http://localhost:8000/api/users/delete.php?id=${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    })
      .then(async res => {
        const text = await res.text();
        let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = { status: 'error', message: text }; }
        if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to delete user');
        setUsersActive(prev => prev.filter(u => u.id !== id));
        setSnackbar({ open: true, message: data.message || 'User deleted.', severity: 'success' });
      })
      .catch(err => setSnackbar({ open: true, message: err.message || 'Failed to delete user.', severity: 'error' }));
  };

  return (
    <Box
      sx={{
        position: 'fixed',   // occupy viewport
        inset: 0,            // top:0, right:0, bottom:0, left:0
        width: '100vw',
        height: '100vh',
        bgcolor: '#f7f7fa',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: "'Roboto Mono', monospace",
        overflow: 'hidden',
      }}
    >
      <Paper
        sx={{
          p: 3,
          m: 0,
          borderRadius: 0,
          width: '100%',
          height: '100%',
          boxSizing: 'border-box',
          overflow: 'auto',  // scroll content inside if needed
        }}
        square
        elevation={0}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Button
              variant="text"
              startIcon={<ArrowBackIosNewIcon />}
              onClick={() => navigate('/teacher/dashboard')}
              sx={{ textTransform: 'none' }}
            >
              Back
            </Button>
            <Typography variant="h4" sx={{ fontFamily: "'Roboto Mono', monospace" }}>
              Admin Dashboard
            </Typography>
          </Box>
          <Button
            variant="outlined"
            onClick={() => {
              localStorage.removeItem('token');
              localStorage.removeItem('user');
              navigate('/');
            }}
          >
            Logout
          </Button>
        </Box>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
          <Tab label="Validate Users" />
          <Tab label="Delete/Restore Users" />
        </Tabs>
        {tab === 0 && (
          <>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Validate User
            </Typography>
            {loadingApps ? (
              <CircularProgress />
            ) : apps.length === 0 ? (
              <Typography color="text.secondary">No pending applications.</Typography>
            ) : (
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, gap: 3 }}>
                {/* Student Column - Pending Applications */}
                <Paper sx={{ p: 2, borderRadius: 2 }}>
                  <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2, bgcolor: '#fff', borderRadius: 2, px: 1, border: '1px solid #e0e0e0' }}>
                    <InputBase placeholder="Search" fullWidth value={valStudentQuery} onChange={e => setValStudentQuery(e.target.value)} />
                    {valStudentQuery && <Chip label="x" onClick={() => setValStudentQuery('')} size="small" />}
                  </Stack>
                  <Typography variant="subtitle1" sx={{ mb: 1 }}>Student</Typography>
                  <Stack spacing={1}>
                    {apps
                      .filter(a => (a.role?.toLowerCase?.() || '') === 'student' && a.request_type === 'registration')
                      .filter(a => (a.name || a.email || '').toLowerCase().includes(valStudentQuery.toLowerCase()))
                      .map(a => (
                        <Box key={a.id} sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: 1, p: 1, borderRadius: 1, bgcolor: '#f9f9fb', border: '1px solid #e0e0e0' }}>
                          <PersonOutlineIcon fontSize="small" />
                          <Typography variant="body2">{a.name || a.email}</Typography>
                          <Stack direction="row" spacing={0.5}>
                            <IconButton size="small" color="error" onClick={() => { rejectApplication(a); loadApplications(); }}><CloseIcon fontSize="inherit" /></IconButton>
                            <IconButton size="small" color="success" onClick={() => { approveApplication(a); loadApplications(); }}><CheckIcon fontSize="inherit" /></IconButton>
                          </Stack>
                        </Box>
                      ))}
                  </Stack>
                </Paper>

                {/* Teacher Column - Pending Applications */}
                <Paper sx={{ p: 2, borderRadius: 2 }}>
                  <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2, bgcolor: '#fff', borderRadius: 2, px: 1, border: '1px solid #e0e0e0' }}>
                    <InputBase placeholder="Search" fullWidth value={valTeacherQuery} onChange={e => setValTeacherQuery(e.target.value)} />
                    {valTeacherQuery && <Chip label="x" onClick={() => setValTeacherQuery('')} size="small" />}
                  </Stack>
                  <Typography variant="subtitle1" sx={{ mb: 1 }}>Teacher</Typography>
                  <Stack spacing={1}>
                    {apps
                      .filter(a => (a.role?.toLowerCase?.() || '') === 'teacher' && a.request_type === 'registration')
                      .filter(a => (a.name || a.email || '').toLowerCase().includes(valTeacherQuery.toLowerCase()))
                      .map(a => (
                        <Box key={a.id} sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: 1, p: 1, borderRadius: 1, bgcolor: '#f9f9fb', border: '1px solid #e0e0e0' }}>
                          <PersonOutlineIcon fontSize="small" />
                          <Typography variant="body2">{a.name || a.email}</Typography>
                          <Stack direction="row" spacing={0.5}>
                            <IconButton size="small" color="error" onClick={() => { rejectApplication(a); loadApplications(); }}><CloseIcon fontSize="inherit" /></IconButton>
                            <IconButton size="small" color="success" onClick={() => { approveApplication(a); loadApplications(); }}><CheckIcon fontSize="inherit" /></IconButton>
                          </Stack>
                        </Box>
                      ))}
                  </Stack>
                </Paper>

                {/* Admin Column - Pending Applications */}
                <Paper sx={{ p: 2, borderRadius: 2 }}>
                  <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2, bgcolor: '#fff', borderRadius: 2, px: 1, border: '1px solid #e0e0e0' }}>
                    <InputBase placeholder="Search" fullWidth value={valAdminQuery} onChange={e => setValAdminQuery(e.target.value)} />
                    {valAdminQuery && <Chip label="x" onClick={() => setValAdminQuery('')} size="small" />}
                  </Stack>
                  <Typography variant="subtitle1" sx={{ mb: 1 }}>Admin</Typography>
                  <Stack spacing={1}>
                    {apps
                      .filter(a => a.request_type === 'admin')
                      .filter(a => (a.name || a.email || '').toLowerCase().includes(valAdminQuery.toLowerCase()))
                      .map(a => (
                        <Box key={a.id} sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: 1, p: 1, borderRadius: 1, bgcolor: '#f9f9fb', border: '1px solid #e0e0e0' }}>
                          <PersonOutlineIcon fontSize="small" />
                          <Typography variant="body2">
                            {a.name || a.email}
                            {a.request_type === 'admin' && (
                              <>
                                {' '}<Chip size="small" label="Admin request" color="warning" sx={{ ml: 1 }} />
                              </>
                            )}
                          </Typography>
                          <Stack direction="row" spacing={0.5}>
                            <IconButton size="small" color="error" onClick={() => { rejectApplication(a); loadApplications(); }}><CloseIcon fontSize="inherit" /></IconButton>
                            <IconButton size="small" color="success" onClick={() => { approveApplication(a); loadApplications(); }}><CheckIcon fontSize="inherit" /></IconButton>
                          </Stack>
                        </Box>
                      ))}
                  </Stack>
                </Paper>
              </Box>
            )}
          </>
        )}
        {tab === 1 && (
          <>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Delete/Restore Users
            </Typography>
            <Tabs value={innerTab} onChange={(_, v) => setInnerTab(v)} sx={{ mb: 2 }}>
              <Tab label="Active Users" />
              <Tab label="Archived Users" />
            </Tabs>
            {loadingUsers ? (
              <CircularProgress />
            ) : innerTab === 0 ? (
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3 }}>
                {/* Student Column - Active */}
                <Paper sx={{ p: 2, borderRadius: 2 }}>
                  <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2, bgcolor: '#fff', borderRadius: 2, px: 1, border: '1px solid #e0e0e0' }}>
                    <InputBase placeholder="Search" fullWidth value={studentQuery} onChange={e => setStudentQuery(e.target.value)} />
                    {studentQuery && <Chip label="x" onClick={() => setStudentQuery('')} size="small" />}
                  </Stack>
                  <Typography variant="subtitle1" sx={{ mb: 1 }}>Student</Typography>
                  <Stack spacing={1}>
                    {usersActive.filter(u => (u.role?.toLowerCase?.() || '') === 'student')
                      .filter(u => (u.name || '').toLowerCase().includes(studentQuery.toLowerCase()))
                      .map(u => (
                        <Box key={u.id} sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: 1, p: 1, borderRadius: 1, bgcolor: '#f9f9fb', border: '1px solid #e0e0e0' }}>
                          <PersonOutlineIcon fontSize="small" />
                          <Typography variant="body2">{u.name || u.email}</Typography>
                          <Stack direction="row" spacing={0.5}>
                            <IconButton size="small" color="error" onClick={() => deleteUser(u.id)}><CloseIcon fontSize="inherit" /></IconButton>
                          </Stack>
                        </Box>
                      ))}
                  </Stack>
                </Paper>
                {/* Teacher Column - Active */}
                <Paper sx={{ p: 2, borderRadius: 2 }}>
                  <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2, bgcolor: '#fff', borderRadius: 2, px: 1, border: '1px solid #e0e0e0' }}>
                    <InputBase placeholder="Search" fullWidth value={teacherQuery} onChange={e => setTeacherQuery(e.target.value)} />
                    {teacherQuery && <Chip label="x" onClick={() => setTeacherQuery('')} size="small" />}
                  </Stack>
                  <Typography variant="subtitle1" sx={{ mb: 1 }}>Teacher</Typography>
                  <Stack spacing={1}>
                    {usersActive.filter(u => (u.role?.toLowerCase?.() || '') === 'teacher')
                      .filter(u => (u.name || '').toLowerCase().includes(teacherQuery.toLowerCase()))
                      .map(u => (
                        <Box key={u.id} sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: 1, p: 1, borderRadius: 1, bgcolor: '#f9f9fb', border: '1px solid #e0e0e0' }}>
                          <PersonOutlineIcon fontSize="small" />
                          <Typography variant="body2">{u.name || u.email}</Typography>
                          <Stack direction="row" spacing={0.5}>
                            <IconButton size="small" color="error" onClick={() => deleteUser(u.id)}><CloseIcon fontSize="inherit" /></IconButton>
                          </Stack>
                        </Box>
                      ))}
                  </Stack>
                </Paper>
              </Box>
            ) : (
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 3 }}>
                {/* Student Column - Archived */}
                <Paper sx={{ p: 2, borderRadius: 2 }}>
                  <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2, bgcolor: '#fff', borderRadius: 2, px: 1, border: '1px solid #e0e0e0' }}>
                    <InputBase placeholder="Search" fullWidth value={studentQuery} onChange={e => setStudentQuery(e.target.value)} />
                    {studentQuery && <Chip label="x" onClick={() => setStudentQuery('')} size="small" />}
                  </Stack>
                  <Typography variant="subtitle1" sx={{ mb: 1 }}>Archived Students</Typography>
                  <Stack spacing={1}>
                    {usersArchived.filter(u => (u.role?.toLowerCase?.() || '') === 'student')
                      .filter(u => (u.name || '').toLowerCase().includes(studentQuery.toLowerCase()))
                      .map(u => (
                        <Box key={u.id} sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: 1, p: 1, borderRadius: 1, bgcolor: '#f9f9fb', border: '1px solid #e0e0e0' }}>
                          <PersonOutlineIcon fontSize="small" />
                          <Typography variant="body2">{u.name || u.email}</Typography>
                          <Stack direction="row" spacing={0.5}>
                            <IconButton size="small" color="success" onClick={() => restoreUser(u.id)}><CheckIcon fontSize="inherit" /></IconButton>
                          </Stack>
                        </Box>
                      ))}
                  </Stack>
                </Paper>
                {/* Teacher Column - Archived */}
                <Paper sx={{ p: 2, borderRadius: 2 }}>
                  <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2, bgcolor: '#fff', borderRadius: 2, px: 1, border: '1px solid #e0e0e0' }}>
                    <InputBase placeholder="Search" fullWidth value={teacherQuery} onChange={e => setTeacherQuery(e.target.value)} />
                    {teacherQuery && <Chip label="x" onClick={() => setTeacherQuery('')} size="small" />}
                  </Stack>
                  <Typography variant="subtitle1" sx={{ mb: 1 }}>Archived Teachers</Typography>
                  <Stack spacing={1}>
                    {usersArchived.filter(u => (u.role?.toLowerCase?.() || '') === 'teacher')
                      .filter(u => (u.name || '').toLowerCase().includes(teacherQuery.toLowerCase()))
                      .map(u => (
                        <Box key={u.id} sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: 1, p: 1, borderRadius: 1, bgcolor: '#f9f9fb', border: '1px solid #e0e0e0' }}>
                          <PersonOutlineIcon fontSize="small" />
                          <Typography variant="body2">{u.name || u.email}</Typography>
                          <Stack direction="row" spacing={0.5}>
                            <IconButton size="small" color="success" onClick={() => restoreUser(u.id)}><CheckIcon fontSize="inherit" /></IconButton>
                          </Stack>
                        </Box>
                      ))}
                  </Stack>
                </Paper>
              </Box>
            )}
          </>
        )}
      </Paper>
      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default AdminDashboard;