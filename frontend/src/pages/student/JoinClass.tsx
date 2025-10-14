import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  TextField,
  Button,
  Paper,
  Alert,
  InputAdornment,
  CircularProgress,
} from '@mui/material';
import { 
  VpnKey as KeyIcon,
  School as SchoolIcon,
  ArrowBack as ArrowBackIcon
} from '@mui/icons-material';
import { toast } from 'react-toastify';

const JoinClass = () => {
  const navigate = useNavigate();
  const [classCode, setClassCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!classCode.trim()) {
      setError('Please enter a class code');
      return;
    }
    
    setLoading(true);
    try {
      const response = await fetch('http://localhost:8000/api/classes/join.php', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify({ classCode: classCode.trim().toUpperCase() }),
      });
      const data = await response.json();
      if (response.ok) {
        toast.success('Successfully joined the class!');
        navigate('/student/dashboard');
      } else {
        setError(data.message || 'Failed to join class');
      }
    } catch (err) {
      setError('An error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container component="main" maxWidth="sm">
      <Box
        sx={{
          marginTop: { xs: 4, sm: 8 },
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <Paper
          elevation={3}
          sx={{
            width: '100%',
            borderRadius: 2,
            overflow: 'hidden',
            boxShadow: '0 2px 12px rgba(0,0,0,0.08)'
          }}
        >
          {/* Header */}
          <Box sx={{ 
            p: 3, 
            bgcolor: '#232b3e',
            color: '#fff',
            textAlign: 'center'
          }}>
            <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
              <Box sx={{ 
                width: 64, 
                height: 64, 
                borderRadius: '50%', 
                bgcolor: 'rgba(255,255,255,0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <SchoolIcon sx={{ fontSize: 36 }} />
              </Box>
            </Box>
            <Typography component="h1" variant="h4" sx={{ fontFamily: 'monospace', fontWeight: 700, mb: 1 }}>
              Join a Class
            </Typography>
            <Typography variant="body2" sx={{ fontFamily: 'monospace', opacity: 0.9 }}>
              Enter the class code provided by your teacher
            </Typography>
          </Box>

          {/* Form Content */}
          <Box sx={{ p: 4 }}>
            {error && (
              <Alert 
                severity="error" 
                sx={{ 
                  mb: 3,
                  borderRadius: 2,
                  fontFamily: 'monospace'
                }}
                onClose={() => setError('')}
              >
                {error}
              </Alert>
            )}
            
            <Box component="form" onSubmit={handleSubmit}>
              <Box sx={{ mb: 3 }}>
                <Typography variant="body2" sx={{ mb: 1.5, fontWeight: 600, fontFamily: 'monospace', color: '#232b3e' }}>
                  🔑 Class Code
                </Typography>
                <TextField
                  required
                  fullWidth
                  id="classCode"
                  name="classCode"
                  placeholder="Enter 8-character code (e.g., ABC12345)"
                  value={classCode}
                  onChange={(e) => setClassCode(e.target.value.toUpperCase())}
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
                    '& .MuiOutlinedInput-root': {
                      bgcolor: '#f5f7fa',
                      '& fieldset': { borderColor: '#e0e0e0', borderWidth: 2 },
                      '&:hover fieldset': { borderColor: '#1976d2' },
                      '&.Mui-focused fieldset': { borderColor: '#1976d2' }
                    }
                  }}
                />
                <Typography variant="caption" sx={{ mt: 1, display: 'block', color: 'text.secondary', fontFamily: 'monospace' }}>
                  💡 Tip: Ask your teacher for the class code
                </Typography>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Button
                  type="submit"
                  fullWidth
                  variant="contained"
                  disabled={loading || !classCode.trim()}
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
                  {loading ? (
                    <CircularProgress size={24} sx={{ color: '#fff' }} />
                  ) : (
                    '✓ Join Class'
                  )}
                </Button>
                <Button
                  fullWidth
                  variant="outlined"
                  onClick={() => navigate('/student/dashboard')}
                  disabled={loading}
                  startIcon={<ArrowBackIcon />}
                  sx={{
                    py: 1.5,
                    fontFamily: 'monospace',
                    fontWeight: 600,
                    borderColor: '#e0e0e0',
                    color: '#232b3e',
                    '&:hover': { borderColor: '#232b3e', bgcolor: 'rgba(35, 43, 62, 0.04)' }
                  }}
                >
                  Back to Dashboard
                </Button>
              </Box>
            </Box>

            {/* Help Section */}
            <Box sx={{ 
              mt: 4, 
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
        </Paper>
      </Box>
    </Container>
  );
};

export default JoinClass; 