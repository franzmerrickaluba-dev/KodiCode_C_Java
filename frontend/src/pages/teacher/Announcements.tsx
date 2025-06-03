import React, { useState, useEffect } from "react";
import {
  Container,
  Typography,
  Box,
  Paper,
  List,
  ListItem,
  ListItemText,
  Button,
  Divider,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
} from "@mui/material";
import { toast } from "react-toastify";

interface Announcement {
  id: number;
  class_id: number;
  class_name: string;
  title: string;
  content: string;
  created_at: string;
}

interface Class {
  id: number;
  class_name: string;
}

const TeacherAnnouncements = () => {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [openDialog, setOpenDialog] = useState(false);
  const [newAnnouncement, setNewAnnouncement] = useState({
    class_id: "",
    title: "",
    content: "",
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to view announcements");
        return;
      }

      const [announcementsResponse, classesResponse] = await Promise.all([
        fetch("http://localhost:8000/api/announcements/teacher.php", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
        fetch("http://localhost:8000/api/classes/teacher.php", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }),
      ]);

      if (!announcementsResponse.ok || !classesResponse.ok) {
        throw new Error("Failed to fetch data");
      }

      const [announcementsData, classesData] = await Promise.all([
        announcementsResponse.json(),
        classesResponse.json(),
      ]);

      setAnnouncements(announcementsData.announcements || []);
      setClasses(classesData.classes || []);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAnnouncement = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to create announcements");
        return;
      }

      const response = await fetch("http://localhost:8000/api/announcements/create.php", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newAnnouncement),
      });

      if (!response.ok) {
        throw new Error("Failed to create announcement");
      }

      toast.success("Announcement created successfully");
      setOpenDialog(false);
      setNewAnnouncement({ class_id: "", title: "", content: "" });
      fetchData();
    } catch (error) {
      console.error("Error creating announcement:", error);
      toast.error("Failed to create announcement");
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="md">
      <Box sx={{ my: 4 }}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
          <Typography variant="h4" component="h1">
            Announcements
          </Typography>
          <Button
            variant="contained"
            color="primary"
            onClick={() => setOpenDialog(true)}
          >
            Create Announcement
          </Button>
        </Box>

        <Paper sx={{ width: "100%", mb: 2 }}>
          <List>
            {announcements.map((announcement) => (
              <React.Fragment key={announcement.id}>
                <ListItem alignItems="flex-start">
                  <ListItemText
                    primary={
                      <Typography variant="h6" component="div">
                        {announcement.title}
                      </Typography>
                    }
                    secondary={
                      <>
                        <Typography component="span" variant="body2" color="textPrimary">
                          {announcement.content}
                        </Typography>
                        <br />
                        <Typography component="span" variant="body2" color="textSecondary">
                          Class: {announcement.class_name} | Posted:{" "}
                          {new Date(announcement.created_at).toLocaleDateString()}
                        </Typography>
                      </>
                    }
                  />
                </ListItem>
                <Divider component="li" />
              </React.Fragment>
            ))}
            {announcements.length === 0 && (
              <ListItem>
                <ListItemText primary="No announcements available" />
              </ListItem>
            )}
          </List>
        </Paper>
      </Box>

      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create New Announcement</DialogTitle>
        <DialogContent>
          <FormControl fullWidth margin="dense">
            <InputLabel>Class</InputLabel>
            <Select
              value={newAnnouncement.class_id}
              label="Class"
              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, class_id: e.target.value })}
            >
              {classes.map((class_) => (
                <MenuItem key={class_.id} value={class_.id}>
                  {class_.class_name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            autoFocus
            margin="dense"
            label="Title"
            fullWidth
            value={newAnnouncement.title}
            onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })}
          />
          <TextField
            margin="dense"
            label="Content"
            fullWidth
            multiline
            rows={4}
            value={newAnnouncement.content}
            onChange={(e) => setNewAnnouncement({ ...newAnnouncement, content: e.target.value })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button
            onClick={handleSubmitAnnouncement}
            variant="contained"
            color="primary"
            disabled={!newAnnouncement.class_id || !newAnnouncement.title || !newAnnouncement.content}
          >
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default TeacherAnnouncements; 