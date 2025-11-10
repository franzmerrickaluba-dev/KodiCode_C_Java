import React, { useEffect, useState } from 'react';
import { 
  Box, 
  Typography, 
  CircularProgress, 
  Button, 
  Card, 
  CardContent, 
  Divider,
  useTheme,
  useMediaQuery,
  Container,
  Paper,
  IconButton,
  Snackbar,
  Alert,
  AlertColor,
  Drawer,
  AppBar,
  Toolbar,
  List as MUIList,
  ListItemButton,
  ListItemIcon,
  ListItemText as MUIListItemText
} from '@mui/material';
import { 
  Class as ClassIcon,
  Home as HomeIcon,
  CalendarToday as CalendarTodayIcon,
  Archive as ArchiveIcon,
  ArrowBack as ArrowBackIcon
} from '@mui/icons-material';
import { toast } from 'react-toastify';
import { Chip } from '@mui/material';
import { useNavigate, useLocation } from 'react-router-dom';

const API = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8000';

interface Class {
  id: number;
  class_name: string;
  description: string;
  class_code: string;
  section: string;
  subject: string;
  created_at: string;
  is_archived: boolean;
}

const StudentArchivedClasses: React.FC = () => {
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [snackbar, setSnackbar] = useState<{open: boolean; message: string; severity: AlertColor}>({
    open: false,
    message: '',
    severity: 'info'
  });
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const navigate = useNavigate();
  const location = useLocation();

  const fetchArchivedClasses = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }
      
      const response = await fetch(`${API}/api/classes/student_archived.php`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch archived classes');
      }
      
      const data = await response.json();
      if (data.status === 'success') {
        setClasses(data.data || []);
      } else {
        throw new Error(data.message || 'Failed to load archived classes');
      }
    } catch (error) {
      setSnackbar({ 
        open: true, 
        message: error instanceof Error ? error.message : 'An error occurred', 
        severity: 'error' 
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (classId: number) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API}/api/classes/student_archive.php`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ class_id: classId, action: 'restore' })
      });
      const raw = await res.text();
      let data: any = {}; try { data = raw ? JSON.parse(raw) : {}; } catch { data = { status: 'error', message: raw }; }
      if (res.ok && data.status === 'success') {
        setSnackbar({ open: true, message: data.message || 'Class restored', severity: 'success' });
        setClasses(prev => prev.filter(c => c.id !== classId));
      } else {
        throw new Error(data.message || 'Failed to restore class');
      }
    } catch (e: any) {
      setSnackbar({ open: true, message: e.message || 'Failed to restore class', severity: 'error' });
    }
  };

  const handleCloseSnackbar = () => {
    setSnackbar(prev => ({ ...prev, open: false }));
  };

  useEffect(() => {
    fetchArchivedClasses();
  }, []);

  return (
    <Box sx={{ display: 'flex', width: '100vw', height: '100vh', bgcolor: '#f7f7fa' }}>
      {/* Sidebar */}
      <Drawer
        variant="permanent"
        sx={{
          width: 220,
          flexShrink: 0,
          [`& .MuiDrawer-paper`]: {
            width: 220,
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
              onClick={() => navigate('/student/dashboard')}
              selected={location.pathname === '/student/dashboard'}
              sx={{
                '&.Mui-selected': {
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  '&:hover': {
                    backgroundColor: 'rgba(255, 255, 255, 0.15)',
                  },
                },
              }}
            >
              <ListItemIcon sx={{ color: '#fff' }}><HomeIcon /></ListItemIcon>
              <MUIListItemText primary="Home" />
            </ListItemButton>
            <ListItemButton
              onClick={() => navigate('/student/calendar')}
              selected={location.pathname === '/student/calendar'}
              sx={{
                '&.Mui-selected': {
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  '&:hover': {
                    backgroundColor: 'rgba(255, 255, 255, 0.15)',
                  },
                },
              }}
            >
              <ListItemIcon sx={{ color: '#fff' }}><CalendarTodayIcon /></ListItemIcon>
              <MUIListItemText primary="Calendar" />
            </ListItemButton>
            <ListItemButton 
              onClick={() => navigate('/student/archive')}
              selected={location.pathname === '/student/archive'}
              sx={{
                '&.Mui-selected': {
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  '&:hover': {
                    backgroundColor: 'rgba(255, 255, 255, 0.15)',
                  },
                },
              }}
            >
              <ListItemIcon sx={{ color: '#fff' }}><ArchiveIcon /></ListItemIcon>
              <MUIListItemText primary="Archived Classes" />
            </ListItemButton>
            
          </MUIList>
        </Box>
      </Drawer>

      {/* Main Content */}
      <Box sx={{ flexGrow: 1, width: '100%', minHeight: '100vh', bgcolor: '#f7f7fa' }}>
        {/* Top Bar */}
        <AppBar position="static" color="transparent" elevation={0} sx={{ borderBottom: '1px solid #e0e0e0' }}>
          <Toolbar sx={{ minHeight: 64 }}>
            <Typography variant="h5" sx={{ flexGrow: 1, color: '#232b3e', fontWeight: 600 }}>
              Archived Classes
            </Typography>
          </Toolbar>
        </AppBar>
        
        <Container maxWidth="xl" sx={{ mt: 3, p: 3 }}>
          <Box sx={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center', 
            mb: 4,
            flexWrap: 'wrap',
            gap: 2
          }}>
            <Box>
              <Typography variant="h4" component="h1" sx={{ fontWeight: 600, color: theme.palette.primary.main }}>
                Archived Classes
              </Typography>
              <Typography variant="body1" color="text.secondary">
                View your archived classes
              </Typography>
            </Box>
            <Button 
              variant="outlined" 
              color="primary"
              onClick={() => navigate('/student/dashboard')}
              startIcon={<ArrowBackIcon />}
            >
              Back to Dashboard
            </Button>
          </Box>

          {loading ? (
            <Box display="flex" justifyContent="center" my={8}>
              <CircularProgress />
            </Box>
          ) : classes.length === 0 ? (
            <Paper 
              elevation={0} 
              sx={{ 
                p: 6, 
                textAlign: 'center', 
                bgcolor: 'background.paper',
                borderRadius: 2,
                boxShadow: theme.shadows[1]
              }}
            >
              <ArchiveIcon sx={{ fontSize: 60, color: 'text.secondary', mb: 2, opacity: 0.7 }} />
              <Typography variant="h6" color="text.secondary" gutterBottom>
                No Archived Classes
              </Typography>
              <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 500, mx: 'auto', mb: 3 }}>
                You don't have any archived classes yet. Archived classes will appear here.
              </Typography>
            </Paper>
          ) : (
            <Box sx={{ 
              display: 'grid', 
              gridTemplateColumns: { 
                xs: '1fr', 
                sm: 'repeat(2, 1fr)', 
                lg: 'repeat(3, 1fr)',
                xl: 'repeat(4, 1fr)' 
              }, 
              gap: 3 
            }}>
              {classes.map((cls) => (
                <Card 
                  key={cls.id} 
                  sx={{ 
                    display: 'flex',
                    flexDirection: 'column',
                    height: '100%',
                    transition: 'transform 0.2s, box-shadow 0.2s',
                    '&:hover': {
                      transform: 'translateY(-4px)',
                      boxShadow: theme.shadows[6]
                    },
                    border: `1px solid ${theme.palette.divider}`
                  }}
                >
                  <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
                    <Box sx={{ mb: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <Typography 
                          variant="h6" 
                          component="h2" 
                          gutterBottom 
                          sx={{ 
                            fontWeight: 600,
                            color: theme.palette.primary.dark,
                            pr: 1
                          }}
                        >
                          {cls.class_name}
                        </Typography>
                        <Chip 
                          label="Archived" 
                          size="small" 
                          color="default" 
                          variant="outlined"
                          sx={{ 
                            borderRadius: 1,
                            borderColor: theme.palette.grey[400],
                            color: theme.palette.text.secondary,
                            fontSize: '0.7rem',
                            height: 24
                          }}
                        />
                      </Box>
                      
                      <Chip 
                        label={cls.subject}
                        size="small"
                        sx={{ 
                          mb: 1.5, 
                          bgcolor: theme.palette.primary.light,
                          color: theme.palette.primary.contrastText,
                          fontWeight: 500
                        }}
                      />
                      
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                        <Box component="span" sx={{ fontWeight: 500, color: 'text.primary' }}>Section:</Box> {cls.section}
                      </Typography>
                      
                      {cls.description && (
                        <Typography 
                          variant="body2" 
                          color="text.secondary" 
                          sx={{ 
                            mb: 2,
                            display: '-webkit-box',
                            WebkitLineClamp: 3,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {cls.description}
                        </Typography>
                      )}
                    </Box>
                    <Box sx={{ mt: 'auto' }}>
                      <Button variant="contained" size="small" onClick={() => handleRestore(cls.id)}>
                        Restore
                      </Button>
                    </Box>
                  </CardContent>
                </Card>
              ))}
            </Box>
          )}
        </Container>
      </Box>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert 
          onClose={handleCloseSnackbar} 
          severity={snackbar.severity}
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default StudentArchivedClasses;
