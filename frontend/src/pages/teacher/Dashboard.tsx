import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  Button,
  AppBar,
  Toolbar,
  IconButton,
  Menu,
  MenuItem,
  Card,
  CardContent,
  Tabs,
  Tab,
  TextField,
  Drawer,
  List as MUIList,
  ListItemButton,
  ListItemIcon,
  ListItemText as MUIListItemText,
  Divider,
  Badge,
  Avatar,
} from '@mui/material';
import { Add as AddIcon, Menu as MenuIcon, AccountCircle, Home, CalendarToday, Archive, Settings, Delete, Assessment, Notifications as NotificationsIcon, Close as CloseIcon, Person as PersonIcon, ExitToApp as LogoutIcon } from '@mui/icons-material';
import { toast } from 'react-toastify';
import CreateClass from './CreateClass';

interface Class {
  id: number;
  className: string;
  classCode: string;
  description: string;
  createdAt: string;
  schedule?: string;
  section?: string;
}

const drawerWidth = 220;

const TeacherDashboard = () => {
  const API = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8000';
  const normalizeUrl = (u?: string | null) => {
    if (!u) return u || '';
    return u.startsWith('http://localhost:8000') ? (API.replace(/\/$/, '') + u.replace('http://localhost:8000', '')) : u;
  };
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [classes, setClasses] = useState<Class[]>([]);
  const [tabValue, setTabValue] = useState(0);
  const [search, setSearch] = useState('');
  const [createClassOpen, setCreateClassOpen] = useState(false);
  const [notifAnchorEl, setNotifAnchorEl] = useState<null | HTMLElement>(null);
  const [expandedNotifId, setExpandedNotifId] = useState<string | null>(null);
  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem('teacher_notifs_read');
      const arr = raw ? JSON.parse(raw) : [];
      return new Set<string>(Array.isArray(arr) ? arr : []);
    } catch { return new Set<string>(); }
  });
  const [submissionNotifs, setSubmissionNotifs] = useState<Array<{ id: string; subject: string; studentName: string; assignmentTitle: string; when: string; studentId?: number; classId?: number }>>([]);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() => {
    // Load notification preference from localStorage, default to true
    const saved = localStorage.getItem('notifications_enabled');
    return saved === null ? true : saved === 'true';
  });

  // Build notifications from teacher assignments API (student submissions)
  const fetchSubmissionNotifications = async () => {
    // Only teachers/admins should run this
    const u = JSON.parse(localStorage.getItem('user') || '{}');
    const role = (u.role || u.user_role || '').toString().toLowerCase();
    const isTeacherOrAdmin = role === 'teacher' || role === 'admin' || u.is_admin === true;
    if (!isTeacherOrAdmin) return;
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API}/api/assignments/teacher.php`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const raw = await res.text();
      let data: any = {}; try { data = raw ? JSON.parse(raw) : {}; } catch { data = {}; }
      const assignments: any[] = Array.isArray(data.assignments)
        ? data.assignments
        : (Array.isArray(data.data?.assignments) ? data.data.assignments : (Array.isArray(data.data) ? data.data : []));
      const notifs: Array<{ id: string; subject: string; studentName: string; assignmentTitle: string; when: string; studentId?: number; classId?: number }>= [];
      const classIds = new Set<number>();
      let loggedSample = false;
      for (const a of assignments) {
        let subject = a.class_name || a.className || a.subject || a.course || a.class?.name || a.class?.className || '';
        let titleBase = a.title || a.assignment_title || a.name || a.assignmentName || 'Assignment';
        const subs: any[] = Array.isArray(a.submissions) ? a.submissions : [];
        for (const s of subs) {
          const when = s.submitted_at || s.submittedAt || s.created_at || s.createdAt;
          const studentObj = s.student || s.user || s.owner || s.account || null;
          const nameFromObj = studentObj ? (
            studentObj.name || studentObj.full_name || `${studentObj.firstName || studentObj.first_name || ''} ${studentObj.lastName || studentObj.last_name || ''}`.trim()
          ) : '';
          const nameFromParts = [s.first_name || s.firstName || '', s.last_name || s.lastName || ''].join(' ').trim();
          const studentId = Number(s.student_id ?? s.studentId ?? s.user_id ?? s.userId ?? studentObj?.id);
          const classId = Number(a.class_id ?? a.classId ?? a.id);
          if (!Number.isNaN(classId)) classIds.add(classId);
          const student = (
            s.name || s.full_name || s.fullName || s.student_name || s.studentName || nameFromObj || nameFromParts || s.email || s.student_email
          ) || (studentId ? `Student #${studentId}` : 'Student');
          if (!when) continue;
          notifs.push({
            id: `sub-${a.id}-${studentId || (s.id ?? when)}`,
            subject,
            studentName: student,
            assignmentTitle: titleBase,
            when,
            studentId: !Number.isNaN(studentId) ? studentId : undefined,
            classId: !Number.isNaN(classId) ? classId : undefined,
          });
          if (!loggedSample) { try { console.log('Submission sample', { a, s, studentComputed: student }); } catch {} loggedSample = true; }
        }
      }
      notifs.sort((x, y) => new Date(y.when).getTime() - new Date(x.when).getTime());
      const recent = notifs.slice(0, 15);
      // Fill missing subjects from classes in state if available
      const classNameMap = new Map<number, string>(classes.map(c => [c.id, c.className] as [number, string]));
      const filled = recent.map(n => ({
        ...n,
        subject: n.subject || (n.classId && classNameMap.get(n.classId)) || ''
      }));
      setSubmissionNotifs(filled);

      // Resolve actual student names per class via roster endpoints
      const uniqueClassIds = Array.from(new Set(recent.map(n => n.classId).filter(Boolean))) as number[];
      // Only fetch rosters for classes this teacher actually owns (present in classes state)
      const ownedIds = uniqueClassIds.filter(cid => classes.some(cls => cls.id === cid));
      if (ownedIds.length) {
        const token2 = localStorage.getItem('token');
        const fetches = ownedIds.map(cid => fetch(`${API}/api/students/class_students.php?classId=${cid}`, { headers: { Authorization: `Bearer ${token2}` } })
          .then(async r => {
            if (!r.ok) { return {}; }
            const t = await r.text();
            try { return t ? JSON.parse(t) : {}; } catch { return {}; }
          })
          .then(json => ({ cid, json }))
          .catch(() => ({ cid, json: {} }))
        );
        const results = await Promise.all(fetches);
        const nameMap = new Map<number, string>();
        for (const { cid, json } of results) {
          const dataBlock = json.data || {};
          const teacher = dataBlock.teacher;
          const studs = Array.isArray(dataBlock.students) ? dataBlock.students : [];
          for (const st of studs) {
            const sid = Number(st.id || st.student_id || st.user_id);
            if (Number.isNaN(sid)) continue;
            const nm = st.name || st.full_name || `${st.firstName || st.first_name || ''} ${st.lastName || st.last_name || ''}`.trim();
            if (nm) nameMap.set(sid, nm);
          }
        }
        if (nameMap.size) {
          setSubmissionNotifs(prev => prev.map(n => {
            if (n.studentId && nameMap.has(n.studentId)) {
              return { ...n, studentName: nameMap.get(n.studentId)! };
            }
            return n;
          }));
        }
      }
    } catch {
      setSubmissionNotifs([]);
    }
  };

  // Calculate unread count, respecting notification preferences
  const unreadCount = notificationsEnabled 
    ? submissionNotifs.filter(n => !readNotifIds.has(n.id)).length 
    : 0;

  const markAsRead = (id: string) => {
    setReadNotifIds(prev => {
      const next = new Set(prev);
      next.add(id);
      try { localStorage.setItem('teacher_notifs_read', JSON.stringify(Array.from(next))); } catch {}
      return next;
    });
  };

  useEffect(() => {
    fetchClasses();
    // Only run teacher notifications for teacher/admin
    const u = JSON.parse(localStorage.getItem('user') || '{}');
    const role = (u.role || u.user_role || '').toString().toLowerCase();
    const isTeacherOrAdmin = role === 'teacher' || role === 'admin' || u.is_admin === true;
    if (isTeacherOrAdmin) {
      fetchSubmissionNotifications();
    }
    // Fetch avatar once on mount to ensure navbar shows it post-login
    (async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        const res = await fetch(`${API}/api/profile/me.php`, { headers: { Authorization: `Bearer ${token}` } });
        const text = await res.text();
        let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = {}; }
        if (res.ok && data.status === 'success' && data.data?.avatarUrl) {
          const norm = normalizeUrl(data.data.avatarUrl);
          setAvatarUrl(norm);
          try {
            const current = JSON.parse(localStorage.getItem('user') || '{}');
            localStorage.setItem('user', JSON.stringify({ ...current, avatarUrl: norm }));
          } catch {}
        }
      } catch {}
    })();
  }, []);

  const fetchClasses = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        // Retry shortly if navigation occurred before token was persisted
        setTimeout(fetchClasses, 300);
        return;
      }
      if (token.split('.').length !== 3) {
        toast.error('Invalid or missing authentication token. Please log in again.');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/');
        return;
      }
      const response = await fetch(`${API}/api/classes/teacher.php`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
      const data = await response.json();
      if (response.ok && data.status === 'success') {
        setClasses(data.data);
      } else {
        toast.error(data.message || 'Failed to fetch classes');
        if (data.error) {
          console.error('Server error:', data.error);
        }
      }
    } catch (error) {
      console.error('Error fetching classes:', error);
      toast.error('An error occurred while fetching classes');
    }
  };

  const handleMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/');
  };

  const handleDeleteClass = async (classId: number) => {
    if (!window.confirm('Are you sure you want to archive this class? You can restore it later from the Archived Classes page.')) return;
    try {
      let token = localStorage.getItem('token') || '';
      token = token.trim();
      const response = await fetch(`${API}/api/classes/manage.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          class_id: classId,
          action: 'archive'
        })
      });
      // Parse as text first to avoid JSON parse crash on HTML/PHP error output
      const raw = await response.text();
      let data: any = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch (e) {
        // Not JSON, keep raw text for error surface
        data = { status: 'error', message: raw };
      }

      if (response.ok && (data.success || data.status === 'success')) {
        setClasses(prev => prev.filter(cls => cls.id !== classId));
        toast.success('Class archived successfully');
      } else {
        const msg = (data && (data.message || data.error || data.details)) ? (data.message || data.error || data.details) : `Failed to archive class (${response.status})`;
        if (response.status === 401 || response.status === 403 || /unauthorized|token/i.test(String(msg))) {
          toast.error('Invalid or expired session. Please log in again to manage classes.');
          // Keep the user on the page; do not auto-logout
          return;
        }
        throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
      }
    } catch (error) {
      console.error('Error archiving class:', error);
      const msg = (error as any)?.message || 'An error occurred while archiving the class';
      toast.error(msg);
    }
  };

  const handleCreateClassOpen = () => {
    setCreateClassOpen(true);
  };

  const handleCreateClassClose = () => {
    setCreateClassOpen(false);
  };

  const handleClassCreated = () => {
    fetchClasses(); // Refresh the classes list
  };

  // Filter classes by search (subject, code, or section)
  const filteredClasses = classes.filter((c) => {
    const q = search.toLowerCase();
    return (
      c.className.toLowerCase().includes(q) ||
      c.classCode.toLowerCase().includes(q) ||
      (c.section ? c.section.toLowerCase().includes(q) : false)
    );
  });

  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const isAdmin = user?.role === 'admin' || user?.is_admin === true;
  const teacherName = user.firstName && user.lastName
    ? `${user.firstName} ${user.lastName}`
    : user.name || 'Teacher\'s Name';

  return (
    <Box sx={{ display: 'flex', width: '100%', height: '100vh', bgcolor: '#f7f7fa', overflowX: 'hidden' }}>
      {/* Sidebar */}
      <Drawer
        variant="permanent"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          [`& .MuiDrawer-paper`]: {
            width: drawerWidth,
            boxSizing: 'border-box',
            bgcolor: '#232b3e',
            color: '#fff',
          },
        }}
      >
        <Toolbar sx={{ minHeight: 64 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: 1 }}>
            Kodi Code.
          </Typography>
        </Toolbar>
        <MUIList>
          <ListItemButton onClick={() => navigate('/teacher/dashboard')}>
            <ListItemIcon sx={{ color: '#fff' }}><Home /></ListItemIcon>
            <MUIListItemText primary="Home" />
          </ListItemButton>
          <ListItemButton onClick={() => navigate('/teacher/calendar')}>
            <ListItemIcon sx={{ color: '#fff' }}><CalendarToday /></ListItemIcon>
            <MUIListItemText primary="Calendar" />
          </ListItemButton>
          <ListItemButton onClick={() => navigate('/teacher/gradebook')}>
            <ListItemIcon sx={{ color: '#fff' }}><Assessment /></ListItemIcon>
            <MUIListItemText primary="Gradebook" />
          </ListItemButton>
          <ListItemButton onClick={() => navigate('/teacher/archive')}>
            <ListItemIcon sx={{ color: '#fff' }}><Archive /></ListItemIcon>
            <MUIListItemText primary="Archived Classes" />
          </ListItemButton>
          {isAdmin && (
            <ListItemButton onClick={() => navigate('/admin/dashboard')}>
              <ListItemIcon sx={{ color: '#fff' }}><Assessment /></ListItemIcon>
              <MUIListItemText primary="Admin" />
            </ListItemButton>
          )}
          <ListItemButton onClick={() => navigate('/teacher/settings')}>
            <ListItemIcon sx={{ color: '#fff' }}><Settings /></ListItemIcon>
            <MUIListItemText primary="Settings" />
          </ListItemButton>
        </MUIList>
      </Drawer>
      {/* Main Content */}
      <Box sx={{ flexGrow: 1, width: '100%', minHeight: '100vh', bgcolor: '#f7f7fa' }}>
        {/* Top Bar */}
        <AppBar position="static" color="transparent" elevation={0} sx={{ borderBottom: '1px solid #e0e0e0' }}>
          <Toolbar sx={{ minHeight: 64 }}>
            <Typography variant="h5" sx={{ flexGrow: 1, color: '#232b3e', fontWeight: 600 }}>
              Teacher DashBoard
            </Typography>
            <Button
              variant="contained"
              color="primary"
              size="small"
              startIcon={<AddIcon fontSize="small" />}
              onClick={handleCreateClassOpen}
              sx={{ px: 1.5, py: 0.5, minHeight: 32, fontSize: '0.8rem' }}
            >
              Create Class
            </Button>
            <IconButton 
              color="inherit" 
              onClick={(e) => {
                if (notificationsEnabled) {
                  setNotifAnchorEl(e.currentTarget);
                } else {
                  toast.info('Notifications are currently disabled. Enable them in Settings.');
                }
              }}
              sx={{ 
                position: 'relative',
                '&:after': !notificationsEnabled ? {
                  content: '""',
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  width: '60%',
                  height: '60%',
                  transform: 'translate(-50%, -50%)',
                  borderRadius: '50%',
                  backgroundColor: 'rgba(0, 0, 0, 0.1)'
                } : {}
              }}
            >
              <Badge 
                color="error" 
                badgeContent={notificationsEnabled ? unreadCount : 0} 
                max={9}
                invisible={!notificationsEnabled}
              >
                <NotificationsIcon 
                  sx={{ 
                    color: notificationsEnabled ? '#232b3e' : '#a0aec0',
                    opacity: notificationsEnabled ? 1 : 0.6
                  }} 
                />
              </Badge>
            </IconButton>
            <IconButton color="inherit" onClick={handleMenu}>
              {(() => {
                const u = JSON.parse(localStorage.getItem('user') || '{}');
                const url = normalizeUrl((avatarUrl || u.avatarUrl) as string | undefined);
                const initials = `${(u.firstName || '').toString().charAt(0)}${(u.lastName || '').toString().charAt(0)}` || 'U';
                return (
                  <Avatar src={url || ''} sx={{ width: 32, height: 32, bgcolor: '#232b3e' }}>
                    {!url && initials}
                  </Avatar>
                );
              })()}
            </IconButton>
            <Menu
              id="menu-appbar"
              anchorEl={anchorEl}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              keepMounted
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              open={Boolean(anchorEl)}
              onClose={handleClose}
              PaperProps={{
                sx: {
                  mt: 1,
                  minWidth: 200,
                  borderRadius: 2,
                  boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
                  border: '1px solid rgba(0,0,0,0.08)',
                }
              }}
            >
              {/* User Info Header */}
              <Box sx={{ px: 3, py: 2, borderBottom: '1px solid #e0e0e0' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  {(() => {
                    const u = JSON.parse(localStorage.getItem('user') || '{}');
                    const url = normalizeUrl((avatarUrl || u.avatarUrl) as string | undefined);
                    const initials = `${(user.firstName || '').toString().charAt(0)}${(user.lastName || '').toString().charAt(0)}` || 'U';
                    return (
                      <Avatar src={url || ''} sx={{ width: 40, height: 40, bgcolor: '#232b3e' }}>
                        {!url && initials}
                      </Avatar>
                    );
                  })()}
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontFamily: 'monospace', fontWeight: 600, color: '#232b3e' }}>
                      {teacherName}
                    </Typography>
                    <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                      {user.email || 'teacher@example.com'}
                    </Typography>
                  </Box>
                </Box>
              </Box>
              
              {/* Menu Items */}
              <MenuItem 
                onClick={() => { handleClose(); navigate('/teacher/profile'); }}
                sx={{ 
                  py: 1.5, 
                  px: 3,
                  '&:hover': { bgcolor: '#f5f7fa' }
                }}
              >
                <PersonIcon sx={{ mr: 2, color: '#232b3e', fontSize: 20 }} />
                <Typography sx={{ fontFamily: 'monospace', fontWeight: 500 }}>Profile</Typography>
              </MenuItem>
              
              <Divider sx={{ mx: 1 }} />
              
              <MenuItem 
                onClick={handleLogout}
                sx={{ 
                  py: 1.5, 
                  px: 3,
                  color: '#d32f2f',
                  '&:hover': { bgcolor: '#ffebee' }
                }}
              >
                <LogoutIcon sx={{ mr: 2, fontSize: 20 }} />
                <Typography sx={{ fontFamily: 'monospace', fontWeight: 500 }}>Logout</Typography>
              </MenuItem>
            </Menu>

            {/* Notifications Menu */}
            <Menu
              id="menu-teacher-notifications"
              anchorEl={notifAnchorEl}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              open={Boolean(notifAnchorEl)}
              onClose={() => setNotifAnchorEl(null)}
              PaperProps={{ sx: { width: 380, maxWidth: '90vw' } }}
            >
              <Box sx={{ px: 2, py: 1 }}>
                <Typography variant="subtitle2" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>Student Submissions</Typography>
              </Box>
              <Divider />
              {submissionNotifs.length === 0 ? (
                <Box sx={{ px: 2, py: 2 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>No recent submissions</Typography>
                </Box>
              ) : (
                submissionNotifs.map((n) => {
                  const isExpanded = expandedNotifId === n.id;
                  const isRead = readNotifIds.has(n.id);
                  return (
                    <MenuItem
                      key={n.id}
                      onClick={(e) => { e.stopPropagation(); setExpandedNotifId(isExpanded ? null : n.id); }}
                      sx={{ alignItems: 'start', whiteSpace: 'normal', opacity: isRead ? 0.6 : 1 }}
                    >
                      <Box sx={{ mr: 1 }}>📨</Box>
                      <Box sx={{ flexGrow: 1 }}>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                          [{n.subject}] {n.studentName} submitted: {n.assignmentTitle}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>{new Date(n.when).toLocaleString()}</Typography>
                        {isExpanded && (
                          <Box sx={{ mt: 1 }}>
                            <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                              Click X to mark as read.
                            </Typography>
                          </Box>
                        )}
                      </Box>
                      <IconButton size="small" onClick={(e) => { e.stopPropagation(); markAsRead(n.id); }}>
                        <CloseIcon fontSize="small" />
                      </IconButton>
                    </MenuItem>
                  );
                })
              )}
            </Menu>
          </Toolbar>
        </AppBar>
        {/* Search and Tabs */}
        <Box sx={{ width: '100%' }}>
          <Box sx={{ mb: 2, display: 'flex', alignItems: 'center', px: 4, pt: 2 }}>
            <TextField
              placeholder="Search Class"
              size="small"
              value={search}
              onChange={e => setSearch(e.target.value)}
              sx={{ bgcolor: '#fff', borderRadius: 1, width: 300, mr: 2 }}
              inputProps={{ style: { fontFamily: 'monospace' } }}
            />
          </Box>
          {/* Class Cards */}
          <Box sx={{ width: '100%', px: 4 }}>
          {filteredClasses.length === 0 ? (
            <Typography variant="body1" color="textSecondary">
              You have not created any classes yet.
            </Typography>
          ) : (
            <Box
              sx={{
                width: '100%',
                maxWidth: 1200,
                display: 'grid',
                gap: 2,
                gridTemplateColumns: {
                  xs: 'repeat(1, minmax(260px, 1fr))',
                  sm: 'repeat(2, minmax(260px, 1fr))',
                  lg: 'repeat(3, minmax(260px, 1fr))',
                },
              }}
            >
              {filteredClasses.map((classItem, idx) => (
                <Box
                  key={classItem.id}
                  sx={{
                    bgcolor: idx % 2 === 0 ? '#f8bcbc' : '#bcbcf8',
                    borderRadius: 2,
                    p: 2,
                    minWidth: 0,
                    boxShadow: 2,
                    cursor: 'pointer',
                    mb: 2,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    position: 'relative',
                  }}
                  onClick={() => navigate(`/teacher/classroom/${classItem.id}`)}
                >
                  <Typography variant="h6" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
                    {classItem.className}
                    {classItem.section ? ` - ${classItem.section}` : ''} - {classItem.classCode}
                  </Typography>
                  <Typography variant="body2" sx={{ fontFamily: 'monospace', color: '#232b3e', mb: 1 }}>
                    {classItem.schedule || 'No schedule set'}
                  </Typography>
                  {/* Teacher Info */}
                  {/* Teacher Info */}
                  <Box
                    sx={{
                      bgcolor: '#e0e0e0',
                      color: '#232b3e',
                      p: 1,
                      mt: 2,
                      borderRadius: 1,
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Box
                      sx={{
                        width: 32,
                        height: 32,
                        borderRadius: '50%',
                        bgcolor: '#232b3e',
                        color: '#fff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        mr: 1,
                        fontSize: 20,
                      }}
                    >
                      <span role="img" aria-label="teacher">👤</span>
                    </Box>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                      {teacherName}
                    </Typography>
                  </Box>
                  <IconButton
                    size="small"
                    sx={{
                      position: 'absolute',
                      top: 8,
                      right: 8,
                      color: '#232b3e',
                      bgcolor: '#fff',
                      zIndex: 2,
                      '&:hover': { bgcolor: '#f8bcbc', color: '#b71c1c' },
                    }}
                    onClick={e => {
                      e.stopPropagation();
                      handleDeleteClass(classItem.id);
                    }}
                  >
                    <Delete />
                  </IconButton>
                </Box>
              ))}
            </Box>
            )}
          </Box>
        </Box>
      </Box>
      
      {/* Create Class Modal */}
      <CreateClass 
        open={createClassOpen}
        onClose={handleCreateClassClose}
        onClassCreated={handleClassCreated}
      />
    </Box>
  );
};

export default TeacherDashboard;