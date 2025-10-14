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
  Menu as MenuIcon, 
  ChevronLeft as ChevronLeftIcon,
  Class as ClassIcon,
  Home as HomeIcon,
  Assignment as AssignmentIcon,
  People as PeopleIcon,
  Settings as SettingsIcon,
  ExitToApp as ExitToAppIcon,
  CalendarMonth as CalendarMonthIcon,
  Archive as ArchiveIcon,
  ArrowBack as ArrowBackIcon,
  RestoreFromTrash as RestoreFromTrashIcon
} from '@mui/icons-material';
import { Chip, Tooltip } from '@mui/material';
import { useNavigate, useLocation } from 'react-router-dom';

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

const ArchivedClasses: React.FC = () => {
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [snackbar, setSnackbar] = useState<{open: boolean; message: string; severity: AlertColor}>({
    open: false,
    message: '',
    severity: 'info'
  });
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const navigate = useNavigate();
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const menuItems = [
    { text: 'Dashboard', icon: <HomeIcon />, path: '/teacher/dashboard' },
    { text: 'My Classes', icon: <ClassIcon />, path: '/teacher/classes' },
    { text: 'Assignments', icon: <AssignmentIcon />, path: '/teacher/assignments' },
    { text: 'Students', icon: <PeopleIcon />, path: '/teacher/students' },
    { text: 'Calendar', icon: <CalendarMonthIcon />, path: '/teacher/calendar' },
    { text: 'Archived', icon: <ArchiveIcon />, path: '/teacher/archive' },
  ];

  const fetchArchivedClasses = async () => {
    setLoading(true);
    console.log('Fetching archived classes...');
    try {
      const token = localStorage.getItem('token');
      console.log('Token:', token ? 'exists' : 'missing');
      if (!token) {
        console.log('No token found, redirecting to login');
        navigate('/login');
        return;
      }
      
      // Use absolute URL to avoid dependency on dev proxy config
      const apiUrl = 'http://localhost:8000/api/classes/archived.php';
      console.log('Making request to:', apiUrl);
      const response = await fetch(apiUrl, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      console.log('Response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Error response:', errorText);
        throw new Error(`Failed to fetch archived classes: ${response.status} ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Received data:', data);
      const classesData = data.data || [];
      console.log('Setting classes:', classesData);
      if (data.status === 'success') {
        setClasses(classesData);
      } else {
        throw new Error(data.message || 'Failed to load archived classes');
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'An error occurred';
      setSnackbar({ 
        open: true, 
        message: errorMessage, 
        severity: 'error' 
      });
    } finally {
      setLoading(false);
    }
  };

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };


  const handleCloseSnackbar = () => {
    setSnackbar(prev => ({ ...prev, open: false }));
  };

  useEffect(() => {
    fetchArchivedClasses();
  }, []);

  // Debug info
  console.log('Rendering with state:', { loading, classes, sidebarOpen });

  const handleRestoreClass = async (classId: number) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:8000/api/classes/manage.php`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          class_id: classId,
          action: 'restore'
        })
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(err || 'Failed to restore class');
      }

      setClasses(classes.filter(cls => cls.id !== classId));
      setSnackbar({
        open: true,
        message: 'Class restored successfully',
        severity: 'success'
      });
    } catch (error) {
      console.error('Error restoring class:', error);
      setSnackbar({
        open: true,
        message: 'Failed to restore class',
        severity: 'error'
      });
    }
  };

  const drawerWidth = 220;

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
          <ListItemButton 
            onClick={() => navigate('/teacher/dashboard')}
            selected={location.pathname === '/teacher/dashboard'}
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
          <ListItemButton onClick={() => navigate('/teacher/calendar')}>
            <ListItemIcon sx={{ color: '#fff' }}><CalendarMonthIcon /></ListItemIcon>
            <MUIListItemText primary="Calendar" />
          </ListItemButton>
          <ListItemButton 
            onClick={() => navigate('/teacher/archive')}
            selected={location.pathname === '/teacher/archive'}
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
          <ListItemButton onClick={() => navigate('/teacher/settings')}>
            <ListItemIcon sx={{ color: '#fff' }}><SettingsIcon /></ListItemIcon>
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
                View and manage your archived classes
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 2 }}>
              <Button 
                variant="outlined" 
                color="primary"
                onClick={() => navigate('/teacher/dashboard')}
                startIcon={<ArrowBackIcon />}
              >
                Back to Dashboard
              </Button>
            </Box>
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
              <ClassIcon sx={{ fontSize: 60, color: 'text.secondary', mb: 2, opacity: 0.7 }} />
              <Typography variant="h6" color="text.secondary" gutterBottom>
                No Archived Classes
              </Typography>
              <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 500, mx: 'auto', mb: 3 }}>
                You haven't archived any classes yet. Archived classes will appear here.
              </Typography>
              <Button 
                variant="contained" 
                color="primary"
                onClick={() => navigate('/teacher/classes')}
                startIcon={<ClassIcon />}
              >
                View Active Classes
              </Button>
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
                    
                    <Box sx={{ mt: 'auto', pt: 2, borderTop: `1px solid ${theme.palette.divider}` }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Tooltip title="Class Code">
                          <Chip 
                            label={cls.class_code} 
                            size="small" 
                            variant="outlined"
                            sx={{ 
                              fontFamily: 'monospace',
                              fontWeight: 600,
                              color: theme.palette.primary.main
                            }}
                          />
                        </Tooltip>
                        
                        <Button 
                          size="small" 
                          variant="contained"
                          color="primary"
                          onClick={() => handleRestoreClass(cls.id)}
                          startIcon={<RestoreFromTrashIcon />}
                          sx={{
                            textTransform: 'none',
                            fontWeight: 500,
                            borderRadius: 1,
                            boxShadow: 'none',
                            '&:hover': {
                              boxShadow: theme.shadows[2]
                            }
                          }}
                        >
                          Restore
                        </Button>
                      </Box>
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

export default ArchivedClasses;