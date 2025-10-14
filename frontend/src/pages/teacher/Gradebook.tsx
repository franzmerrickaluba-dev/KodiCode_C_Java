import React, { useEffect, useState } from 'react';
import { Box, FormControl, InputLabel, MenuItem, Select, SelectChangeEvent, Typography, Button } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import GradebookGrid from '../../components/GradebookGrid';

interface ClassItem {
  id: number;
  className: string;
  classCode: string;
}

const TeacherGradebook: React.FC = () => {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchClasses();
  }, []);

  const fetchClasses = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch('http://localhost:8000/api/classes/teacher.php', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setClasses(data.data);
        if (data.data?.length) setSelectedClassId(String(data.data[0].id));
      } else {
        toast.error(data.message || 'Failed to load classes');
      }
    } catch (e: any) {
      toast.error(e.message || 'Failed to load classes');
    }
  };

  const handleClassChange = (e: SelectChangeEvent<string>) => {
    setSelectedClassId(e.target.value as string);
  };

  return (
    <Box sx={{ display: 'flex', width: '100vw', height: '100vh', bgcolor: '#f7f7fa' }}>
      <Box sx={{ flex: 1, m: 2, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Button variant="outlined" onClick={() => navigate('/teacher/dashboard')}>Back to Dashboard</Button>
            <Typography variant="h5" sx={{ fontWeight: 700, color: '#232b3e' }}>Teacher Gradebook</Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
            <FormControl size="small" sx={{ minWidth: 260, bgcolor: '#fff' }}>
              <InputLabel id="class-select-label">Class</InputLabel>
              <Select labelId="class-select-label" value={selectedClassId} label="Class" onChange={handleClassChange}>
                {classes.map((c) => (
                  <MenuItem key={c.id} value={String(c.id)}>
                    {c.className} - {c.classCode}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
        </Box>

        {selectedClassId ? (
          <GradebookGrid classId={selectedClassId} />
        ) : (
          <Typography variant="body1" color="textSecondary">Select a class to view gradebook.</Typography>
        )}
      </Box>
    </Box>
  );
};

export default TeacherGradebook;
