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
} from "@mui/material";
import { toast } from "react-toastify";

interface TeacherProfile {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  department: string;
  bio: string;
}

const TeacherProfile = () => {
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editedProfile, setEditedProfile] = useState<TeacherProfile | null>(null);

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

      const response = await fetch("http://localhost:8000/api/profile/teacher.php", {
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

      const response = await fetch("http://localhost:8000/api/profile/update.php", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editedProfile),
      });

      if (!response.ok) {
        throw new Error("Failed to update profile");
      }

      toast.success("Profile updated successfully");
      setEditing(false);
      fetchProfile();
    } catch (error) {
      console.error("Error updating profile:", error);
      toast.error("Failed to update profile");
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
          <Typography variant="h5" color="error">
            Profile not found
          </Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="md">
      <Box sx={{ my: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Profile
        </Typography>

        <Paper sx={{ p: 3 }}>
          <Stack spacing={3}>
            <Box display="flex" justifyContent="center">
              <Avatar
                sx={{
                  width: 100,
                  height: 100,
                  fontSize: "2rem",
                  bgcolor: "primary.main",
                }}
              >
                {profile.first_name[0]}
                {profile.last_name[0]}
              </Avatar>
            </Box>

            <Box display="flex" gap={3} flexWrap="wrap">
              <TextField
                fullWidth
                label="First Name"
                value={editing ? editedProfile?.first_name : profile.first_name}
                onChange={(e) =>
                  setEditedProfile({ ...editedProfile!, first_name: e.target.value })
                }
                disabled={!editing}
                sx={{ flex: { xs: '1 1 100%', md: '1 1 calc(50% - 12px)' } }}
              />
              <TextField
                fullWidth
                label="Last Name"
                value={editing ? editedProfile?.last_name : profile.last_name}
                onChange={(e) =>
                  setEditedProfile({ ...editedProfile!, last_name: e.target.value })
                }
                disabled={!editing}
                sx={{ flex: { xs: '1 1 100%', md: '1 1 calc(50% - 12px)' } }}
              />
            </Box>

            <Box display="flex" gap={3} flexWrap="wrap">
              <TextField
                fullWidth
                label="Email"
                value={editing ? editedProfile?.email : profile.email}
                onChange={(e) =>
                  setEditedProfile({ ...editedProfile!, email: e.target.value })
                }
                disabled={!editing}
                sx={{ flex: { xs: '1 1 100%', md: '1 1 calc(50% - 12px)' } }}
              />
              <TextField
                fullWidth
                label="Phone"
                value={editing ? editedProfile?.phone : profile.phone}
                onChange={(e) =>
                  setEditedProfile({ ...editedProfile!, phone: e.target.value })
                }
                disabled={!editing}
                sx={{ flex: { xs: '1 1 100%', md: '1 1 calc(50% - 12px)' } }}
              />
            </Box>

            <TextField
              fullWidth
              label="Department"
              value={editing ? editedProfile?.department : profile.department}
              onChange={(e) =>
                setEditedProfile({ ...editedProfile!, department: e.target.value })
              }
              disabled={!editing}
            />

            <TextField
              fullWidth
              label="Bio"
              multiline
              rows={4}
              value={editing ? editedProfile?.bio : profile.bio}
              onChange={(e) =>
                setEditedProfile({ ...editedProfile!, bio: e.target.value })
              }
              disabled={!editing}
            />

            <Box display="flex" justifyContent="flex-end" gap={2}>
              {editing ? (
                <>
                  <Button
                    variant="outlined"
                    onClick={() => {
                      setEditing(false);
                      setEditedProfile(profile);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button variant="contained" color="primary" onClick={handleSave}>
                    Save Changes
                  </Button>
                </>
              ) : (
                <Button
                  variant="contained"
                  color="primary"
                  onClick={() => setEditing(true)}
                >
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