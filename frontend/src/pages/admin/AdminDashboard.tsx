import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  List,
  ListItem,
  ListItemText,
  CircularProgress,
  Tabs,
  Tab,
  Button,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Snackbar,
  Alert,
} from '@mui/material';

type Feedback = {
  message: string;
  user: string;
  date: string;
};

type User = {
  id: number;
  name: string;
  email: string;
  role: string;
};

const AdminDashboard = () => {
  const [tab, setTab] = useState(0);

  // Feedback state
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([]);
  const [loadingFeedback, setLoadingFeedback] = useState(true);

  // Users state
  const [users, setUsers] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [editForm, setEditForm] = useState({ name: '', email: '', role: '' });
  const [saving, setSaving] = useState(false);

  // Snackbar state
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  // Fetch feedbacks
  useEffect(() => {
    fetch('http://localhost:8000/api/feedback/getAll.php', { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        setFeedbacks(data.feedbacks || []);
        setLoadingFeedback(false);
      })
      .catch(() => setLoadingFeedback(false));
  }, []);

  // Fetch users
  useEffect(() => {
    fetch('http://localhost:8000/api/users/getAll.php', { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        setUsers(data.users || []);
        setLoadingUsers(false);
      })
      .catch(() => setLoadingUsers(false));
  }, []);

  // Handle edit user
  const handleEditClick = (user: User) => {
    setEditUser(user);
    setEditForm({ name: user.name, email: user.email, role: user.role });
  };

  const handleEditChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEditForm({ ...editForm, [e.target.name]: e.target.value });
  };

  const handleEditSave = () => {
    if (!editForm.name || !editForm.email || !editForm.role) {
      setSnackbar({ open: true, message: 'All fields are required.', severity: 'error' });
      return;
    }
    setSaving(true);
    fetch(`http://localhost:8000/api/users/update.php?id=${editUser?.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(editForm),
    })
      .then(res => res.json())
      .then((data) => {
        setUsers(users.map(u => (u.id === editUser?.id ? { ...u, ...editForm } : u)));
        setEditUser(null);
        setSnackbar({ open: true, message: data.message || 'User updated.', severity: 'success' });
      })
      .catch(() => setSnackbar({ open: true, message: 'Failed to update user.', severity: 'error' }))
      .finally(() => setSaving(false));
  };

  const handleDelete = (id: number) => {
    if (!window.confirm('Are you sure you want to delete this user?')) return;
    fetch(`http://localhost:8000/api/users/delete.php?id=${id}`, {
      method: 'DELETE',
      credentials: 'include',
    })
      .then(() => {
        setUsers(users.filter(u => u.id !== id));
        setSnackbar({ open: true, message: 'User deleted.', severity: 'success' });
      })
      .catch(() => setSnackbar({ open: true, message: 'Failed to delete user.', severity: 'error' }));
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: '#495072',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: "'Roboto Mono', monospace",
      }}
    >
      <Paper sx={{ p: 4, minWidth: 400, borderRadius: 2 }}>
        <Typography variant="h4" sx={{ mb: 2, fontFamily: "'Roboto Mono', monospace" }}>
          Admin Dashboard
        </Typography>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
          <Tab label="View Feedback" />
          <Tab label="Manage Users" />
        </Tabs>
        {tab === 0 && (
          <>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Feedback
            </Typography>
            {loadingFeedback ? (
              <CircularProgress />
            ) : (
              <List>
                {feedbacks.length === 0 ? (
                  <Typography>No feedback found.</Typography>
                ) : (
                  feedbacks.map((fb, idx) => (
                    <ListItem key={idx} divider>
                      <ListItemText
                        primary={fb.message || 'No message'}
                        secondary={`From: ${fb.user || 'Unknown'} | Date: ${fb.date || ''}`}
                      />
                    </ListItem>
                  ))
                )}
              </List>
            )}
          </>
        )}
        {tab === 1 && (
          <>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Manage Users
            </Typography>
            {loadingUsers ? (
              <CircularProgress />
            ) : (
              <List>
                {users.length === 0 ? (
                  <Typography>No users found.</Typography>
                ) : (
                  users.map((user) => (
                    <ListItem key={user.id} divider
                      secondaryAction={
                        <Stack direction="row" spacing={1}>
                          <Button size="small" variant="outlined" onClick={() => handleEditClick(user)}>
                            Edit
                          </Button>
                          <Button size="small" color="error" variant="outlined" onClick={() => handleDelete(user.id)}>
                            Delete
                          </Button>
                        </Stack>
                      }
                    >
                      <ListItemText
                        primary={`${user.name} (${user.role})`}
                        secondary={user.email}
                      />
                    </ListItem>
                  ))
                )}
              </List>
            )}
            <Dialog open={!!editUser} onClose={() => setEditUser(null)}>
              <DialogTitle>Edit User</DialogTitle>
              <DialogContent>
                <TextField
                  margin="dense"
                  label="Name"
                  name="name"
                  value={editForm.name}
                  onChange={handleEditChange}
                  fullWidth
                  disabled={saving}
                />
                <TextField
                  margin="dense"
                  label="Email"
                  name="email"
                  value={editForm.email}
                  onChange={handleEditChange}
                  fullWidth
                  disabled={saving}
                />
                <TextField
                  margin="dense"
                  label="Role"
                  name="role"
                  value={editForm.role}
                  onChange={handleEditChange}
                  fullWidth
                  disabled={saving}
                />
              </DialogContent>
              <DialogActions>
                <Button onClick={() => setEditUser(null)} disabled={saving}>Cancel</Button>
                <Button onClick={handleEditSave} variant="contained" disabled={saving}>
                  {saving ? <CircularProgress size={20} /> : 'Save'}
                </Button>
              </DialogActions>
            </Dialog>
          </>
        )}
      </Paper>
      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default AdminDashboard;