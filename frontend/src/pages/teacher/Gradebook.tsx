import React, { useEffect, useMemo, useState } from 'react';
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
  Container,
  FormControl,
  InputLabel,
  Select,
  MenuItem
} from '@mui/material';
import {
  Home as HomeIcon,
  CalendarMonth as CalendarMonthIcon,
  Archive as ArchiveIcon,
  Settings as SettingsIcon,
  Assessment as AssessmentIcon
} from '@mui/icons-material';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import GradebookGrid from '../../components/GradebookGrid';

const drawerWidth = 220;

const TeacherGradebook: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const [searchParams] = useSearchParams();
  const API = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8000';
  const [classes, setClasses] = useState<Array<{ id: number; className?: string; class_name?: string }>>([]);
  const classId = searchParams.get('classId') || '';

  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        const res = await fetch(`${API}/api/classes/teacher.php`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const text = await res.text();
        let data: any = {}; try { data = text ? JSON.parse(text) : {}; } catch { data = {}; }
        if (res.ok && (data.status === 'success' || Array.isArray(data.data))) {
          const list = Array.isArray(data.data) ? data.data : (Array.isArray(data.classes) ? data.classes : []);
          setClasses(list);
        } else {
          setClasses([]);
        }
      } catch {
        setClasses([]);
      }
    };
    fetchClasses();
  }, [API]);

  const selectedId = useMemo(() => (classId ? String(classId) : ''), [classId]);
  const handleSelect = (val: string) => {
    const url = new URL(window.location.href);
    if (val) url.searchParams.set('classId', val); else url.searchParams.delete('classId');
    navigate(url.pathname + url.search);
  };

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
          <Box sx={{ mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <FormControl size="small" sx={{ minWidth: 260, bgcolor: '#fff', borderRadius: 1 }}>
              <InputLabel id="gradebook-class-label">Select Class</InputLabel>
              <Select
                labelId="gradebook-class-label"
                label="Select Class"
                value={selectedId}
                onChange={(e) => handleSelect(e.target.value as string)}
              >
                <MenuItem value=""><em>None</em></MenuItem>
                {classes.map(c => (
                  <MenuItem key={c.id} value={String(c.id)}>
                    {c.className || c.class_name || `Class #${c.id}`}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
          <GradebookGrid classId={classId} />
        </Container>
      </Box>
    </Box>
  );
};

export default TeacherGradebook;
