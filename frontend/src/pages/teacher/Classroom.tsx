import React, { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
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
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import { toast } from "react-toastify";

interface ClassDetails {
  id: number;
  class_name: string;
  class_code: string;
  description: string;
  materials: Material[];
}

interface Material {
  id: number;
  title: string;
  description: string;
  file_url: string;
  uploaded_at: string;
}

const TeacherClassroom = () => {
  const { classId } = useParams<{ classId: string }>();
  const [classDetails, setClassDetails] = useState<ClassDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [openDialog, setOpenDialog] = useState(false);
  const [newMaterial, setNewMaterial] = useState({
    title: "",
    description: "",
    file: null as File | null,
  });

  useEffect(() => {
    if (classId) {
      fetchClassDetails();
    }
  }, [classId]);

  const fetchClassDetails = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to view class details");
        return;
      }

      const response = await fetch(`http://localhost:8000/api/classes/${classId}/details.php`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to fetch class details");
      }

      const data = await response.json();
      setClassDetails(data);
    } catch (error) {
      console.error("Error fetching class details:", error);
      toast.error("Failed to load class details");
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      setNewMaterial({ ...newMaterial, file: event.target.files[0] });
    }
  };

  const handleSubmitMaterial = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to add materials");
        return;
      }

      const formData = new FormData();
      formData.append("title", newMaterial.title);
      formData.append("description", newMaterial.description);
      if (newMaterial.file) {
        formData.append("file", newMaterial.file);
      }

      const response = await fetch(`http://localhost:8000/api/classes/${classId}/materials.php`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Failed to add material");
      }

      toast.success("Material added successfully");
      setOpenDialog(false);
      setNewMaterial({ title: "", description: "", file: null });
      fetchClassDetails();
    } catch (error) {
      console.error("Error adding material:", error);
      toast.error("Failed to add material");
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
        <CircularProgress />
      </Box>
    );
  }

  if (!classDetails) {
    return (
      <Container maxWidth="md">
        <Box sx={{ my: 4 }}>
          <Typography variant="h5" color="error">
            Class not found
          </Typography>
        </Box>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg">
      <Box sx={{ my: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          {classDetails.class_name}
        </Typography>
        <Typography variant="subtitle1" color="textSecondary" gutterBottom>
          Class Code: {classDetails.class_code}
        </Typography>
        <Typography variant="body1" paragraph>
          {classDetails.description}
        </Typography>

        <Box sx={{ mt: 2 }}>
          <Paper sx={{ p: 2 }}>
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
              <Typography variant="h6">Class Materials</Typography>
              <Button
                variant="contained"
                color="primary"
                onClick={() => setOpenDialog(true)}
              >
                Add Material
              </Button>
            </Box>
            <List>
              {classDetails.materials.map((material) => (
                <React.Fragment key={material.id}>
                  <ListItem>
                    <ListItemText
                      primary={material.title}
                      secondary={
                        <>
                          <Typography component="span" variant="body2" color="textPrimary">
                            {material.description}
                          </Typography>
                          <br />
                          <Typography component="span" variant="body2" color="textSecondary">
                            Uploaded: {new Date(material.uploaded_at).toLocaleDateString()}
                          </Typography>
                        </>
                      }
                    />
                  </ListItem>
                  <Divider />
                </React.Fragment>
              ))}
              {classDetails.materials.length === 0 && (
                <ListItem>
                  <ListItemText primary="No materials available" />
                </ListItem>
              )}
            </List>
          </Paper>
        </Box>
      </Box>

      <Dialog open={openDialog} onClose={() => setOpenDialog(false)}>
        <DialogTitle>Add New Material</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Title"
            fullWidth
            value={newMaterial.title}
            onChange={(e) => setNewMaterial({ ...newMaterial, title: e.target.value })}
          />
          <TextField
            margin="dense"
            label="Description"
            fullWidth
            multiline
            rows={4}
            value={newMaterial.description}
            onChange={(e) => setNewMaterial({ ...newMaterial, description: e.target.value })}
          />
          <Button
            variant="contained"
            component="label"
            fullWidth
            sx={{ mt: 2 }}
          >
            Upload File
            <input
              type="file"
              hidden
              onChange={handleFileChange}
            />
          </Button>
          {newMaterial.file && (
            <Typography variant="body2" sx={{ mt: 1 }}>
              Selected file: {newMaterial.file.name}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button onClick={handleSubmitMaterial} variant="contained" color="primary">
            Add Material
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default TeacherClassroom; 