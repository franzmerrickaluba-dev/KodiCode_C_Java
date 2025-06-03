import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  Button,
  Paper,
  Stack,
} from '@mui/material';
import SchoolIcon from '@mui/icons-material/School';
import PersonIcon from '@mui/icons-material/Person';

const RegisterOptions = () => {
  const navigate = useNavigate();

  return (
    <Container component="main" maxWidth="xs">
      <Box
        sx={{
          marginTop: 8,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <Paper
          elevation={3}
          sx={{
            padding: 4,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            width: '100%',
          }}
        >
          <Typography component="h1" variant="h5" sx={{ mb: 4 }}>
            Choose Your Role
          </Typography>
          <Stack spacing={3} width="100%">
            <Button
              fullWidth
              variant="contained"
              size="large"
              startIcon={<PersonIcon />}
              onClick={() => navigate('/register/student')}
              sx={{ py: 2 }}
            >
              Register as Student
            </Button>
            <Button
              fullWidth
              variant="contained"
              size="large"
              startIcon={<SchoolIcon />}
              onClick={() => navigate('/register/teacher')}
              sx={{ py: 2 }}
            >
              Register as Teacher
            </Button>
          </Stack>
          <Box sx={{ mt: 3, textAlign: 'center' }}>
            <Button
              variant="text"
              onClick={() => navigate('/')}
            >
              Back to Login
            </Button>
          </Box>
        </Paper>
      </Box>
    </Container>
  );
};

export default RegisterOptions; 