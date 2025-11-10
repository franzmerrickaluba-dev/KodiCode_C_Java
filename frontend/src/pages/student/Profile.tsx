import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  Button,
  Paper,
  TextField,
  Avatar,
  InputAdornment,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
} from '@mui/material';
import { toast } from 'react-toastify';
import { 
  AccountCircle as AccountCircleIcon, 
  Notifications as NotificationsIcon,
  NotificationsOff as NotificationsOffIcon,
  Person as PersonIcon,
  Email as EmailIcon,
  Edit as EditIcon,
  Save as SaveIcon,
  PhotoCamera as PhotoCameraIcon,
  ArrowBack as ArrowBackIcon,
  Lock as LockIcon,
  LockOpen as LockOpenIcon,
  VpnKey as VpnKeyIcon,
  Delete as DeleteIcon
} from '@mui/icons-material';

interface Profile {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  avatarUrl?: string | null;
}

const StudentProfile = () => {
  const navigate = useNavigate();
  const drawerWidth = 220;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editedProfile, setEditedProfile] = useState<Profile | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [notificationsOn, setNotificationsOn] = useState(() => {
    // Load notification preference from localStorage, default to true
    const saved = localStorage.getItem('notifications_enabled');
    return saved === null ? true : saved === 'true';
  });

  const API = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8000';
  const normalizeUrl = (u?: string | null) => {
    if (!u) return u || '';
    return u.startsWith('http://localhost:8000') ? (API.replace(/\/$/, '') + u.replace('http://localhost:8000', '')) : u;
  };
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // Password change dialog state
  const [passOpen, setPassOpen] = useState(false);
  const [passForm, setPassForm] = useState({ old: '', next: '', confirm: '' });
  const [savingPass, setSavingPass] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(() => {
    // Load notification preference from localStorage, default to true
    const saved = localStorage.getItem('notifications_enabled');
    return saved === null ? true : saved === 'true';
  });

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setErrorMsg(null);
      const response = await fetch(`${API}/api/profile/me.php`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
      });
      const raw = await response.text();
      let data: any = {};
      try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw || 'Invalid JSON' }; }
      if (response.ok && data.status === 'success') {
        const p: Profile = data.data || {};
        setProfile(p);
        setEditedProfile(p);
        if (p?.avatarUrl) {
          setAvatarUrl(normalizeUrl(p.avatarUrl));
          try {
            const current = JSON.parse(localStorage.getItem('user') || '{}');
            localStorage.setItem('user', JSON.stringify({ ...current, avatarUrl: normalizeUrl(p.avatarUrl) }));
          } catch {}
        } else {
          // Fallback to localStorage if API doesn't return avatar
          try {
            const u = JSON.parse(localStorage.getItem('user') || '{}');
            if (u.avatarUrl) setAvatarUrl(normalizeUrl(u.avatarUrl));
          } catch {}
        }
      } else {
        const msg = data?.message || `Failed to fetch profile (status ${response.status})`;
        setErrorMsg(msg);
        toast.error(msg);
      }
    } catch (error) {
      const msg = 'An error occurred while fetching profile';
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  // No AppBar/Drawer on Profile per request

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setEditedProfile((prev) => prev ? { ...prev, [name]: value } : null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const firstName = (editedProfile?.firstName || '').trim();
      const lastName = (editedProfile?.lastName || '').trim();
      const email = (editedProfile?.email || '').trim();
      if (!firstName || !lastName || !email) {
        toast.error('Please complete all fields');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        toast.error('Please enter a valid email address');
        return;
      }
      setSaving(true);
      const res = await fetch(`${API}/api/students/profile.php`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ firstName, lastName, email }),
      });
      const raw = await res.text();
      let data: any = {};
      try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw || 'Invalid JSON' }; }
      if (!res.ok) {
        console.error('Profile update failed', { status: res.status, raw, data });
        toast.error(data.message || `Failed to update profile (status ${res.status})`);
        return;
      }
      if (typeof data.affected === 'number' && data.affected === 0) {
        toast.info(data.message || 'No changes');
      } else {
        toast.success(data.message || 'Profile updated successfully');
      }
      // Update localStorage cache immediately
      try {
        const current = JSON.parse(localStorage.getItem('user') || '{}');
        const p = data.profile || { firstName, lastName, email };
        localStorage.setItem('user', JSON.stringify({ ...current, firstName: p.firstName, lastName: p.lastName, email: p.email }));
      } catch {}
      if (data.profile) {
        setProfile(data.profile);
        setEditedProfile(data.profile);
      } else {
        await fetchProfile();
      }
    } catch (error) {
      console.error('Profile update network error', error);
      toast.error('An error occurred while updating profile');
    } finally {
      setSaving(false);
    }
  };

  const handlePickAvatar = () => {
    fileInputRef.current?.click();
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploading(true);
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('avatar', file);
    try {
      const response = await fetch(`${API}/api/profile/avatar.php`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: formData,
      });
      const raw = await response.text();
      let data: any = {}; try { data = raw ? JSON.parse(raw) : {}; } catch { data = { status: 'error', message: raw }; }
      if (response.ok && data.status === 'success') {
        setAvatarUrl(normalizeUrl(data.avatarUrl));
        // persist to localStorage for future sessions
        try {
          const current = JSON.parse(localStorage.getItem('user') || '{}');
          localStorage.setItem('user', JSON.stringify({ ...current, avatarUrl: normalizeUrl(data.avatarUrl) }));
        } catch {}
        setUploading(false);
      } else {
        toast.error(data.message || 'Failed to update avatar');
        setUploading(false);
      }
    } catch (error) {
      toast.error('An error occurred while updating avatar');
      setUploading(false);
    }
  };

  if (!profile) {
    return (
      <Box sx={{ 
        position: 'fixed', 
        inset: 0, 
        width: '100vw', 
        height: '100vh', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        p: 2 
      }}>
        <Box sx={{ 
          textAlign: 'center',
          p: 4,
          borderRadius: 3,
          background: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
          border: '1px solid rgba(255, 255, 255, 0.18)',
          minWidth: 300
        }}>
          <CircularProgress sx={{ color: '#667eea' }} />
          <Typography variant="h6" sx={{ mt: 2, color: '#1a202c', fontWeight: 600 }}>
            Loading Profile...
          </Typography>
          {errorMsg && (
            <>
              <Typography variant="body2" color="error" sx={{ mt: 2, mb: 2 }}>{errorMsg}</Typography>
              <Button 
                variant="contained" 
                onClick={fetchProfile}
                sx={{
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  textTransform: 'none',
                  borderRadius: 2,
                  px: 3,
                  py: 1,
                  fontWeight: 600,
                  '&:hover': {
                    background: 'linear-gradient(135deg, #5568d3 0%, #66398d 100%)',
                  }
                }}
              >
                Retry
              </Button>
            </>
          )}
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ 
      position: 'fixed', 
      inset: 0, 
      width: '100vw', 
      height: '100vh', 
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      overflow: 'hidden' 
    }}>
      <Box sx={{ p: { xs: 1.5, sm: 2, md: 3 }, height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header / Hero */}
      <Box
        sx={{
          width: '100%',
          mb: 2,
          p: { xs: 2, md: 2.5 },
          borderRadius: 3,
          background: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
          border: '1px solid rgba(255, 255, 255, 0.18)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
          <Box sx={{ 
            width: 48, 
            height: 48, 
            borderRadius: 2, 
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)'
          }}>
            <AccountCircleIcon sx={{ fontSize: 32, color: '#fff' }} />
          </Box>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 800, color: '#1a202c', mb: 0.5 }}>
              {`${(profile?.firstName || (JSON.parse(localStorage.getItem('user') || '{}')?.firstName) || 'Your')} Profile`}
            </Typography>
            <Typography variant="body2" sx={{ color: '#718096' }}>
              Manage your account details, profile picture, and notification preferences.
            </Typography>
          </Box>
          <Button 
            variant="outlined" 
            size="small" 
            startIcon={<ArrowBackIcon />} 
            onClick={() => navigate('/student/dashboard')}
            sx={{ textTransform: 'none' }}
          >
            Back to Dashboard
          </Button>
        </Box>
      </Box>

      <Box sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '1.6fr 1fr', lg: '1.8fr 1fr' },
        gap: { xs: 1.5, md: 2, lg: 2.5 },
        alignItems: 'stretch',
        width: '100%',
        flex: 1,
        minHeight: 0
      }}>
        {/* Left: Profile form */}
        <Paper elevation={0} sx={{ 
          p: { xs: 2, md: 2.5 }, 
          borderRadius: 3, 
          background: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
          border: '1px solid rgba(255, 255, 255, 0.18)',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          transition: 'transform 0.2s ease, box-shadow 0.2s ease',
          '&:hover': {
            transform: 'translateY(-2px)',
            boxShadow: '0 12px 40px rgba(0, 0, 0, 0.15)'
          }
        }}>
          <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 700, color: '#1a202c', display: 'flex', alignItems: 'center', gap: 1 }}>
            <PersonIcon sx={{ color: '#667eea' }} />
            Account Details
          </Typography>
          <form onSubmit={handleSubmit}>
            <TextField
              label="First Name"
              variant="outlined"
              fullWidth
              size="small"
              margin="dense"
              name="firstName"
              value={editedProfile?.firstName || ''}
              onChange={handleInputChange}
              required
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 2,
                  bgcolor: 'rgba(255, 255, 255, 0.8)',
                  '&:hover fieldset': { borderColor: '#667eea' },
                  '&.Mui-focused fieldset': { borderColor: '#667eea' }
                }
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <PersonIcon sx={{ color: '#667eea' }} />
                  </InputAdornment>
                )
              }}
            />
            <TextField
              label="Last Name"
              variant="outlined"
              fullWidth
              size="small"
              margin="dense"
              name="lastName"
              value={editedProfile?.lastName || ''}
              onChange={handleInputChange}
              required
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 2,
                  bgcolor: 'rgba(255, 255, 255, 0.8)',
                  '&:hover fieldset': { borderColor: '#667eea' },
                  '&.Mui-focused fieldset': { borderColor: '#667eea' }
                }
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <PersonIcon sx={{ color: '#667eea' }} />
                  </InputAdornment>
                )
              }}
            />
            <TextField
              label="Email"
              variant="outlined"
              fullWidth
              size="small"
              margin="dense"
              name="email"
              value={editedProfile?.email || ''}
              onChange={handleInputChange}
              required
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 2,
                  bgcolor: 'rgba(255, 255, 255, 0.8)',
                  '&:hover fieldset': { borderColor: '#667eea' },
                  '&.Mui-focused fieldset': { borderColor: '#667eea' }
                }
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <EmailIcon sx={{ color: '#667eea' }} />
                  </InputAdornment>
                )
              }}
            />
            <Stack direction="column" spacing={1.5} sx={{ mt: 2, alignItems: 'flex-start' }}>
              <Button 
                type="submit" 
                size="small" 
                variant="contained" 
                sx={{ 
                  px: 3, 
                  py: 1, 
                  borderRadius: 2, 
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)',
                  textTransform: 'none',
                  fontWeight: 600,
                  '&:hover': {
                    background: 'linear-gradient(135deg, #5568d3 0%, #66398d 100%)',
                    boxShadow: '0 6px 16px rgba(102, 126, 234, 0.5)',
                    transform: 'translateY(-1px)'
                  },
                  transition: 'all 0.2s ease'
                }} 
                disabled={saving}
                startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon sx={{ fontSize: 18 }} />}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
              <Button
                size="small"
                variant="outlined"
                sx={{ 
                  textTransform: 'none', 
                  borderRadius: 2,
                  px: 3,
                  py: 1,
                  borderWidth: 2,
                  borderColor: '#667eea',
                  color: '#667eea',
                  fontWeight: 600,
                  '&:hover': {
                    borderWidth: 2,
                    borderColor: '#667eea',
                    background: 'rgba(102, 126, 234, 0.08)',
                    transform: 'translateY(-1px)',
                    boxShadow: '0 4px 12px rgba(102, 126, 234, 0.25)'
                  },
                  transition: 'all 0.2s ease'
                }}
                startIcon={<VpnKeyIcon sx={{ fontSize: 18 }} />}
                onClick={() => setPassOpen(true)}
              >
                Manage Password
              </Button>
            </Stack>
          </form>
        </Paper>

        {/* Right: Avatar + Notifications */}
        <Paper elevation={0} sx={{ 
          p: { xs: 2, md: 2.5 }, 
          borderRadius: 3, 
          background: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(10px)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.1)',
          border: '1px solid rgba(255, 255, 255, 0.18)',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          transition: 'transform 0.2s ease, box-shadow 0.2s ease',
          '&:hover': {
            transform: 'translateY(-2px)',
            boxShadow: '0 12px 40px rgba(0, 0, 0, 0.15)'
          }
        }}>
          <Typography variant="subtitle1" sx={{ mb: 2, fontWeight: 700, color: '#1a202c', display: 'flex', alignItems: 'center', gap: 1 }}>
            <PhotoCameraIcon sx={{ color: '#667eea' }} />
            Personalization
          </Typography>
          
          {/* Avatar */}
          <Box sx={{ 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            gap: 2, 
            mb: 3,
            p: 2,
            borderRadius: 2,
            background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)',
          }}>
            <Box sx={{ position: 'relative' }}>
              <Avatar 
                src={avatarUrl || ''} 
                sx={{ 
                  width: 88, 
                  height: 88,
                  border: '4px solid rgba(102, 126, 234, 0.3)',
                  boxShadow: '0 4px 12px rgba(102, 126, 234, 0.2)'
                }}
              >
                {!avatarUrl && <AccountCircleIcon sx={{ fontSize: 80, color: '#667eea' }} />}
              </Avatar>
              <Box sx={{
                position: 'absolute',
                bottom: -4,
                right: -4,
                width: 32,
                height: 32,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                border: '2px solid white'
              }}>
                <PhotoCameraIcon sx={{ fontSize: 16, color: '#fff' }} />
              </Box>
            </Box>
            <Box sx={{ textAlign: 'center' }}>
              <Typography variant="body2" sx={{ color: '#718096', mb: 1.5, fontWeight: 500 }}>Profile Picture</Typography>
              <Box sx={{ 
                display: 'flex', 
                gap: 1, 
                flexDirection: { xs: 'row' }, 
                width: '100%', 
                justifyContent: 'center',
                '& .MuiButton-root': {
                  minWidth: 'auto',
                  flex: 1
                }
              }}>
                <Button 
                  variant="contained" 
                  size="small" 
                  onClick={handlePickAvatar} 
                  disabled={uploading} 
                  fullWidth
                  sx={{ 
                    textTransform: 'none', 
                    borderRadius: 2,
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    boxShadow: '0 4px 12px rgba(102, 126, 234, 0.3)',
                    px: 1.5,
                    py: 0.5,
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #5568d3 0%, #66398d 100%)',
                      boxShadow: '0 6px 16px rgba(102, 126, 234, 0.4)',
                    },
                    '& .MuiButton-startIcon': {
                      marginRight: '4px',
                      '& > *:nth-of-type(1)': {
                        fontSize: '16px'
                      }
                    }
                  }} 
                  startIcon={uploading ? <CircularProgress size={14} color="inherit" /> : <PhotoCameraIcon />}
                >
                  {uploading ? 'Uploading...' : 'Upload'}
                </Button>
                
                {avatarUrl && (
                  <Button 
                    variant="outlined" 
                    size="small" 
                    onClick={async () => {
                      if (!window.confirm('Are you sure you want to remove your profile picture?')) return;
                      try {
                        setUploading(true);
                        const response = await fetch(`${API}/api/profile/avatar.php`, {
                          method: 'POST',
                          headers: {
                            'Authorization': `Bearer ${localStorage.getItem('token')}`,
                            'Content-Type': 'application/json'
                          },
                          body: JSON.stringify({ action: 'delete' })
                        });
                        const raw = await response.text();
                        let data: any = {}; 
                        try { 
                          data = raw ? JSON.parse(raw) : {}; 
                        } catch { 
                          data = { status: 'error', message: raw }; 
                        }
                        
                        if (response.ok && data.status === 'success') {
                          setAvatarUrl(null);
                          // Update localStorage
                          try {
                            const current = JSON.parse(localStorage.getItem('user') || '{}');
                            localStorage.setItem('user', JSON.stringify({ ...current, avatarUrl: null }));
                          } catch {}
                          toast.success('Profile picture removed successfully');
                        } else {
                          throw new Error(data.message || 'Failed to remove avatar');
                        }
                      } catch (error) {
                        console.error('Error removing avatar:', error);
                        toast.error(error instanceof Error ? error.message : 'Failed to remove profile picture');
                      } finally {
                        setUploading(false);
                      }
                    }}
                    disabled={uploading}
                    fullWidth
                    sx={{ 
                      textTransform: 'none', 
                      borderRadius: 2,
                      borderColor: '#e53e3e',
                      color: '#e53e3e',
                      px: 1.5,
                      py: 0.5,
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                      '&:hover': {
                        backgroundColor: 'rgba(229, 62, 62, 0.05)',
                        borderColor: '#e53e3e',
                      },
                      '& .MuiButton-startIcon': {
                        marginRight: '4px',
                        '& > *:nth-of-type(1)': {
                          fontSize: '16px'
                        }
                      }
                    }} 
                    startIcon={uploading ? <CircularProgress size={14} /> : <DeleteIcon />}
                  >
                    {uploading ? 'Removing...' : 'Remove'}
                  </Button>
                )}
              </Box>
              <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarChange} />
            </Box>
          </Box>

          {/* Notifications */}
          <Box sx={{ 
            p: 2,
            borderRadius: 2,
            background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.05) 0%, rgba(118, 75, 162, 0.05) 100%)',
          }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
              <Box sx={{
                width: 36,
                height: 36,
                borderRadius: 2,
                background: notificationsOn ? 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' : '#e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.3s ease'
              }}>
                <NotificationsIcon sx={{ color: notificationsOn ? '#fff' : '#94a3b8', fontSize: 20 }} />
              </Box>
              <Box sx={{ flex: 1 }}>
                <Typography variant="body2" sx={{ color: '#1a202c', fontWeight: 600 }}>Notifications</Typography>
                <Typography variant="caption" sx={{ color: '#718096' }}>
                  {notificationsOn ? 'You will receive updates' : 'Updates are paused'}
                </Typography>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button 
                variant={notificationsOn ? 'contained' : 'outlined'} 
                size="small" 
                onClick={() => {
                  setNotificationsOn(true);
                  localStorage.setItem('notifications_enabled', 'true');
                  toast.success('Notifications enabled');
                }} 
                sx={{ 
                  flex: 1,
                  textTransform: 'none', 
                  borderRadius: 2, 
                  py: 0.75,
                  fontWeight: 600,
                  ...(notificationsOn ? {
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    boxShadow: '0 4px 12px rgba(102, 126, 234, 0.3)',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #5568d3 0%, #66398d 100%)',
                    }
                  } : {
                    borderColor: '#e2e8f0',
                    color: '#718096',
                    '&:hover': {
                      borderColor: '#667eea',
                      color: '#667eea',
                      background: 'rgba(102, 126, 234, 0.05)'
                    }
                  })
                }}
              >
                Enable
              </Button>
              <Button 
                variant={!notificationsOn ? 'contained' : 'outlined'} 
                size="small" 
                onClick={() => {
                  setNotificationsOn(false);
                  localStorage.setItem('notifications_enabled', 'false');
                  toast.success('Notifications disabled');
                }} 
                sx={{ 
                  flex: 1,
                  textTransform: 'none', 
                  borderRadius: 2, 
                  py: 0.75,
                  fontWeight: 600,
                  ...(!notificationsOn ? {
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    boxShadow: '0 4px 12px rgba(102, 126, 234, 0.3)',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #5568d3 0%, #66398d 100%)',
                    }
                  } : {
                    borderColor: '#e2e8f0',
                    color: '#718096',
                    '&:hover': {
                      borderColor: '#667eea',
                      color: '#667eea',
                      background: 'rgba(102, 126, 234, 0.05)'
                    }
                  })
                }}
              >
                Disable
              </Button>
            </Box>
          </Box>
        </Paper>
      </Box>
      </Box>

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
        <DialogTitle component="div" sx={{ 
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
                mt: 3,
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
                sx: { bgcolor: '#fff', px: 0.5, mr: 0.5 }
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
                sx: { bgcolor: '#fff', px: 0.5, mr: 0.5 }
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
                const res = await fetch('http://localhost:8000/api/profile/change_password.php', {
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

    </Box>
  );
};

export default StudentProfile;