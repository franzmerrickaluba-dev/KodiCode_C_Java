import React from 'react';
import {
  Box,
  Typography,
  Drawer,
  Toolbar,
  List as MUIList,
  ListItemButton,
  ListItemIcon,
  ListItemText as MUIListItemText,
  AppBar,
  Container
} from '@mui/material';
import {
  Home as HomeIcon,
  CalendarMonth as CalendarMonthIcon,
  Archive as ArchiveIcon,
  Settings as SettingsIcon,
  Assessment as AssessmentIcon
} from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';

const drawerWidth = 220;

const TeacherGradebook: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  return (
    <Box sx={{ display: 'flex', width: '100vw', height: '100vh', bgcolor: '#f7f7fa' }}>
      {/* Sidebar */}
      <Drawer
        variant="permanent"
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: drawerWidth,
            boxSizing: 'border-box',
            bgcolor: '#232b3e',
            color: '#fff',
            borderRight: 'none',
          },
        }}
      >
        <Toolbar sx={{ minHeight: 64 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, letterSpacing: 1 }}>
            Kodi Code.
          </Typography>
        </Toolbar>
        <MUIList>
          <ListItemButton onClick={() => navigate('/teacher/dashboard')} selected={location.pathname === '/teacher/dashboard'}>
            <ListItemIcon sx={{ color: '#fff' }}><HomeIcon /></ListItemIcon>
            <MUIListItemText primary="Home" />
          </ListItemButton>
          <ListItemButton onClick={() => navigate('/teacher/calendar')} selected={location.pathname === '/teacher/calendar'}>
            <ListItemIcon sx={{ color: '#fff' }}><CalendarMonthIcon /></ListItemIcon>
            <MUIListItemText primary="Calendar" />
          </ListItemButton>
          <ListItemButton onClick={() => navigate('/teacher/gradebook')} selected={location.pathname === '/teacher/gradebook'}>
            <ListItemIcon sx={{ color: '#fff' }}><AssessmentIcon /></ListItemIcon>
            <MUIListItemText primary="Gradebook" />
          </ListItemButton>
          <ListItemButton onClick={() => navigate('/teacher/archive')} selected={location.pathname === '/teacher/archive'}>
            <ListItemIcon sx={{ color: '#fff' }}><ArchiveIcon /></ListItemIcon>
            <MUIListItemText primary="Archived Classes" />
          </ListItemButton>
          {((user?.role || '').toString().toLowerCase() === 'admin' || user?.is_admin === true) && (
            <ListItemButton onClick={() => navigate('/admin/dashboard')} selected={location.pathname === '/admin/dashboard'}>
              <ListItemIcon sx={{ color: '#fff' }}><AssessmentIcon /></ListItemIcon>
              <MUIListItemText primary="Admin" />
            </ListItemButton>
          )}
          <ListItemButton onClick={() => navigate('/teacher/settings')} selected={location.pathname === '/teacher/settings'}>
            <ListItemIcon sx={{ color: '#fff' }}><SettingsIcon /></ListItemIcon>
            <MUIListItemText primary="Settings" />
          </ListItemButton>
        </MUIList>
      </Drawer>

      {/* Main Content */}
      <Box sx={{ flexGrow: 1, width: '100%', minHeight: '100vh', bgcolor: '#f7f7fa' }}>
        <AppBar position="static" color="transparent" elevation={0} sx={{ borderBottom: '1px solid #e0e0e0' }}>
          <Toolbar sx={{ minHeight: 64 }}>
            <Typography variant="h5" sx={{ flexGrow: 1, color: '#232b3e', fontWeight: 600 }}>
              Gradebook
            </Typography>
          </Toolbar>
        </AppBar>

        <Container maxWidth="xl" sx={{ mt: 3, p: 3 }}>
          <Box sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '60vh',
            color: 'text.secondary'
          }}>
            <Typography variant="body1">Gradebook coming soon.</Typography>
          </Box>
        </Container>
      </Box>
    </Box>
  );
};

export default TeacherGradebook;
