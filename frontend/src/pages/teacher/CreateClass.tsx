import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Typography,
  Box,
  Paper,
  TextField,
  Button,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  InputAdornment,
} from '@mui/material';
import { 
  Close as CloseIcon, 
  School as SchoolIcon,
  Schedule as ScheduleIcon,
  Class as ClassIcon,
  Code as CodeIcon,
  Description as DescriptionIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import { toast } from 'react-toastify';

function generateClassCode(length = 8) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

interface CreateClassProps {
  open?: boolean;
  onClose?: () => void;
  onClassCreated?: () => void;
}

const CreateClass: React.FC<CreateClassProps> = ({ open, onClose, onClassCreated }) => {
  const navigate = useNavigate();
  const API = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8000';
  const [loading, setLoading] = useState(false);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  const [formData, setFormData] = useState({
    subject: '',
    section: '',
    schedule: '',
    edpCode: '',
    className: '',
    classCode: generateClassCode(),
    description: '',
  });
  const [errors, setErrors] = useState<{ edpCode?: string; classCode?: string }>({});
  
  // Determine if this is being used as a standalone page or modal
  // If no onClose prop is provided, it's a standalone page
  const isStandalonePage = onClose === undefined;
  
  // Debug: Log the mode
  console.log('CreateClass - isStandalonePage:', isStandalonePage, 'onClose:', onClose, 'open:', open);
  
  // For standalone page, always show as open
  const dialogOpen = isStandalonePage ? true : (open ?? false);
  
  // Handle close for standalone page
  const handleClose = () => {
    if (onClose) {
      onClose();
    } else {
      // Navigate back to teacher dashboard for standalone page
      navigate('/teacher/dashboard');
    }
  };

  // Handle window resize
  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const formEl = e.currentTarget as HTMLFormElement;
    if (!formEl.checkValidity()) {
      formEl.reportValidity();
      return;
    }
    setLoading(true);
    setErrors({});
    
    // Debug: Log what data we're sending
    const payload = {
      subject: formData.subject.trim(),
      section: formData.section.trim(),
      schedule: formData.schedule.trim(),
      edpCode: formData.edpCode.trim(),
      className: formData.className.trim(),
      classCode: formData.classCode.trim(),
      description: formData.description.trim(),
    };
    console.log('Creating class with data:', payload);
    
    try {
      const response = await fetch(`${API}/api/classes/create.php`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (response.ok) {
        toast.success(data.message || 'Class created successfully!');
        // Reset form
        setFormData({
          subject: '',
          section: '',
          schedule: '',
          edpCode: '',
          className: '',
          classCode: generateClassCode(),
          description: '',
        });
        // Call callback to refresh classes list
        if (onClassCreated) {
          onClassCreated();
        }
        // Close modal or navigate back
        handleClose();
      } else {
        if (response.status === 409) {
          const msg: string = data?.message || '';
          if (/edp code/i.test(msg)) {
            setErrors((prev) => ({ ...prev, edpCode: msg }));
          } else if (/class code/i.test(msg)) {
            setErrors((prev) => ({ ...prev, classCode: msg }));
          }
        }
        toast.error(data.message || 'Failed to create class');
      }
    } catch (error) {
      console.error('Error creating class:', error);
      toast.error('Failed to create class');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
    if (errors[name as keyof typeof errors]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  // Form content that can be reused in both modal and standalone layouts
  const formContent = (
    <form onSubmit={handleSubmit}>
      <Box sx={{ 
        display: 'flex', 
        flexDirection: 'column', 
        gap: { xs: 2, sm: 2.5, md: 3 },
        mt: 2
      }}>
        {/* First row - Subject and Section */}
        <Box sx={{ 
          display: 'flex', 
          flexDirection: { xs: 'column', sm: 'row' },
          gap: { xs: 1.5, sm: 2, md: 2.5 }
        }}>
          <TextField
            fullWidth
            label="Subject"
            name="subject"
            value={formData.subject}
            onChange={handleChange}
            required
            size={windowWidth < 600 ? 'small' : 'medium'}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SchoolIcon sx={{ color: '#1976d2' }} />
                </InputAdornment>
              ),
            }}
            sx={{
              '& .MuiInputLabel-root': { 
                color: '#232b3e', 
                fontWeight: 600,
                fontSize: '0.95rem'
              },
              '& .MuiInputLabel-root.Mui-focused': { color: '#1976d2', fontWeight: 600 },
              '& .MuiOutlinedInput-root': {
                '& fieldset': { borderColor: '#e0e0e0' },
                '&:hover fieldset': { borderColor: '#1976d2' },
                '&.Mui-focused fieldset': { borderColor: '#1976d2' }
              }
            }}
          />
          <TextField
            fullWidth
            label="Section"
            name="section"
            value={formData.section}
            onChange={handleChange}
            required
            size={windowWidth < 600 ? 'small' : 'medium'}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <ClassIcon sx={{ color: '#1976d2' }} />
                </InputAdornment>
              ),
            }}
            sx={{
              '& .MuiInputLabel-root': { 
                color: '#232b3e', 
                fontWeight: 600,
                fontSize: '0.95rem'
              },
              '& .MuiInputLabel-root.Mui-focused': { color: '#1976d2', fontWeight: 600 },
              '& .MuiOutlinedInput-root': {
                '& fieldset': { borderColor: '#e0e0e0' },
                '&:hover fieldset': { borderColor: '#1976d2' },
                '&.Mui-focused fieldset': { borderColor: '#1976d2' }
              }
            }}
          />
        </Box>

        {/* Second row - Schedule and EDP Code */}
        <Box sx={{ 
          display: 'flex', 
          flexDirection: { xs: 'column', sm: 'row' },
          gap: { xs: 1.5, sm: 2, md: 2.5 }
        }}>
          <TextField
            fullWidth
            label="Schedule"
            name="schedule"
            value={formData.schedule}
            onChange={handleChange}
            placeholder="e.g., MWF 9:00-10:30 AM"
            required
            size={windowWidth < 600 ? 'small' : 'medium'}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <ScheduleIcon sx={{ color: '#1976d2' }} />
                </InputAdornment>
              ),
            }}
            sx={{
              '& .MuiInputLabel-root': { 
                color: '#232b3e', 
                fontWeight: 600,
                fontSize: '0.95rem'
              },
              '& .MuiInputLabel-root.Mui-focused': { color: '#1976d2', fontWeight: 600 },
              '& .MuiOutlinedInput-root': {
                '& fieldset': { borderColor: '#e0e0e0' },
                '&:hover fieldset': { borderColor: '#1976d2' },
                '&.Mui-focused fieldset': { borderColor: '#1976d2' }
              }
            }}
          />
          <TextField
            fullWidth
            label="EDP Code"
            name="edpCode"
            value={formData.edpCode}
            onChange={handleChange}
            required
            error={Boolean(errors.edpCode)}
            helperText={errors.edpCode}
            size={windowWidth < 600 ? 'small' : 'medium'}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <CodeIcon sx={{ color: '#1976d2' }} />
                </InputAdornment>
              ),
            }}
            sx={{
              '& .MuiInputLabel-root': { 
                color: '#232b3e', 
                fontWeight: 600,
                fontSize: '0.95rem'
              },
              '& .MuiInputLabel-root.Mui-focused': { color: '#1976d2', fontWeight: 600 },
              '& .MuiOutlinedInput-root': {
                '& fieldset': { borderColor: '#e0e0e0' },
                '&:hover fieldset': { borderColor: '#1976d2' },
                '&.Mui-focused fieldset': { borderColor: '#1976d2' }
              }
            }}
          />
        </Box>

        {/* Third row - Class Name */}
        <TextField
          fullWidth
          label="Class Name"
          name="className"
          value={formData.className}
          onChange={handleChange}
          required
          size={windowWidth < 600 ? 'small' : 'medium'}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SchoolIcon sx={{ color: '#1976d2' }} />
              </InputAdornment>
            ),
          }}
          sx={{
            '& .MuiOutlinedInput-root': {
              '& fieldset': { borderColor: '#e0e0e0' },
              '&:hover fieldset': { borderColor: '#1976d2' },
              '&.Mui-focused fieldset': { borderColor: '#1976d2' }
            }
          }}
        />

        {/* Fourth row - Class Code */}
        <Box>
          <TextField
            fullWidth
            label="Class Code (Auto-generated)"
            name="classCode"
            value={formData.classCode}
            onChange={handleChange}
            required
            error={Boolean(errors.classCode)}
            helperText={errors.classCode}
            size={windowWidth < 600 ? 'small' : 'medium'}
            InputProps={{
              readOnly: true,
              startAdornment: (
                <InputAdornment position="start">
                  <CodeIcon sx={{ color: '#4caf50' }} />
                </InputAdornment>
              ),
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    onClick={() => setFormData({ ...formData, classCode: generateClassCode() })}
                    edge="end"
                    sx={{ color: '#1976d2' }}
                    title="Generate new code"
                  >
                    <RefreshIcon />
                  </IconButton>
                </InputAdornment>
              ),
            }}
            sx={{
              '& .MuiInputLabel-root': { color: '#232b3e', fontWeight: 600 },
              '& .MuiInputLabel-root.Mui-focused': { color: '#4caf50' },
              '& .MuiOutlinedInput-root': {
                bgcolor: '#f5f7fa',
                fontWeight: 600,
                fontFamily: 'monospace',
                fontSize: '1.1rem',
                '& fieldset': { borderColor: '#4caf50', borderWidth: 2 },
                '&:hover fieldset': { borderColor: '#4caf50' }
              }
            }}
          />
          <Typography variant="caption" sx={{ mt: 0.5, display: 'block', color: 'text.secondary', fontFamily: 'monospace' }}>
            🔒 Students will use this code to join your class
          </Typography>
        </Box>

        {/* Fifth row - Description */}
        <TextField
          fullWidth
          label="Description"
          name="description"
          value={formData.description}
          onChange={handleChange}
          multiline
          rows={4}
          placeholder="Add a description or additional notes for your class..."
          size={windowWidth < 600 ? 'small' : 'medium'}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start" sx={{ alignSelf: 'flex-start', mt: 1.5 }}>
                <DescriptionIcon sx={{ color: '#1976d2' }} />
              </InputAdornment>
            ),
          }}
          sx={{
            '& .MuiOutlinedInput-root': {
              '& fieldset': { borderColor: '#e0e0e0' },
              '&:hover fieldset': { borderColor: '#1976d2' },
              '&.Mui-focused fieldset': { borderColor: '#1976d2' }
            }
          }}
        />

        {/* Submit Button */}
        <Box sx={{ 
          display: 'flex', 
          justifyContent: isStandalonePage ? 'flex-start' : 'flex-end',
          gap: 2,
          mt: 2
        }}>
          {isStandalonePage && (
            <Button
              variant="outlined"
              onClick={handleClose}
              disabled={loading}
            >
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            variant="contained"
            disabled={loading}
            sx={{ 
              minWidth: 120,
              bgcolor: '#232b3e',
              fontFamily: 'monospace',
              fontWeight: 600,
              py: 1.5,
              '&:hover': { bgcolor: '#1a1f2e' },
              '&:disabled': { bgcolor: '#e0e0e0' }
            }}
          >
            {loading ? <CircularProgress size={24} sx={{ color: '#fff' }} /> : '✓ Create Class'}
          </Button>
        </Box>
      </Box>
    </form>
  );

  // Render as standalone page if no onClose prop provided
  if (isStandalonePage) {
    return (
      <Container maxWidth="md" sx={{ py: 4 }}>
        <Paper sx={{ borderRadius: 2, overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.08)' }}>
          {/* Header */}
          <Box sx={{ 
            p: 3, 
            bgcolor: '#232b3e',
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <SchoolIcon sx={{ fontSize: 32 }} />
              <Box>
                <Typography variant="h4" component="h1" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
                  Create New Class
                </Typography>
                <Typography variant="body2" sx={{ fontFamily: 'monospace', opacity: 0.9 }}>
                  Set up a new class for your students
                </Typography>
              </Box>
            </Box>
            <Button
              variant="outlined"
              onClick={handleClose}
              sx={{ 
                color: '#fff',
                borderColor: 'rgba(255,255,255,0.3)',
                fontFamily: 'monospace',
                '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,0.1)' }
              }}
            >
              ← Back
            </Button>
          </Box>
          <Box sx={{ p: 4 }}>
            {formContent}
          </Box>
        </Paper>
      </Container>
    );
  }

  // Render as modal dialog
  return (
    <Dialog 
      open={dialogOpen} 
      onClose={handleClose}
      maxWidth="md"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 2,
          maxHeight: '90vh'
        }
      }}
    >
      <DialogTitle sx={{ 
        bgcolor: '#232b3e',
        color: '#fff',
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center',
        p: 3
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <SchoolIcon sx={{ fontSize: 28 }} />
          <Box>
            <Typography variant="h5" component="h2" sx={{ fontFamily: 'monospace', fontWeight: 700 }}>
              Create New Class
            </Typography>
            <Typography variant="caption" sx={{ fontFamily: 'monospace', opacity: 0.9 }}>
              Fill in the details below
            </Typography>
          </Box>
        </Box>
        <IconButton 
          onClick={handleClose}
          size="small"
          sx={{ color: 'rgba(255,255,255,0.7)', '&:hover': { color: '#fff', bgcolor: 'rgba(255,255,255,0.1)' } }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: 6, pb: 3, px: 3 }}>
        {formContent}
      </DialogContent>
    </Dialog>
  );
};

export default CreateClass;
