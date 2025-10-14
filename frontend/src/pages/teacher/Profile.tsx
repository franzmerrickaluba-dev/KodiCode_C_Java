import React, { useState, useEffect } from "react";

import {
  Container,
  Typography,
  Box,
  Paper,
  TextField,
  Button,
  CircularProgress,
  Avatar,
  Stack,
  InputAdornment,
} from "@mui/material";
import { toast } from "react-toastify";
import { Person as PersonIcon, Email as EmailIcon, Save as SaveIcon, ArrowBack as ArrowBackIcon } from "@mui/icons-material";
import { useNavigate } from 'react-router-dom';

interface TeacherProfileData {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
}

const TeacherProfile = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<TeacherProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editedProfile, setEditedProfile] = useState<TeacherProfileData | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to view profile");
        return;
      }

      const response = await fetch("/api/teachers/profile.php", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to fetch profile");
      }

      const data = await response.json();
      setProfile(data);
      setEditedProfile(data);
    } catch (error) {
      console.error("Error fetching profile:", error);
      toast.error("Failed to load profile");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to update profile");
        return;
      }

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
      const response = await fetch("/api/teachers/profile.php", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ firstName, lastName, email }),
      });

      if (!response.ok) {
        const raw = await response.text();
        let data: any = {}; try { data = raw ? JSON.parse(raw) : {}; } catch { data = { message: raw || 'Invalid JSON' }; }
        toast.error(data.message || "Failed to update profile");
        return;
      }

      const data = await response.json();
      if (typeof data.affected === 'number' && data.affected === 0) {
        toast.info(data.message || 'No changes');
      } else {
        toast.success(data.message || "Profile updated successfully");
      }
      // update localStorage.user to reflect immediately
      try {
        const current = JSON.parse(localStorage.getItem('user') || '{}');
        const p = data.profile || { firstName, lastName, email };
        localStorage.setItem('user', JSON.stringify({ ...current, firstName: p.firstName, lastName: p.lastName, email: p.email }));
      } catch {}
      setEditing(false);
      if (data.profile) { setProfile(data.profile); setEditedProfile(data.profile); } else { fetchProfile(); }
    } catch (error) {
      console.error("Error updating profile:", error);
      toast.error("Failed to update profile");
    } finally {
      setSaving(false);
    }
  };
  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
        <CircularProgress />
      </Box>
    );
  }

  if (!profile) {
    return (
      <Container maxWidth="md">
        <Box sx={{ my: 4 }}>
          <Typography variant="h5" color="error">Profile not found</Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="md">
      <Box sx={{ my: 4 }}>
        <Box sx={{ display:'flex', alignItems:'center', justifyContent:'space-between', gap:2 }}>
          <Typography variant="h4" component="h1" gutterBottom sx={{ m: 0 }}>
            Profile
          </Typography>
          <Button variant="outlined" size="small" startIcon={<ArrowBackIcon />} onClick={() => navigate('/teacher/dashboard')}>
            Back to Dashboard
          </Button>
        </Box>

        <Paper sx={{ p: 3 }}>
          <Stack spacing={3}>
            <Box display="flex" justifyContent="center">
              <Avatar sx={{ width: 100, height: 100, fontSize: '2rem', bgcolor: 'primary.main' }}>
                {profile.firstName?.[0]}
                {profile.lastName?.[0]}
              </Avatar>
            </Box>

            <Box display="flex" gap={3} flexWrap="wrap">
              <TextField
                fullWidth
                label="First Name"
                value={editing ? editedProfile?.firstName : profile.firstName}
                onChange={(e) => setEditedProfile({ ...editedProfile!, firstName: e.target.value })}
                disabled={!editing}
                sx={{ flex: { xs: '1 1 100%', md: '1 1 calc(50% - 12px)' } }}
                InputProps={{ startAdornment: (
                  <InputAdornment position="start">
                    <PersonIcon sx={{ color: '#667eea' }} />
                  </InputAdornment>
                )}}
              />
              <TextField
                fullWidth
                label="Last Name"
                value={editing ? editedProfile?.lastName : profile.lastName}
                onChange={(e) => setEditedProfile({ ...editedProfile!, lastName: e.target.value })}
                disabled={!editing}
                sx={{ flex: { xs: '1 1 100%', md: '1 1 calc(50% - 12px)' } }}
                InputProps={{ startAdornment: (
                  <InputAdornment position="start">
                    <PersonIcon sx={{ color: '#667eea' }} />
                  </InputAdornment>
                )}}
              />
            </Box>

            <Box display="flex" gap={3} flexWrap="wrap">
              <TextField
                fullWidth
                label="Email"
                value={editing ? editedProfile?.email : profile.email}
                onChange={(e) => setEditedProfile({ ...editedProfile!, email: e.target.value })}
                disabled={!editing}
                sx={{ flex: { xs: '1 1 100%', md: '1 1 calc(50% - 12px)' } }}
                InputProps={{ startAdornment: (
                  <InputAdornment position="start">
                    <EmailIcon sx={{ color: '#667eea' }} />
                  </InputAdornment>
                )}}
              />
            </Box>

            <Box display="flex" justifyContent="flex-end" gap={2}>
              {editing ? (
                <>
                  <Button variant="outlined" onClick={() => { setEditing(false); setEditedProfile(profile); }}>Cancel</Button>
                  <Button variant="contained" color="primary" onClick={handleSave} disabled={saving} startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon sx={{ fontSize: 18 }} /> }>
                    {saving ? 'Saving...' : 'Save Changes'}
                  </Button>
                </>
              ) : (
                <Button variant="contained" color="primary" onClick={() => setEditing(true)}>
                  Edit Profile
                </Button>
              )}
            </Box>
          </Stack>
        </Paper>
      </Box>
    </Container>
  );
};

export default TeacherProfile;