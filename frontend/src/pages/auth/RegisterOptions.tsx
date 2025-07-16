import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Button, Divider } from '@mui/material';

const RegisterOptions = () => {
  const navigate = useNavigate();

  return (
    <Box
      sx={{
        minHeight: '100vh',
        minWidth: '100vw',
        background: '#3a4261',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <Typography
        variant="h4"
        sx={{
          color: '#fff',
          mb: 6,
          fontFamily: 'monospace',
          fontWeight: 'bold',
          letterSpacing: 1,
        }}
      >
        Sign Up as Following Option
      </Typography>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          mb: 4,
        }}
      >
        <Button
          variant="contained"
          sx={{
            background: '#fff',
            color: '#3a4261',
            fontWeight: 'bold',
            fontSize: 22,
            px: 5,
            py: 2,
            boxShadow: 'none',
            borderRadius: 2,
            fontFamily: 'monospace',
            '&:hover': { background: '#e0e0e0' },
          }}
          onClick={() => navigate('/register/student')}
        >
          Student
        </Button>
        <Divider orientation="vertical" flexItem sx={{ bgcolor: '#fff', width: 2, mx: 2 }} />
        <Button
          variant="contained"
          sx={{
            background: '#fff',
            color: '#3a4261',
            fontWeight: 'bold',
            fontSize: 22,
            px: 5,
            py: 2,
            boxShadow: 'none',
            borderRadius: 2,
            fontFamily: 'monospace',
            '&:hover': { background: '#e0e0e0' },
          }}
          onClick={() => navigate('/register/teacher')}
        >
          Teacher
        </Button>
      </Box>
      <Typography
        sx={{
          color: '#fff',
          fontFamily: 'monospace',
          fontSize: 13,
          mt: 6,
          letterSpacing: 1,
        }}
      >
        Already Have an Account?{' '}
        <Button
          variant="text"
          sx={{
            color: '#bfc8e2',
            textTransform: 'none',
            fontFamily: 'monospace',
            fontSize: 13,
            p: 0,
            minWidth: 0,
          }}
          onClick={() => navigate('/')}
        >
          Sign In Instead
        </Button>
      </Typography>
    </Box>
  );
};

export default RegisterOptions;