import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  TextField,
  Button,
  Paper,
  Link,
  Alert,
  Checkbox,
  FormControlLabel,
  Stack,
} from '@mui/material';
import { toast } from 'react-toastify';

const Login = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [staySignedIn, setStaySignedIn] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      const { email, password } = formData;
      const response = await fetch('http://localhost:8000/api/auth/login.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();
      console.log('Login response:', data); // Debug log

      if (response.ok) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        toast.success('Login successful!');
        const role = (data?.user?.role || '').toLowerCase();
        if (role === 'admin') {
          navigate('/admin/dashboard');
        } else if (role === 'teacher') {
          navigate('/teacher/dashboard');
        } else {
          navigate('/student/dashboard');
        }
      } else {
        setError(data.message || 'Login failed');
        toast.error(data.message || 'Login failed');
      }
    } catch (err) {
      console.error('Login error:', err); // Debug log
      setError('An error occurred. Please try again.');
      toast.error('An error occurred. Please try again.');
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        width: '100vw',
        bgcolor: '#495072',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: "'Roboto Mono', monospace",
      }}
    >
      <Container maxWidth="xs" disableGutters>
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <Box
            component="div"
            sx={{
              height: '120px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              mb: 3,
              '& img': {
                height: '100%',
                width: 'auto',
                maxWidth: '300px',
                objectFit: 'contain',
                backgroundColor: 'transparent',
                display: 'block',
                mixBlendMode: 'darken'  // This will help preserve the white elements
              }
            }}
          >
            <img 
              src="/KCLogo.png" 
              alt="Kodi Code Logo"
            />
          </Box>
          <Typography
            component="h1"
            variant="h2"
            sx={{
              color: '#fff',
              fontWeight: 400,
              fontFamily: "'Roboto Mono', monospace",
              mb: 1,
              letterSpacing: 2,
              fontSize: { xs: '2.2rem', sm: '3rem' },
              mt: 2
            }}
          >
            Kodi Code.
          </Typography>
          <Typography
            component="h2"
            variant="h5"
            sx={{
              color: '#fff',
              fontFamily: "'Roboto Mono', monospace",
              mb: 3,
              fontSize: { xs: '1.1rem', sm: '1.5rem' },
            }}
          >
            Sign In
          </Typography>
          <Paper
            elevation={3}
            sx={{
              padding: 4,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              width: '100%',
              borderRadius: 2,
              boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
              fontFamily: "'Roboto Mono', monospace",
            }}
          >
            {error && (
              <Alert severity="error" sx={{ width: '100%', mb: 2 }}>
                {error}
              </Alert>
            )}
            <Box component="form" onSubmit={handleSubmit} sx={{ width: '100%' }}>
              <TextField
                margin="normal"
                required
                fullWidth
                id="email"
                label="ID Number or Email"
                name="email"
                autoComplete="email"
                autoFocus
                value={formData.email}
                onChange={handleChange}
                InputProps={{
                  sx: { fontFamily: "'Roboto Mono', monospace" },
                }}
                InputLabelProps={{
                  sx: { fontFamily: "'Roboto Mono', monospace" },
                }}
              />
              <TextField
                margin="normal"
                required
                fullWidth
                name="password"
                label="Password"
                type="password"
                id="password"
                autoComplete="current-password"
                value={formData.password}
                onChange={handleChange}
                InputProps={{
                  sx: { fontFamily: "'Roboto Mono', monospace" },
                }}
                InputLabelProps={{
                  sx: { fontFamily: "'Roboto Mono', monospace" },
                }}
              />
              <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mt: 1 }}>
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={staySignedIn}
                      onChange={e => setStaySignedIn(e.target.checked)}
                      sx={{ p: 0.5 }}
                    />
                  }
                  label={
                    <Typography variant="body2" sx={{ fontFamily: "'Roboto Mono', monospace", fontSize: 13 }}>
                      Stay signed in
                    </Typography>
                  }
                  sx={{ ml: 0 }}
                />
                <Link
                  component="button"
                  variant="body2"
                  sx={{
                    fontFamily: "'Roboto Mono', monospace",
                    fontSize: 13,
                    textDecoration: 'underline',
                    color: '#495072',
                  }}
                  onClick={() => navigate('/forgot-password')}
                >
                  Forgot Password?
                </Link>
              </Stack>
              <Button
                type="submit"
                fullWidth
                variant="contained"
                sx={{
                  mt: 2,
                  mb: 1,
                  bgcolor: '#495072',
                  color: '#fff',
                  fontFamily: "'Roboto Mono', monospace",
                  fontWeight: 700,
                  fontSize: 16,
                  textTransform: 'none',
                  '&:hover': {
                    bgcolor: '#3a3f5c',
                  },
                }}
              >
                Log In
              </Button>
              <Stack direction="row" justifyContent="space-between" sx={{ mt: 1 }}>
                <Link
                  component="button"
                  variant="body2"
                  sx={{
                    fontFamily: "'Roboto Mono', monospace",
                    fontSize: 13,
                    color: '#495072',
                  }}
                  onClick={() => navigate('/register-options')}
                >
                  Register
                </Link>
                <Link
                  component="button"
                  variant="body2"
                  sx={{
                    fontFamily: "'Roboto Mono', monospace",
                    fontSize: 13,
                    color: '#495072',
                  }}
                  onClick={() => window.open('/privacy-policy', '_blank')}
                >
                  Privacy Policy
                </Link>
                <Link
                  component="button"
                  variant="body2"
                  sx={{
                    fontFamily: "'Roboto Mono', monospace",
                    fontSize: 13,
                    color: '#495072',
                  }}
                  onClick={() => navigate('/help')}
                >
                  Need Help?
                </Link>
              </Stack>
            </Box>
          </Paper>
        </Box>
      </Container>
    </Box>
  );
};

export default Login;