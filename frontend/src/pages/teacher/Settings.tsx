import React, { useRef, useState } from 'react';
import {
  Box,
  Typography,
  Drawer,
  List as MUIList,
  ListItemButton,
  ListItemIcon,
  ListItemText as MUIListItemText,
  AppBar,
  Toolbar,
  Button,
  Paper,
  Switch,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
} from '@mui/material';
import {
  Home as HomeIcon,
  CalendarMonth as CalendarMonthIcon,
  Archive as ArchiveIcon,
  Settings as SettingsIcon,
  Security as SecurityIcon,
  Notifications as NotificationsIcon,
  NotificationsOff as NotificationsOffIcon,
  AccountCircle as AccountCircleIcon,
  AdminPanelSettings as AdminPanelSettingsIcon,
  Lock as LockIcon,
  LockOpen as LockOpenIcon,
  VpnKey as VpnKeyIcon,
  Assessment as AssessmentIcon,
} from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import { CircularProgress, InputAdornment } from '@mui/material';

const drawerWidth = 220;

const TeacherSettings: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const API = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8000';
  const normalizeUrl = (u?: string | null) => {
    if (!u) return u || '';
    return u.startsWith('http://localhost:8000') ? (API.replace(/\/$/, '') + u.replace('http://localhost:8000', '')) : u;
  };
  // Remove unused state since we're using notificationsEnabled instead
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyStep, setApplyStep] = useState<1 | 2>(1);
  // Password change dialog state
  const [passOpen, setPassOpen] = useState(false);
  const [passForm, setPassForm] = useState({ old: '', next: '', confirm: '' });
  const [savingPass, setSavingPass] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => {
    // Load notification preference from localStorage, default to true
    const saved = localStorage.getItem('notifications_enabled');
    return saved === null ? true : saved === 'true';
  });

  const handlePickAvatar = () => fileInputRef.current?.click();
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Preview
    const preview = URL.createObjectURL(file);
    setAvatarUrl(preview);
    // Upload
    try {
      setUploading(true);
      const token = localStorage.getItem('token');
      if (!token) throw new Error('Not authenticated');
      const fd = new FormData();
      fd.append('avatar', file);
      const res = await fetch(`${API}/api/profile/avatar.php`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const raw = await res.text();
      let data: any = {}; try { data = raw ? JSON.parse(raw) : {}; } catch { data = { status: 'error', message: raw }; }
      if (!res.ok || data.status === 'error') throw new Error(data.message || 'Failed to upload');
      // If API returns a URL, set it
      if (data.avatarUrl) setAvatarUrl(normalizeUrl(data.avatarUrl));
      toast.success('Profile picture updated');
    } catch (err: any) {
      toast.error(err?.message || 'Upload failed');
    } finally {
      setUploading(false);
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
          <ListItemButton 
            onClick={() => navigate('/teacher/dashboard')}
            selected={location.pathname === '/teacher/dashboard'}
            sx={{ '&.Mui-selected': { backgroundColor: 'rgba(255,255,255,0.1)' } }}
          >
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
          {((JSON.parse(localStorage.getItem('user') || '{}').role || '').toString().toLowerCase() === 'admin' || JSON.parse(localStorage.getItem('user') || '{}').is_admin === true) && (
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

      {/* Main */}
      <Box sx={{ flexGrow: 1 }}>
        <AppBar position="static" color="transparent" elevation={0} sx={{ borderBottom: '1px solid #e0e0e0' }}>
          <Toolbar sx={{ minHeight: 64, position: 'relative' }}>
            <Typography 
              variant="h4"
              sx={{ 
                fontWeight: 700, 
                color: '#232b3e',
                position: 'absolute',
                left: '50%',
                transform: 'translateX(-50%)',
              }}
            >
              Manage Account
            </Typography>
          </Toolbar>
        </AppBar>

        <Box sx={{ p: 3 }}>
          <Typography variant="h4" align="center" sx={{ fontWeight: 600, mb: 3 }}>
            Settings
          </Typography>

          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr', gap: 3, maxWidth: 800, mx: 'auto' }}>
            {/* Left: Account panel */}
            <Paper sx={{ 
              p: 4, 
              borderRadius: 3, 
              bgcolor: '#fff',
              boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
              transition: 'box-shadow 0.3s ease',
              '&:hover': {
                boxShadow: '0 8px 30px rgba(0, 0, 0, 0.12)'
              }
            }}>
              <Typography variant="h5" sx={{ mb: 3, fontWeight: 700, color: '#1a202c', display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <AccountCircleIcon sx={{ color: '#667eea', fontSize: 28 }} />
                Account Settings
              </Typography>

              <Box sx={{ 
                display: 'grid', 
                gridTemplateColumns: '48px 1fr auto', 
                alignItems: 'center', 
                columnGap: 2.5, 
                mb: 3, 
                p: 2, 
                borderRadius: 2,
                bgcolor: '#f8f9fa',
                transition: 'all 0.2s ease',
                '&:hover': {
                  bgcolor: '#f1f3f5',
                  transform: 'translateX(4px)'
                }
              }}>
                <Box sx={{
                  width: 48,
                  height: 48,
                  borderRadius: 2,
                  bgcolor: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 12px rgba(102, 126, 234, 0.25)'
                }}>
                  <SecurityIcon sx={{ fontSize: 24, color: '#fff' }} />
                </Box>
                <Box>
                  <Typography variant="body1" sx={{ color: '#1a202c', fontWeight: 600, mb: 0.25 }}>Security</Typography>
                  <Typography variant="caption" sx={{ color: '#718096' }}>Manage your password and security settings</Typography>
                </Box>
                <Button 
                  variant="contained" 
                  size="medium" 
                  onClick={() => setPassOpen(true)}
                  sx={{ 
                    textTransform: 'none', 
                    borderRadius: 2,
                    px: 3,
                    py: 1,
                    fontWeight: 600,
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    boxShadow: '0 4px 12px rgba(102, 126, 234, 0.3)',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #5568d3 0%, #66398d 100%)',
                      boxShadow: '0 6px 16px rgba(102, 126, 234, 0.4)',
                      transform: 'translateY(-1px)'
                    },
                    transition: 'all 0.2s ease'
                  }}
                >
                  Manage
                </Button>
              </Box>


              {/* Apply as Admin Dialog */}
          <Dialog 
            open={applyOpen} 
            onClose={() => setApplyOpen(false)} 
            maxWidth="sm" 
            fullWidth
            PaperProps={{
              sx: {
                borderRadius: 3,
                background: 'rgba(255, 255, 255, 0.98)',
                backdropFilter: 'blur(10px)',
                boxShadow: '0 12px 40px rgba(0, 0, 0, 0.15)'
              }
            }}
          >
            <DialogTitle sx={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: 1.5,
              pb: 1.5,
              borderBottom: '2px solid',
              borderImage: 'linear-gradient(90deg, #f59e0b 0%, #ea580c 100%) 1'
            }}>
              <Box sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)'
              }}>
                <AdminPanelSettingsIcon sx={{ color: '#fff', fontSize: 22 }} />
              </Box>
              <Typography variant="h6" sx={{ fontWeight: 700, color: '#1a202c' }}>
                {applyStep === 1 ? 'Confirm Your Details' : 'Apply as Administrator'}
              </Typography>
            </DialogTitle>
            <DialogContent sx={{ pt: 3.5, pb: 2 }}>
              {applyStep === 1 ? (
                <Stack spacing={1} sx={{ mt: 1 }}>
                  <Typography variant="body2">Please confirm your information is correct:</Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    First Name: {
                      (() => {
                        const u = JSON.parse(localStorage.getItem('user') || '{}');
                        if (u.first_name) return u.first_name;
                        if (u.firstName) return u.firstName;
                        if (u.name) return String(u.name).split(' ')[0];
                        if (u.username) return String(u.username);
                        return u.email ? String(u.email).split('@')[0] : '';
                      })()
                    }
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    Last Name: {
                      (() => {
                        const u = JSON.parse(localStorage.getItem('user') || '{}');
                        if (u.last_name) return u.last_name;
                        if (u.lastName) return u.lastName;
                        if (u.name) {
                          const parts = String(u.name).trim().split(/\s+/);
                          return parts.length > 1 ? parts[parts.length - 1] : '';
                        }
                        // fallbacks if last name not available
                        return '';
                      })()
                    }
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    Email: {JSON.parse(localStorage.getItem('user') || '{}')?.email || ''}
                  </Typography>
                </Stack>
              ) : (
                <Stack spacing={1} sx={{ mt: 1 }}>
                  <Typography variant="body1">Do you want to apply as Administrator?</Typography>
                </Stack>
              )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
              {applyStep === 1 ? (
                <>
                  <Button 
                    onClick={() => setApplyOpen(false)} 
                    sx={{ 
                      textTransform: 'none',
                      borderRadius: 2,
                      px: 2.5,
                      py: 1,
                      color: '#718096',
                      '&:hover': {
                        bgcolor: 'rgba(113, 128, 150, 0.08)'
                      }
                    }}
                  >
                    Cancel
                  </Button>
                  <Button 
                    onClick={() => setApplyStep(2)} 
                    variant="contained" 
                    sx={{ 
                      textTransform: 'none',
                      borderRadius: 2,
                      px: 3,
                      py: 1,
                      fontWeight: 600,
                      background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
                      boxShadow: '0 4px 12px rgba(245, 158, 11, 0.4)',
                      '&:hover': {
                        background: 'linear-gradient(135deg, #dc8c07 0%, #d14a07 100%)',
                        boxShadow: '0 6px 16px rgba(245, 158, 11, 0.5)'
                      }
                    }}
                  >
                    Next
                  </Button>
                </>
              ) : (
                <>
                  <Button 
                    onClick={() => { setApplyOpen(false); }} 
                    sx={{ 
                      textTransform: 'none',
                      borderRadius: 2,
                      px: 2.5,
                      py: 1,
                      color: '#718096',
                      '&:hover': {
                        bgcolor: 'rgba(113, 128, 150, 0.08)'
                      }
                    }}
                  >
                    No
                  </Button>
                  <Button
                    onClick={async () => {
                      try {
                        // Get token from localStorage
                        const token = localStorage.getItem('token');
                        if (!token) {
                          throw new Error('Not authenticated. Please log in again.');
                        }

                        // Log token for debugging (remove in production)
                        console.log('Using token:', token);

                        // Make the request with proper headers
                        const res = await fetch(`${API}/api/apply.php`, {
                          method: 'POST',
                          headers: { 
                            'Authorization': `Bearer ${token.trim()}`,
                            'Accept': 'application/json',
                            'X-Requested-With': 'XMLHttpRequest'  // Helps identify AJAX requests
                          },
                          credentials: 'same-origin'  // Only send credentials to same origin
                        });

                        const responseText = await res.text();
                        let data;
                        try {
                          data = responseText ? JSON.parse(responseText) : {};
                        } catch (e) {
                          console.error('Failed to parse response:', responseText);
                          throw new Error('Invalid server response');
                        }

                        if (!res.ok) {
                          throw new Error(data.message || `Request failed with status ${res.status}`);
                        }

                        if (data.status === 'error') {
                          throw new Error(data.message || 'Failed to apply');
                        }

                        // Update local user data
                        const user = JSON.parse(localStorage.getItem('user') || '{}');
                        const updated = { 
                          ...user, 
                          role: 'admin', 
                          is_admin: true 
                        };
                        localStorage.setItem('user', JSON.stringify(updated));
                        
                        toast.success(data.message || 'You are now an admin');
                        setApplyOpen(false);
                        
                        // Force refresh to update the UI
                        window.location.reload();
                      } catch (e: any) {
                        console.error('Apply admin error:', e);
                        toast.error(e?.message || 'Failed to apply for admin. Please try again.');
                      }
                    }}
                    variant="contained"
                    sx={{ 
                      textTransform: 'none',
                      borderRadius: 2,
                      px: 3,
                      py: 1,
                      fontWeight: 600,
                      background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
                      boxShadow: '0 4px 12px rgba(245, 158, 11, 0.4)',
                      '&:hover': {
                        background: 'linear-gradient(135deg, #dc8c07 0%, #d14a07 100%)',
                        boxShadow: '0 6px 16px rgba(245, 158, 11, 0.5)'
                      }
                    }}
                  >
                    Yes
                  </Button>
                </>
              )}
            </DialogActions>
          </Dialog>

          {/* Change Password Dialog - Enhanced Design */}
          <Dialog 
            open={passOpen} 
            onClose={() => !savingPass && setPassOpen(false)} 
            maxWidth="sm" 
            fullWidth
            PaperProps={{
              sx: {
                borderRadius: 3,
                background: 'rgba(255, 255, 255, 0.98)',
                backdropFilter: 'blur(10px)',
                boxShadow: '0 12px 40px rgba(0, 0, 0, 0.15)',
                maxWidth: 640,
                width: '100%'
              }
            }}
          >
            <DialogTitle sx={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: 1.5,
              pb: 1.5,
              borderBottom: '2px solid',
              borderImage: 'linear-gradient(90deg, #667eea 0%, #764ba2 100%) 1'
            }}>
              <Box sx={{
                width: 40,
                height: 40,
                borderRadius: 2,
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(102, 126, 234, 0.3)'
              }}>
                <LockIcon sx={{ color: '#fff', fontSize: 22 }} />
              </Box>
              <Typography variant="h6" sx={{ fontWeight: 700, color: '#1a202c' }}>
                Change Password
              </Typography>
            </DialogTitle>
            <DialogContent sx={{ pt: 4, pb: 2 }}>
              <Box sx={{ height: 20 }} />
              <Stack spacing={2.25}>
                <TextField
                  label="Old Password"
                  type="password"
                  size="medium"
                  margin="normal"
                  value={passForm.old}
                  onChange={e => setPassForm({ ...passForm, old: e.target.value })}
                  fullWidth
                  sx={{
                    mt: 2,
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                      bgcolor: '#f8f9fa',
                      '& fieldset': {
                        borderColor: '#cbd5e0',
                        borderWidth: 1.5
                      },
                      '&:hover fieldset': { 
                        borderColor: '#667eea',
                        borderWidth: 1.5
                      },
                      '&.Mui-focused fieldset': { 
                        borderColor: '#667eea', 
                        borderWidth: 2 
                      }
                    }
                  }}
                  InputLabelProps={{
                    shrink: true,
                    sx: { bgcolor: '#fff', px: 0.75, mr: 0.5, zIndex: 1, lineHeight: 1.2 }
                  }}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LockOpenIcon sx={{ color: '#667eea', fontSize: 20 }} />
                      </InputAdornment>
                    )
                  }}
                />
                <TextField
                  label="New Password"
                  type="password"
                  size="medium"
                  margin="normal"
                  value={passForm.next}
                  onChange={e => setPassForm({ ...passForm, next: e.target.value })}
                  fullWidth
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                      bgcolor: '#f8f9fa',
                      '& fieldset': {
                        borderColor: '#cbd5e0',
                        borderWidth: 1.5
                      },
                      '&:hover fieldset': { 
                        borderColor: '#667eea',
                        borderWidth: 1.5
                      },
                      '&.Mui-focused fieldset': { 
                        borderColor: '#667eea', 
                        borderWidth: 2 
                      }
                    }
                  }}
                  InputLabelProps={{
                    shrink: true,
                    sx: { bgcolor: '#fff', px: 0.75, mr: 0.5, zIndex: 1, lineHeight: 1.2 }
                  }}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LockIcon sx={{ color: '#667eea', fontSize: 20 }} />
                      </InputAdornment>
                    )
                  }}
                />
                <TextField
                  label="Confirm Password"
                  type="password"
                  size="medium"
                  margin="normal"
                  value={passForm.confirm}
                  onChange={e => setPassForm({ ...passForm, confirm: e.target.value })}
                  fullWidth
                  sx={{
                    '& .MuiOutlinedInput-root': {
                      borderRadius: 2,
                      bgcolor: '#f8f9fa',
                      '& fieldset': {
                        borderColor: '#cbd5e0',
                        borderWidth: 1.5
                      },
                      '&:hover fieldset': { 
                        borderColor: '#667eea',
                        borderWidth: 1.5
                      },
                      '&.Mui-focused fieldset': { 
                        borderColor: '#667eea', 
                        borderWidth: 2 
                      }
                    }
                  }}
                  InputLabelProps={{
                    shrink: true,
                    sx: { bgcolor: '#fff', px: 0.75, mr: 0.5, zIndex: 1, lineHeight: 1.2 }
                  }}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <LockIcon sx={{ color: '#667eea', fontSize: 20 }} />
                      </InputAdornment>
                    )
                  }}
                />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.5, pt: 1 }}>
              <Button 
                onClick={() => !savingPass && setPassOpen(false)} 
                disabled={savingPass}
                sx={{ 
                  textTransform: 'none',
                  borderRadius: 2,
                  px: 2.5,
                  py: 1,
                  color: '#718096',
                  '&:hover': {
                    bgcolor: 'rgba(113, 128, 150, 0.08)'
                  }
                }}
              >
                Cancel
              </Button>
              <Button
                variant="contained"
                disabled={savingPass}
                sx={{ 
                  textTransform: 'none',
                  borderRadius: 2,
                  px: 3,
                  py: 1,
                  fontWeight: 600,
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #5568d3 0%, #66398d 100%)',
                    boxShadow: '0 6px 16px rgba(102, 126, 234, 0.5)'
                  }
                }}
                onClick={async () => {
                  try {
                    if (!passForm.old || !passForm.next || !passForm.confirm) {
                      toast.error('All fields are required');
                      return;
                    }
                    if (passForm.next !== passForm.confirm) {
                      toast.error('Passwords do not match');
                      return;
                    }
                    setSavingPass(true);
                    const token = localStorage.getItem('token');
                    if (!token) throw new Error('Not authenticated');
                    const res = await fetch(`${API}/api/profile/change_password.php`, {
                      method: 'POST',
                      headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                      },
                      body: JSON.stringify({
                        old_password: passForm.old,
                        new_password: passForm.next,
                        confirm_password: passForm.confirm,
                      })
                    });
                    const raw = await res.text();
                    let data: any = {}; try { data = raw ? JSON.parse(raw) : {}; } catch { data = { status: 'error', message: raw }; }
                    if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to change password');
                    toast.success('Password updated');
                    setPassOpen(false);
                    setPassForm({ old: '', next: '', confirm: '' });
                  } catch (err: any) {
                    toast.error(err?.message || 'Failed to change password');
                  } finally {
                    setSavingPass(false);
                  }
                }}
                startIcon={savingPass ? <CircularProgress size={16} color="inherit" /> : <LockIcon sx={{ fontSize: 18 }} />}
              >
                {savingPass ? 'Saving...' : 'Save'}
              </Button>
            </DialogActions>
          </Dialog>

              <Box sx={{ 
                display: 'grid', 
                gridTemplateColumns: '48px 1fr auto', 
                alignItems: 'center', 
                columnGap: 2.5, 
                mb: 3, 
                p: 2, 
                borderRadius: 2,
                bgcolor: '#f8f9fa',
                transition: 'all 0.2s ease',
                '&:hover': {
                  bgcolor: '#f1f3f5',
                  transform: 'translateX(4px)'
                }
              }}>
                <Box sx={{
                  width: 48,
                  height: 48,
                  borderRadius: 2,
                  bgcolor: notificationsEnabled ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : '#e2e8f0',
                  background: notificationsEnabled ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : '#e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: notificationsEnabled ? '0 4px 12px rgba(102, 126, 234, 0.25)' : 'none',
                  transition: 'all 0.3s ease'
                }}>
                  {notificationsEnabled ? 
                    <NotificationsIcon sx={{ fontSize: 24, color: '#fff' }} /> : 
                    <NotificationsOffIcon sx={{ fontSize: 24, color: '#94a3b8' }} />
                  }
                </Box>
                <Box>
                  <Typography variant="body1" sx={{ color: '#1a202c', fontWeight: 600, mb: 0.25 }}>Notifications</Typography>
                  <Typography variant="caption" sx={{ color: '#718096' }}>
                    {notificationsEnabled ? 'You will receive updates' : 'Updates are paused'}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                  <Button
                    variant={notificationsEnabled ? 'contained' : 'outlined'}
                    size="small"
                    onClick={() => {
                      setNotificationsEnabled(true);
                      localStorage.setItem('notifications_enabled', 'true');
                      toast.success('Notifications enabled');
                    }}
                    sx={{ 
                      textTransform: 'none', 
                      borderRadius: 2,
                      px: 2,
                      py: 0.75,
                      fontWeight: 600,
                      ...(notificationsEnabled ? {
                        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        boxShadow: '0 2px 8px rgba(102, 126, 234, 0.3)',
                        '&:hover': {
                          background: 'linear-gradient(135deg, #5568d3 0%, #66398d 100%)',
                          boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)'
                        }
                      } : {
                        borderColor: '#cbd5e0',
                        color: '#718096',
                        '&:hover': {
                          borderColor: '#667eea',
                          color: '#667eea',
                          bgcolor: 'rgba(102, 126, 234, 0.05)'
                        }
                      }),
                      transition: 'all 0.2s ease'
                    }}
                  >
                    Enable
                  </Button>
                  <Button
                    variant={!notificationsEnabled ? 'contained' : 'outlined'}
                    size="small"
                    onClick={() => {
                      setNotificationsEnabled(false);
                      localStorage.setItem('notifications_enabled', 'false');
                      toast.success('Notifications disabled');
                    }}
                    sx={{ 
                      textTransform: 'none', 
                      borderRadius: 2,
                      px: 2,
                      py: 0.75,
                      fontWeight: 600,
                      ...(!notificationsEnabled ? {
                        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                        boxShadow: '0 2px 8px rgba(102, 126, 234, 0.3)',
                        '&:hover': {
                          background: 'linear-gradient(135deg, #5568d3 0%, #66398d 100%)',
                          boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)'
                        }
                      } : {
                        borderColor: '#cbd5e0',
                        color: '#718096',
                        '&:hover': {
                          borderColor: '#667eea',
                          color: '#667eea',
                          bgcolor: 'rgba(102, 126, 234, 0.05)'
                        }
                      }),
                      transition: 'all 0.2s ease'
                    }}
                  >
                    Disable
                  </Button>
                </Box>
              </Box>

              {/* Admin application row */}
              <Box sx={{ 
                display: 'grid', 
                gridTemplateColumns: '48px 1fr auto', 
                alignItems: 'center', 
                columnGap: 2.5, 
                p: 2, 
                borderRadius: 2,
                bgcolor: '#f8f9fa',
                transition: 'all 0.2s ease',
                '&:hover': {
                  bgcolor: '#f1f3f5',
                  transform: 'translateX(4px)'
                }
              }}>
                <Box sx={{
                  width: 48,
                  height: 48,
                  borderRadius: 2,
                  bgcolor: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
                  background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 12px rgba(245, 158, 11, 0.25)'
                }}>
                  <AdminPanelSettingsIcon sx={{ fontSize: 24, color: '#fff' }} />
                </Box>
                <Box>
                  <Typography variant="body1" sx={{ color: '#1a202c', fontWeight: 600, mb: 0.25 }}>Apply for Admin</Typography>
                  <Typography variant="caption" sx={{ color: '#718096' }}>Request administrator privileges</Typography>
                </Box>
                <Button
                  variant="contained"
                  size="medium"
                  onClick={() => { setApplyOpen(true); setApplyStep(1); }}
                  sx={{ 
                    textTransform: 'none', 
                    borderRadius: 2,
                    px: 3,
                    py: 1,
                    fontWeight: 600,
                    background: 'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
                    boxShadow: '0 4px 12px rgba(245, 158, 11, 0.3)',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #dc8c07 0%, #d14a07 100%)',
                      boxShadow: '0 6px 16px rgba(245, 158, 11, 0.4)',
                      transform: 'translateY(-1px)'
                    },
                    transition: 'all 0.2s ease'
                  }}
                >
                  Apply as Admin
                </Button>
              </Box>
            </Paper>

            {/* Right profile panel removed as requested */}
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default TeacherSettings;
