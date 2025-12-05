import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, Button, AppBar, Toolbar, IconButton, Menu, MenuItem,
  Tabs, Tab, TextField, Drawer, List as MUIList, ListItemIcon, ListItemText as MUIListItemText,
  Paper, Dialog, DialogTitle, DialogContent, DialogActions, Snackbar, Alert,
  ListItemButton, CircularProgress, Divider, InputAdornment, Badge, Avatar
} from '@mui/material';
import { Add as AddIcon, Menu as MenuIcon, AccountCircle, Home, CalendarToday, Archive, Refresh, Delete as DeleteIcon, VpnKey as KeyIcon, School as SchoolIcon, Close as CloseIcon, Search as SearchIcon, Notifications as NotificationsIcon, Person as PersonIcon, ExitToApp as LogoutIcon } from '@mui/icons-material';
import { toast } from 'react-toastify';

interface Class {
  id: number;
  className: string;
  classCode: string;
  description: string;
  teacherName: string;
  schedule?: string;
}

interface Announcement {
  id: number;
  class_id: number;
  title: string;
  content: string;
  created_at: string;
  className?: string;
  teacher_name?: string;
}

interface Assignment {
  id: number;
  class_id: number;
  class_name: string;
  title: string;
  description: string;
  due_date: string;
  status: "pending" | "submitted" | "graded";
  grade?: number;
  feedback?: string;
}

const drawerWidth = 220;

