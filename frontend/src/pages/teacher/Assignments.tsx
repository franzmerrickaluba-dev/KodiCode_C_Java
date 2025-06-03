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

interface Assignment {
  id: number;
  class_id: number;
  class_name: string;
  title: string;
  description: string;
  due_date: string;
  submissions_count: number;
}

interface Class {
  id: number;
  class_name: string;
}

const TeacherAssignments = () => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [loading, setLoading] = useState(true);
  const [openDialog, setOpenDialog] = useState(false);
  const [newAssignment, setNewAssignment] = useState({
    class_id: "",
    title: "",
    description: "",
    due_date: "",
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to view assignments");
        return;
      }

      const [assignmentsResponse, classesResponse] = await Promise.all([
        fetch("http://localhost:8000/api/assignments/teacher.php", {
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

      if (!assignmentsResponse.ok || !classesResponse.ok) {
        throw new Error("Failed to fetch data");
      }

      const [assignmentsData, classesData] = await Promise.all([
        assignmentsResponse.json(),
        classesResponse.json(),
      ]);

      setAssignments(assignmentsData.assignments || []);
      setClasses(classesData.classes || []);
    } catch (error) {
      console.error("Error fetching data:", error);
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAssignment = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to create assignments");
        return;
      }

      const response = await fetch("http://localhost:8000/api/assignments/create.php", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newAssignment),
      });

      if (!response.ok) {
        throw new Error("Failed to create assignment");
      }

      toast.success("Assignment created successfully");
      setOpenDialog(false);
      setNewAssignment({ class_id: "", title: "", description: "", due_date: "" });
      fetchData();
    } catch (error) {
      console.error("Error creating assignment:", error);
      toast.error("Failed to create assignment");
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
            Assignments
          </Typography>
          <Button
            variant="contained"
            color="primary"
            onClick={() => setOpenDialog(true)}
          >
            Create Assignment
          </Button>
        </Box>

        <Paper sx={{ width: "100%", mb: 2 }}>
          <List>
            {assignments.map((assignment) => (
              <React.Fragment key={assignment.id}>
                <ListItem alignItems="flex-start">
                  <ListItemText
                    primary={
                      <Typography variant="h6" component="div">
                        {assignment.title}
                      </Typography>
                    }
                    secondary={
                      <>
                        <Typography component="span" variant="body2" color="textPrimary">
                          {assignment.description}
                        </Typography>
                        <br />
                        <Typography component="span" variant="body2" color="textSecondary">
                          Class: {assignment.class_name} | Due:{" "}
                          {new Date(assignment.due_date).toLocaleDateString()} |{" "}
                          Submissions: {assignment.submissions_count}
                        </Typography>
                      </>
                    }
                  />
                  <Button
                    variant="outlined"
                    color="primary"
                    onClick={() => {
                      // TODO: Navigate to assignment details page
                    }}
                  >
                    View Submissions
                  </Button>
                </ListItem>
                <Divider component="li" />
              </React.Fragment>
            ))}
            {assignments.length === 0 && (
              <ListItem>
                <ListItemText primary="No assignments available" />
              </ListItem>
            )}
          </List>
        </Paper>
      </Box>

      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create New Assignment</DialogTitle>
        <DialogContent>
          <FormControl fullWidth margin="dense">
            <InputLabel>Class</InputLabel>
            <Select
              value={newAssignment.class_id}
              label="Class"
              onChange={(e) => setNewAssignment({ ...newAssignment, class_id: e.target.value })}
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
            value={newAssignment.title}
            onChange={(e) => setNewAssignment({ ...newAssignment, title: e.target.value })}
          />
          <TextField
            margin="dense"
            label="Description"
            fullWidth
            multiline
            rows={4}
            value={newAssignment.description}
            onChange={(e) => setNewAssignment({ ...newAssignment, description: e.target.value })}
          />
          <TextField
            margin="dense"
            label="Due Date"
            type="datetime-local"
            fullWidth
            InputLabelProps={{ shrink: true }}
            value={newAssignment.due_date}
            onChange={(e) => setNewAssignment({ ...newAssignment, due_date: e.target.value })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button
            onClick={handleCreateAssignment}
            variant="contained"
            color="primary"
            disabled={
              !newAssignment.class_id ||
              !newAssignment.title ||
              !newAssignment.description ||
              !newAssignment.due_date
            }
          >
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default TeacherAssignments; 