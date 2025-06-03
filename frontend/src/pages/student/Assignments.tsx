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
} from "@mui/material";
import { toast } from "react-toastify";

interface Assignment {
  id: number;
  class_id: number;
  class_name: string;
  title: string;
  description: string;
  due_date: string;
  status: "pending" | "submitted" | "graded";
  grade?: number;
  feedback?: string;
}

const StudentAssignments = () => {
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [submission, setSubmission] = useState("");

  useEffect(() => {
    fetchAssignments();
  }, []);

  const fetchAssignments = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to view assignments");
        return;
      }

      const response = await fetch("http://localhost:8000/api/assignments/student.php", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to fetch assignments");
      }

      const data = await response.json();
      setAssignments(data.assignments || []);
    } catch (error) {
      console.error("Error fetching assignments:", error);
      toast.error("Failed to load assignments");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedAssignment) return;

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to submit assignments");
        return;
      }

      const response = await fetch("http://localhost:8000/api/assignments/submit.php", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          assignment_id: selectedAssignment.id,
          submission: submission,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to submit assignment");
      }

      toast.success("Assignment submitted successfully");
      setOpenDialog(false);
      setSubmission("");
      fetchAssignments();
    } catch (error) {
      console.error("Error submitting assignment:", error);
      toast.error("Failed to submit assignment");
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
        <Typography variant="h4" component="h1" gutterBottom>
          Assignments
        </Typography>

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
                          {new Date(assignment.due_date).toLocaleDateString()}
                          {assignment.status === "graded" && (
                            <> | Grade: {assignment.grade}</>
                          )}
                        </Typography>
                        {assignment.feedback && (
                          <Typography component="span" variant="body2" color="textSecondary" display="block">
                            Feedback: {assignment.feedback}
                          </Typography>
                        )}
                      </>
                    }
                  />
                  {assignment.status === "pending" && (
                    <Button
                      variant="contained"
                      color="primary"
                      onClick={() => {
                        setSelectedAssignment(assignment);
                        setOpenDialog(true);
                      }}
                    >
                      Submit
                    </Button>
                  )}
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
        <DialogTitle>Submit Assignment</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="Your Submission"
            fullWidth
            multiline
            rows={4}
            value={submission}
            onChange={(e) => setSubmission(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDialog(false)}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            color="primary"
            disabled={!submission.trim()}
          >
            Submit
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default StudentAssignments; 