const StudentDashboard = () => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const studentName = user.firstName && user.lastName
    ? `${user.firstName} ${user.lastName}`
    : user.name || 'Student Name';
  const navigate = useNavigate();
  const [classes, setClasses] = useState<Class[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [tabValue, setTabValue] = useState(0);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [notifAnchorEl, setNotifAnchorEl] = useState<null | HTMLElement>(null);
  const [expandedNotifId, setExpandedNotifId] = useState<string | null>(null);
  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem('student_notifs_read');
      const arr = raw ? JSON.parse(raw) : [];
      return new Set<string>(Array.isArray(arr) ? arr : []);
    } catch { return new Set<string>(); }
  });
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinLoading, setJoinLoading] = useState(false);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });
  const [loadingAssignments, setLoadingAssignments] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [deletingClass, setDeletingClass] = useState<number | null>(null);
  const [classQuery, setClassQuery] = useState('');

  const API = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8000';
  const normalizeUrl = (u?: string | null) => {
    if (!u) return u || '';
    return u.startsWith('http://localhost:8000') ? (API.replace(/\/$/, '') + u.replace('http://localhost:8000', '')) : u;
  };

  useEffect(() => {
    fetchClasses();
    fetchAnnouncements();
    fetchAssignments();
    // Ensure navbar avatar available after fresh login
    (async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        const res = await fetch(`${API}/api/profile/me.php`, { headers: { Authorization: `Bearer ${token}` } });
        const text = await res.text();
        let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = {}; }
        if (res.ok && data.status === 'success' && data.data?.avatarUrl) {
          setAvatarUrl(normalizeUrl(data.data.avatarUrl));
          try {
            const current = JSON.parse(localStorage.getItem('user') || '{}');
            localStorage.setItem('user', JSON.stringify({ ...current, avatarUrl: normalizeUrl(data.data.avatarUrl) }));
          } catch {}
        }
      } catch {}
    })();
    
    // Set up periodic refresh for assignments every 30 seconds
    const interval = setInterval(() => {
      if (tabValue === 1) { // Only refresh if on Classwork tab
        fetchAssignments();
      }
    }, 30000);
    
    return () => clearInterval(interval);
  }, [tabValue]);

  const fetchAssignments = async (showRefreshing = false) => {
    try {
      if (showRefreshing) setRefreshing(true);
      const token = localStorage.getItem("token");
      if (!token) return;
      const response = await fetch(`${API}/api/assignments/student.php`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Failed to fetch assignments");
      const data = await response.json();
      console.log("Fetched classwork data:", data);
      setAssignments(data.assignments || []);
    } catch (error) {
      setAssignments([]);
    } finally {
      setLoadingAssignments(false);
      if (showRefreshing) setRefreshing(false);
    }
  };

  const fetchClasses = async () => {
    try {
      const token = localStorage.getItem('token');
      console.log('Fetching classes with token:', token ? 'Token exists' : 'No token');
      
      const response = await fetch(`${API}/api/classes/student.php`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      console.log('Classes API response status:', response.status);
      const responseText = await response.text();
      console.log('Classes API raw response:', responseText);
      
      let data;
      try {
        data = JSON.parse(responseText);
        console.log('Classes API parsed data:', data);
      } catch (parseError) {
        console.error('JSON parse error:', parseError);
        console.error('Response was:', responseText);
        throw new Error(`Invalid JSON response: ${responseText}`);
      }
      
      if (response.ok) {
        setClasses(data);
        console.log('Classes set successfully:', data);
      } else {
        console.error('Classes API error:', data);
        toast.error(data.message || 'Failed to fetch classes');
      }
    } catch (error) {
      console.error('Classes fetch error:', error);
      toast.error('An error occurred while fetching classes');
    }
  };

  const fetchAnnouncements = async () => {
    try {
      const response = await fetch(`${API}/api/announcements/student.php`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });
      const raw = await response.text();
      let data: any = {};
      try { data = raw ? JSON.parse(raw) : {}; } catch { data = {}; }
      if (response.ok) {
        const list = Array.isArray(data) ? data : (Array.isArray(data.data) ? data.data : []);
        setAnnouncements(list as Announcement[]);
      } else {
        setAnnouncements([]);
      }
    } catch (error) {
      setAnnouncements([]);
    }
  };

  const handleMenu = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  // Notifications aggregation (client-side)
  type Notice = { id: string; type: 'announcement' | 'assignment' | 'grade'; title: string; when: string };
  const notifications: Notice[] = [
    // Announcements
    ...(Array.isArray(announcements) ? announcements : []).map((a) => ({
      id: `ann-${a.id}`,
      type: 'announcement' as const,
      title: `[${(a.className || '').toString()}] Announcement: ${a.title || 'New post'}`,
      when: (a.created_at || (a as any).createdAt) as string,
    })),
    // Assignments (new/pending)
    ...(Array.isArray(assignments) ? assignments : []).map((asmt) => {
      const subject = asmt.class_name || '';
      // Try multiple places for grade
      const rawGrade = (asmt as any).grade ?? (asmt as any).student_grade ?? (asmt as any).score ?? (asmt as any).points ?? (asmt as any).final_grade ?? (asmt as any).submission?.grade;
      const gradeNum = rawGrade !== undefined && rawGrade !== null && !Number.isNaN(Number(rawGrade)) ? Number(rawGrade) : null;
      // Derive max points with robust fallback
      const raw: any = asmt as any;
      const maxPts = (typeof (asmt as any).maxPoints === 'number' && (asmt as any).maxPoints > 0)
        ? (asmt as any).maxPoints
        : (typeof raw.max_points === 'number' && raw.max_points > 0)
          ? raw.max_points
          : 100;
      let suffix: string;
      let type: 'grade' | 'assignment';
      if (gradeNum !== null) {
        suffix = `${gradeNum}/${maxPts}`;
        type = 'grade';
      } else if (asmt.status === 'submitted') {
        suffix = 'Submitted';
        type = 'assignment';
      } else {
        suffix = 'Pending';
        type = 'assignment';
      }
      return {
        id: `asg-${asmt.id}`,
        type,
        title: `[${subject}] Assignment: ${asmt.title} — ${suffix}`,
        when: (asmt as any).created_at || (asmt as any).createdAt || asmt.due_date,
      };
    }),
  ]
  .filter(n => !!n.when)
  .sort((a,b) => new Date(b.when).getTime() - new Date(a.when).getTime())
  .slice(0, 10);

  // Unread count (for badge)
  const notificationsEnabled = localStorage.getItem('notifications_enabled') !== 'false';
  const unreadCount = notificationsEnabled ? notifications.filter(n => !readNotifIds.has(n.id)).length : 0;

  const markAsRead = (id: string) => {
    setReadNotifIds(prev => {
      const next = new Set(prev);
      next.add(id);
      try { localStorage.setItem('student_notifs_read', JSON.stringify(Array.from(next))); } catch {}
      return next;
    });
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/');
  };

  const handleDeleteClass = async (classId: number) => {
    if (!window.confirm('Archive this class from your view? You can restore it later from Archived Classes.')) return;
    
    setDeletingClass(classId);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setSnackbar({ open: true, message: 'Authentication token not found. Please log in again.', severity: 'error' });
        return;
      }
      
      const response = await fetch(`${API}/api/classes/student_archive.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ class_id: classId, action: 'archive' }),
      });
      
      const raw = await response.text();
      let data: any = {};
      try { data = raw ? JSON.parse(raw) : {}; } catch { data = { status: 'error', message: raw }; }
      if (response.ok && data.status === 'success') {
        setSnackbar({ open: true, message: data.message || 'Class archived', severity: 'success' });
        fetchClasses();
      } else {
        throw new Error(data.message || 'Failed to archive class');
      }
    } catch (error) {
      console.error('Error leaving class:', error);
      setSnackbar({ 
        open: true, 
        message: error instanceof Error ? error.message : 'An error occurred while archiving the class', 
        severity: 'error' 
      });
    } finally {
      setDeletingClass(null);
    }
  };

  const handleJoinClass = async () => {
    if (!joinCode.trim()) {
      setSnackbar({ open: true, message: 'Please enter a class code.', severity: 'error' });
      return;
    }
    setJoinLoading(true);
    try {
      // Debug: Check what token we have
      const token = localStorage.getItem('token');
      console.log('Join Class - Token exists:', !!token);
      console.log('Join Class - Token preview:', token ? token.substring(0, 20) + '...' : 'NULL');
      
      if (!token) {
        setSnackbar({ open: true, message: 'Authentication token not found. Please log in again.', severity: 'error' });
        setJoinLoading(false);
        return;
      }
      
      const response = await fetch(`${API}/api/classes/join.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ classCode: joinCode }),
      });
      const data = await response.json();
      if (response.ok) {
        setSnackbar({ open: true, message: data.message || 'Joined class successfully!', severity: 'success' });
        setJoinOpen(false);
        setJoinCode('');
        fetchClasses();
        fetchAnnouncements();
      } else {
        setSnackbar({ open: true, message: data.message || 'Failed to join class.', severity: 'error' });
      }
    } catch (error) {
      setSnackbar({ open: true, message: 'An error occurred.', severity: 'error' });
    } finally {
      setJoinLoading(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', width: '100vw', height: '100vh', bgcolor: '#f7f7fa' }}>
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
        <Box sx={{ overflow: 'auto' }}>
          <Box sx={{ p: 2, textAlign: 'center', borderBottom: '1px solid #444' }}>
            <Typography variant="h6" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
              Kodi Code.
            </Typography>
          </Box>
          <MUIList>
            <ListItemButton 
              selected
              onClick={() => {
                // Already on home/dashboard - could refresh or scroll to top
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <ListItemIcon sx={{ color: '#fff' }}>
                <Home />
              </ListItemIcon>
              <MUIListItemText primary="Home" />
            </ListItemButton>
            <ListItemButton
              onClick={() => {
                navigate('/student/calendar');
              }}
            >
              <ListItemIcon sx={{ color: '#fff' }}>
                <CalendarToday />
              </ListItemIcon>
              <MUIListItemText primary="Calendar" />
            </ListItemButton>
            <ListItemButton
              onClick={() => {
                navigate('/student/archive');
              }}
            >
              <ListItemIcon sx={{ color: '#fff' }}>
                <Archive />
              </ListItemIcon>
              <MUIListItemText primary="Archive Classes" />
            </ListItemButton>
          </MUIList>
        </Box>
      </Drawer>

      {/* Main Content */}
      <Box component="main" sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        {/* Top Bar */}
        <AppBar position="static" sx={{ bgcolor: '#fff', color: '#232b3e', boxShadow: 1 }}>
          <Toolbar>
            <IconButton
              size="large"
              edge="start"
              color="inherit"
              aria-label="menu"
              sx={{ mr: 2 }}
            >
              <MenuIcon />
            </IconButton>
            <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontFamily: 'monospace' }}>
              Student Dashboard
            </Typography>
            <Button
              variant="contained"
              sx={{ bgcolor: '#1976d2', color: '#fff', fontFamily: 'monospace', mr: 2, boxShadow: 2 }}
              onClick={() => navigate('/student/gradebook')}
            >
              Gradebook
            </Button>
            <IconButton 
              color="inherit" 
              onClick={(e) => notificationsEnabled && setNotifAnchorEl(e.currentTarget)} 
              sx={{ mr: 1, opacity: notificationsEnabled ? 1 : 0.5 }}
              title={notificationsEnabled ? 'Notifications' : 'Notifications disabled'}
            >
              <Badge color="error" badgeContent={unreadCount} max={9}>
                <NotificationsIcon />
              </Badge>
            </IconButton>
            <IconButton
              size="large"
              aria-label="account of current user"
              aria-controls="menu-appbar"
              aria-haspopup="true"
              onClick={handleMenu}
              color="inherit"
            >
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
              anchorOrigin={{
                vertical: 'bottom',
                horizontal: 'right',
              }}
              keepMounted
              transformOrigin={{
                vertical: 'top',
                horizontal: 'right',
              }}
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
                      {studentName}
                    </Typography>
                    <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                      {user.email || 'student@example.com'}
                    </Typography>
                  </Box>
                </Box>
              </Box>
              
              {/* Menu Items */}
              <MenuItem 
                onClick={() => { handleClose(); navigate('/student/profile'); }}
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
              id="menu-notifications"
              anchorEl={notifAnchorEl}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              open={Boolean(notifAnchorEl) && notificationsEnabled}
              onClose={() => setNotifAnchorEl(null)}
              PaperProps={{ sx: { width: 360, maxWidth: '90vw' } }}
            >
              <Box sx={{ px: 2, py: 1 }}>
                <Typography variant="subtitle2" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                  Notifications
                </Typography>
              </Box>
              <Divider />
              {notifications.length === 0 ? (
                <Box sx={{ px: 2, py: 2 }}>
                  <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                    No notifications yet
                  </Typography>
                </Box>
              ) : (
                notifications.map((n) => {
                  const isExpanded = expandedNotifId === n.id;
                  const isRead = readNotifIds.has(n.id);
                  return (
                    <MenuItem
                      key={n.id}
                      onClick={(e) => { e.stopPropagation(); setExpandedNotifId(isExpanded ? null : n.id); }}
                      sx={{ alignItems: 'start', whiteSpace: 'normal', opacity: isRead ? 0.6 : 1 }}
                    >
                      <Box sx={{ mr: 1 }}>{n.type === 'announcement' ? '📢' : n.type === 'grade' ? '⭐' : '📚'}</Box>
                      <Box sx={{ flexGrow: 1 }}>
                        <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>{n.title}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                          {new Date(n.when).toLocaleString()}
                        </Typography>
                        {isExpanded && (
                          <Box sx={{ mt: 1 }}>
                            <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                              Click the X to mark as read.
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

        {/* Content Area */}
        <Box sx={{ flex: 1, p: { xs: 2, sm: 3 }, overflow: 'auto', bgcolor: '#fafbfc' }}>
          <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2 }}>
            <Box>
              <Typography 
                variant="h4" 
                sx={{ 
                  fontFamily: 'monospace', 
                  fontWeight: 800, 
                  mb: 1, 
                  color: '#232b3e',
                  letterSpacing: '0.5px',
                  borderBottom: '1px solid #1976d2',
                  pb: 1.5
                }}
              >
                My Classes
              </Typography>
              <Typography variant="body1" sx={{ color: '#465168' }}>
                Click on a class to view announcements, assignments, and more.
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <TextField
                size="small"
                placeholder="Search classes..."
                value={classQuery}
                onChange={(e) => setClassQuery(e.target.value)}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon sx={{ color: 'text.secondary' }} />
                    </InputAdornment>
                  )
                }}
                sx={{ minWidth: 240, bgcolor: '#fff' }}
              />
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => setJoinOpen(true)}
                sx={{
                  bgcolor: '#232b3e',
                  color: '#fff',
                  fontFamily: 'monospace',
                  '&:hover': {
                    bgcolor: '#1a1f2e',
                  },
                }}
              >
                Join Class
              </Button>
            </Box>
          </Box>
          
          {/* Class Cards */}
          <Box sx={{ width: '100%' }}>
            {classes.length === 0 ? (
              <Typography variant="body1" color="textSecondary">
                You are not enrolled in any classes yet.
              </Typography>
            ) : (
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', width: '100%' }}>
                {classes
                  .filter((c) => {
                    const q = classQuery.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      (c.className || '').toLowerCase().includes(q) ||
                      (c.classCode || '').toLowerCase().includes(q) ||
                      (c.teacherName || '').toLowerCase().includes(q)
                    );
                  })
                  .map((classItem, idx) => (
                  <Box
                    key={classItem.id}
                    sx={{
                      position: 'relative',
                      bgcolor: idx % 3 === 0 ? '#f8bcbc' : idx % 3 === 1 ? '#bcbcf8' : '#bcf8bc',
                      borderRadius: 2,
                      p: 2,
                      minWidth: 260,
                      maxWidth: 320,
                      flex: '1 1 320px',
                      boxShadow: 2,
                      cursor: 'pointer',
                      mb: 2,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      '&:hover': {
                        boxShadow: 4,
                        transform: 'translateY(-2px)',
                        transition: 'all 0.2s ease-in-out',
                      },
                    }}
                    onClick={(e) => {
                      // Only navigate if the click is not on the delete button
                      if (!(e.target as HTMLElement).closest('.delete-button')) {
                        navigate(`/student/classroom/${classItem.id}`);
                      }
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <Typography variant="h6" sx={{ fontWeight: 700, fontFamily: 'monospace', pr: 2 }}>
                        {classItem.className} - {classItem.classCode}
                      </Typography>
                      <IconButton
                        size="small"
                        className="delete-button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteClass(classItem.id);
                        }}
                        disabled={deletingClass === classItem.id}
                        sx={{
                          color: 'rgba(0, 0, 0, 0.5)',
                          '&:hover': {
                            color: 'error.main',
                            bgcolor: 'rgba(211, 47, 47, 0.08)',
                          },
                        }}
                      >
                        {deletingClass === classItem.id ? (
                          <CircularProgress size={20} />
                        ) : (
                          <DeleteIcon fontSize="small" />
                        )}
                      </IconButton>
                    </Box>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace', color: '#232b3e', mb: 1 }}>
                      {classItem.schedule || 'No schedule set'}
                    </Typography>
                    {/* Student Info */}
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
                        <span role="img" aria-label="student">🎓</span>
                      </Box>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                        {studentName}
                      </Typography>
                    </Box>
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        </Box>
      </Box>

      {/* Join Class Dialog */}
      <Dialog 
        open={joinOpen} 
        onClose={() => setJoinOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 2,
            p: 3,
            width: '100%',
            maxWidth: '500px',
          }
        }}
      >
        <DialogTitle 
          sx={{ 
            p: 3,
            bgcolor: '#232b3e',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1 }}>
            <Box sx={{ 
              width: 48, 
              height: 48, 
              borderRadius: '50%', 
              bgcolor: 'rgba(255,255,255,0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}>
              <SchoolIcon sx={{ fontSize: 28 }} />
            </Box>
            <Box>
              <Typography variant="h5" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                Join a Class
              </Typography>
              <Typography variant="caption" sx={{ fontFamily: 'monospace', opacity: 0.9 }}>
                Enter the class code provided by your teacher
              </Typography>
            </Box>
          </Box>
          <IconButton 
            onClick={() => setJoinOpen(false)}
            size="small"
            sx={{ color: 'rgba(255,255,255,0.7)', '&:hover': { color: '#fff', bgcolor: 'rgba(255,255,255,0.1)' } }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        
        <DialogContent sx={{ p: 4 }}>
          {/* User Information Section */}
          <Box sx={{ mb: 3, p: 2, bgcolor: '#f5f7fa', borderRadius: 2 }}>
            <Typography 
              variant="body2"
              sx={{ 
                color: 'text.secondary',
                fontSize: '0.8125rem',
                mb: 0.5,
                fontFamily: 'monospace'
              }}
            >
              👤 Signed in as
            </Typography>
            <Typography 
              variant="subtitle1"
              sx={{ 
                fontWeight: 600,
                fontSize: '0.9375rem',
                color: '#232b3e',
                mb: 0.25,
                fontFamily: 'monospace'
              }}
            >
              {user.firstName || 'User'}
            </Typography>
            <Typography 
              variant="body2"
              sx={{ 
                color: 'text.secondary',
                fontSize: '0.8125rem',
                fontFamily: 'monospace'
              }}
            >
              {user.email || 'user@example.com'}
            </Typography>
          </Box>
          
          <Box sx={{ width: '100%' }}>
            <Typography 
              variant="body2" 
              sx={{ 
                mb: 1.5,
                fontWeight: 600,
                fontFamily: 'monospace',
                color: '#232b3e'
              }}
            >
              🔑 Class Code
            </Typography>
            
            <TextField
              fullWidth
              variant="outlined"
              placeholder="Enter 8-character code (e.g., ABC12345)"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              autoFocus
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <KeyIcon sx={{ color: '#1976d2' }} />
                  </InputAdornment>
                ),
                sx: {
                  fontFamily: 'monospace',
                  fontSize: '1.2rem',
                  fontWeight: 600,
                  letterSpacing: '0.1em'
                }
              }}
              sx={{
                mb: 1,
                '& .MuiOutlinedInput-root': {
                  bgcolor: '#f5f7fa',
                  '& fieldset': { borderColor: '#e0e0e0', borderWidth: 2 },
                  '&:hover fieldset': { borderColor: '#1976d2' },
                  '&.Mui-focused fieldset': { borderColor: '#1976d2' }
                }
              }}
            />
            <Typography variant="caption" sx={{ mt: 1, display: 'block', color: 'text.secondary', fontFamily: 'monospace', mb: 3 }}>
              💡 Tip: Ask your teacher for the class code
            </Typography>
            
            <Button
              onClick={handleJoinClass}
              fullWidth
              variant="contained"
              disabled={!joinCode.trim() || joinLoading}
              sx={{
                py: 1.5,
                bgcolor: '#232b3e',
                fontFamily: 'monospace',
                fontWeight: 600,
                fontSize: '1rem',
                '&:hover': { bgcolor: '#1a1f2e' },
                '&:disabled': { bgcolor: '#e0e0e0' }
              }}
            >
              {joinLoading ? (
                <CircularProgress size={24} sx={{ color: '#fff' }} />
              ) : (
                '✓ Join Class'
              )}
            </Button>

            {/* Help Section */}
            <Box sx={{ 
              mt: 3, 
              p: 2, 
              bgcolor: '#f5f7fa',
              borderRadius: 2,
              border: '1px solid #e0e0e0'
            }}>
              <Typography variant="body2" sx={{ fontFamily: 'monospace', fontWeight: 600, mb: 1, color: '#232b3e' }}>
                👁️ How to join a class:
              </Typography>
              <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.secondary', display: 'block', lineHeight: 1.6 }}>
                1. Get the class code from your teacher<br />
                2. Enter the code above (case-insensitive)<br />
                3. Click "Join Class" to enroll
              </Typography>
            </Box>
          </Box>
        </DialogContent>
      </Dialog>

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default StudentDashboard;
