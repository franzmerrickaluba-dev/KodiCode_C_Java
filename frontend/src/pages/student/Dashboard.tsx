import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Button,
  AppBar,
  Toolbar,
  IconButton,
  Menu,
  MenuItem,
  Tabs,
  Tab,
  TextField,
  Drawer,
  List as MUIList,
  ListItem as MUIListItem,
  ListItemIcon,
  ListItemText as MUIListItemText,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Snackbar,
  Alert,
  ListItemButton,
} from '@mui/material';
import { AccountCircle, Home, CalendarToday, Archive, Settings } from '@mui/icons-material';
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

const drawerWidth = 220;

const StudentDashboard = () => {
  const navigate = useNavigate();
  const [classes, setClasses] = useState<Class[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [tabValue, setTabValue] = useState(0);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  // Join class dialog state
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joinLoading, setJoinLoading] = useState(false);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  useEffect(() => {
    fetchClasses();
    fetchAnnouncements();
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
      const response = await fetch("http://localhost:8000/api/announcements/announcement.php", {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });
      const data = await response.json();
      if (response.ok) {
        setAnnouncements(data);
      }
    } catch (error) {
      // Optionally handle error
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

  // --- Join Class Logic ---
  const handleJoinClass = async () => {
    if (!joinCode.trim()) {
      setSnackbar({ open: true, message: 'Please enter a class code.', severity: 'error' });
      return;
    }
    setJoinLoading(true);
    try {
      const response = await fetch('http://localhost:8000/api/classes/join.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ classCode: joinCode }),
      });
      const data = await response.json();
      if (response.ok) {
        setSnackbar({ open: true, message: data.message || 'Joined class successfully!', severity: 'success' });
        setJoinOpen(false);
        setJoinCode('');
        fetchClasses(); // Refresh class list
        fetchAnnouncements(); // Refresh announcements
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
        <Toolbar sx={{ minHeight: 64 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: 1 }}>
            Kodi Code.
          </Typography>
        </Toolbar>
        <MUIList>
          <ListItemButton onClick={() => navigate('/student/dashboard')}>
            <ListItemIcon sx={{ color: '#fff' }}><Home /></ListItemIcon>
            <MUIListItemText primary="Home" />
          </ListItemButton>
          <ListItemButton onClick={() => navigate('/student/calendar')}>
            <ListItemIcon sx={{ color: '#fff' }}><CalendarToday /></ListItemIcon>
            <MUIListItemText primary="Calendar" />
          </ListItemButton>
          <ListItemButton onClick={() => navigate('/student/archive')}>
            <ListItemIcon sx={{ color: '#fff' }}><Archive /></ListItemIcon>
            <MUIListItemText primary="Archive Classes" />
          </ListItemButton>
          <ListItemButton onClick={() => navigate('/student/settings')}>
            <ListItemIcon sx={{ color: '#fff' }}><Settings /></ListItemIcon>
            <MUIListItemText primary="Settings" />
          </ListItemButton>
        </MUIList>
      </Drawer>
      {/* Main Content */}
      <Box sx={{ flexGrow: 1, ml: `${drawerWidth}px`, width: '100%', minHeight: '100vh', bgcolor: '#f7f7fa' }}>
        {/* Top Bar */}
        <AppBar position="static" color="transparent" elevation={0} sx={{ borderBottom: '1px solid #e0e0e0' }}>
          <Toolbar sx={{ minHeight: 64 }}>
            <Typography variant="h5" sx={{ flexGrow: 1, color: '#232b3e', fontWeight: 600 }}>
              Student DashBoard
            </Typography>
            <Button
              variant="text"
              sx={{ mr: 2, fontWeight: 600, color: '#232b3e', textTransform: 'none' }}
              onClick={() => setJoinOpen(true)}
            >
              Join Class
            </Button>
            <IconButton color="inherit" onClick={handleMenu}>
              <AccountCircle sx={{ color: '#232b3e' }} />
            </IconButton>
            <Menu
              id="menu-appbar"
              anchorEl={anchorEl}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              keepMounted
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              open={Boolean(anchorEl)}
              onClose={handleClose}
            >
              <MenuItem onClick={() => navigate('/student/profile')}>Profile</MenuItem>
              <MenuItem onClick={handleLogout}>Logout</MenuItem>
            </Menu>
          </Toolbar>
        </AppBar>
        {/* Join Class Dialog */}
        <Dialog open={joinOpen} onClose={() => setJoinOpen(false)}>
          <DialogTitle>Join a Class</DialogTitle>
          <DialogContent>
            <TextField
              autoFocus
              margin="dense"
              label="Class Code"
              type="text"
              fullWidth
              value={joinCode}
              onChange={e => setJoinCode(e.target.value)}
              disabled={joinLoading}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setJoinOpen(false)} disabled={joinLoading}>Cancel</Button>
            <Button onClick={handleJoinClass} variant="contained" disabled={joinLoading}>
              {joinLoading ? 'Joining...' : 'Join'}
            </Button>
          </DialogActions>
        </Dialog>
        {/* Snackbar for feedback */}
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
        {/* Tabs and Content */}
        <Box sx={{ width: '100%', px: 4, pt: 2 }}>
          <Tabs value={tabValue} onChange={(_, v) => setTabValue(v)} sx={{ mb: 2 }}>
            <Tab label="Announcement" />
            <Tab label="Classwork" />
            <Tab label="People" />
            <Tab label="Grades" />
          </Tabs>
          {/* Announcement Tab */}
          {tabValue === 0 && (
            <Box>
              {/* Class Card (show first class as example) */}
              {classes.length > 0 && (
                <Box
                  sx={{
                    bgcolor: '#f8bcbc',
                    borderRadius: 2,
                    p: 2,
                    minWidth: 260,
                    maxWidth: 420,
                    boxShadow: 2,
                    mb: 2,
                  }}
                >
                  <Typography variant="h6" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
                    {classes[0].className} - {classes[0].classCode}
                  </Typography>
                  <Typography variant="body2" sx={{ fontFamily: 'monospace', color: '#232b3e', mb: 1 }}>
                    {classes[0].schedule || '7:30 - 8:30 AM'}<br />MWF
                  </Typography>
                </Box>
              )}
              
              {/* Announcements */}
              <Box>
                <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>Announcements</Typography>
                {announcements.length === 0 && (
                  <Typography variant="body2" color="textSecondary">No announcements yet.</Typography>
                )}
                {announcements.map(a => (
                  <Paper key={a.id} sx={{ p: 2, mb: 2 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{a.title}</Typography>
                    <Typography variant="body2" sx={{ mb: 1 }}>{a.content}</Typography>
                    <Typography variant="caption" color="textSecondary">
                      {a.teacher_name ? `By ${a.teacher_name}` : ''} {new Date(a.created_at).toLocaleString()}
                    </Typography>
                  </Paper>
                ))}
              </Box>
            </Box>
          )}
          {/* Other Tabs Placeholder */}
          {tabValue !== 0 && (
            <Box sx={{ p: 4 }}>
              <Typography variant="body1" color="textSecondary">
                Content for this tab goes here.
              </Typography>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default StudentDashboard;