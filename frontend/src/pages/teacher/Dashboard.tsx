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
} from '@mui/material';
import { Add as AddIcon, Menu as MenuIcon, AccountCircle, Home, CalendarToday, Archive, Settings } from '@mui/icons-material';
import { toast } from 'react-toastify';

interface Class {
  id: number;
  className: string;
  classCode: string;
  description: string;
  createdAt: string;
  schedule?: string;
}

const drawerWidth = 220;

const TeacherDashboard = () => {
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [classes, setClasses] = useState<Class[]>([]);
  const [tabValue, setTabValue] = useState(0);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchClasses();
  }, []);

  const fetchClasses = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token || token.split('.').length !== 3) {
        toast.error('Invalid or missing authentication token. Please log in again.');
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/');
        return;
      }
      const response = await fetch('http://localhost:8000/api/classes/teacher.php', {
        headers: {
          'Authorization': `Bearer ${token}`,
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

  // Filter classes by search
  const filteredClasses = classes.filter((c) =>
    c.className.toLowerCase().includes(search.toLowerCase()) ||
    c.classCode.toLowerCase().includes(search.toLowerCase())
  );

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
          <ListItemButton onClick={() => navigate('/teacher/dashboard')}>
            <ListItemIcon sx={{ color: '#fff' }}><Home /></ListItemIcon>
            <MUIListItemText primary="Home" />
          </ListItemButton>
          <ListItemButton onClick={() => navigate('/teacher/calendar')}>
            <ListItemIcon sx={{ color: '#fff' }}><CalendarToday /></ListItemIcon>
            <MUIListItemText primary="Calendar" />
          </ListItemButton>
          <ListItemButton onClick={() => navigate('/teacher/announcements')}>
            <ListItemIcon sx={{ color: '#fff' }}><Archive /></ListItemIcon>
            <MUIListItemText primary="Archive Classes" />
          </ListItemButton>
          <ListItemButton onClick={() => navigate('/teacher/profile')}>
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
              Teacher DashBoard
            </Typography>
            <Button
              variant="text"
              sx={{ mr: 2, fontWeight: 600, color: '#232b3e', textTransform: 'none' }}
              onClick={() => navigate('/teacher/create-class')}
            >
              Create Class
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
              <MenuItem onClick={() => navigate('/teacher/profile')}>Profile</MenuItem>
              <MenuItem onClick={handleLogout}>Logout</MenuItem>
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
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', width: '100%' }}>
                {filteredClasses.map((classItem, idx) => (
                  <Box
                    key={classItem.id}
                    sx={{
                      bgcolor: idx % 2 === 0 ? '#f8bcbc' : '#bcbcf8',
                      borderRadius: 2,
                      p: 2,
                      minWidth: 260,
                      maxWidth: 320,
                      flex: '1 1 320px',
                      boxShadow: 2,
                      cursor: 'pointer',
                      mb: 2,
                    }}
                    onClick={() => navigate(`/teacher/classroom/${classItem.id}`)}
                  >
                    <Typography variant="h6" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
                      {classItem.className} - {classItem.classCode}
                    </Typography>
                    <Typography variant="body2" sx={{ fontFamily: 'monospace', color: '#232b3e', mb: 1 }}>
                      {classItem.schedule || 'No schedule set'}
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default TeacherDashboard; 