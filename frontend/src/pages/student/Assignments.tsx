import React, { useState, useEffect } from "react";
import {
  Container,
  Typography,
  Box,
  Paper,
  Button,
  CircularProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  IconButton,
} from "@mui/material";
import { toast } from "react-toastify";
import { AttachFile, Delete } from "@mui/icons-material";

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
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error("Failed to fetch assignments");

      const data = await response.json();
      console.log("Fetched assignments:", data); // Optional debug
      setAssignments(data.assignments || []);
    } catch (error) {
      console.error("Error fetching assignments:", error);
      toast.error("Failed to load assignments");
    } finally {
      setLoading(false);
    }
  };

  const [submissionFiles, setSubmissionFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    const allowed: File[] = [];
    const rejected: string[] = [];
    files.forEach(f => {
      const name = f.name.toLowerCase();
      const byExt = name.endsWith('.txt');
      const byMime = (f.type === 'text/plain' || f.type === '');
      if (byExt || byMime) {
        allowed.push(f);
      } else {
        rejected.push(f.name);
      }
    });
    if (rejected.length) {
      toast.error(`Only .txt files are allowed. Rejected: ${rejected.join(', ')}`);
    }
    if (allowed.length) {
      setSubmissionFiles(prev => [...prev, ...allowed]);
    }
  };

  const removeFile = (index: number) => {
    setSubmissionFiles(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!selectedAssignment) return;
    if (!submission.trim() && submissionFiles.length === 0) {
      toast.error('Please provide an answer or attach files');
      return;
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to submit assignments");
        return;
      }

      const formData = new FormData();
      formData.append('type', 'submission');
      formData.append('assignmentId', selectedAssignment.id.toString());
      
      // Only add answer if provided
      if (submission.trim()) {
        formData.append('answer', submission);
      }
      
      // Add files if any
      submissionFiles.forEach((file, index) => {
        formData.append(`files[]`, file);
      });

      const response = await fetch("http://localhost:8000/api/create.php", {
        method: "POST",
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData,
      });

      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.message || "Failed to submit assignment");
      }

      // Update the assignment status in the UI
      setAssignments(prev => prev.map(assignment => 
        assignment.id === selectedAssignment.id
          ? { 
              ...assignment, 
              status: 'submitted',
              submission: {
                id: result.data.id,
                textAnswer: submission,
                attachments: result.data.attachments || [],
                submittedAt: new Date().toISOString()
              },
              grade: result.data.grade,
              feedback: result.data.feedback
            }
          : assignment
      ));

      toast.success("Assignment submitted successfully");
      if (result.data.grade) {
        toast.info(`Your grade: ${result.data.grade}/100`);
      }
      
      setOpenDialog(false);
      setSubmission("");
      setSubmissionFiles([]);
      await fetchAssignments(); // Refresh assignments
    } catch (error: any) {
      console.error("Error submitting assignment:", error);
      toast.error(error.message || "Failed to submit assignment");
    } finally {
      setSubmitting(false);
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

        {assignments.length === 0 ? (
          <Paper sx={{ width: "100%", mb: 2, p: 2 }}>
            <Typography>No assignments available</Typography>
          </Paper>
        ) : (
          assignments.map((assignment) => (
            <Paper key={assignment.id} sx={{ width: "100%", mb: 3, p: 2 }}>
              <Typography variant="h6">{assignment.title}</Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
                {assignment.description}
              </Typography>
              <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
                Class: {assignment.class_name} | Due:{" "}
                {new Date(assignment.due_date).toLocaleDateString()}
                {assignment.status === "graded" && <> | Grade: {assignment.grade}</>}
              </Typography>
              {assignment.feedback && (
                <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
                  Feedback: {assignment.feedback}
                </Typography>
              )}

              {assignment.status === "pending" ? (
                <Button
                  variant="contained"
                  color="primary"
                  onClick={() => {
                    setSelectedAssignment(assignment);
                    setOpenDialog(true);
                  }}
                >
                  Submit Assignment
                </Button>
              ) : (
                <Typography variant="body2" color="primary">
                  Status: {assignment.status}
                  {assignment.status === "graded" && ` (${assignment.grade}%)`}
                </Typography>
              )}
            </Paper>
          ))
        )}
      </Box>

      <Dialog 
        open={openDialog} 
        onClose={() => {
          setOpenDialog(false);
          setSubmission("");
          setSubmissionFiles([]);
        }}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Submit Assignment: {selectedAssignment?.title}</DialogTitle>
        <DialogContent>
          <Typography variant="subtitle1" sx={{ mb: 2 }}>
            {selectedAssignment?.description}
          </Typography>
          
          <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
            Due: {selectedAssignment && new Date(selectedAssignment.due_date).toLocaleString()}
          </Typography>

          <TextField
            autoFocus
            margin="dense"
            label="Your Answer"
            type="text"
            fullWidth
            multiline
            rows={6}
            value={submission}
            onChange={(e) => setSubmission(e.target.value)}
            sx={{ mb: 2 }}
          />

          <Box sx={{ mb: 2 }}>
            <input
              accept=".txt"
              style={{ display: 'none' }}
              id="assignment-file-upload"
              type="file"
              onChange={handleFileUpload}
              multiple
            />
            <label htmlFor="assignment-file-upload">
              <Button
                variant="outlined"
                component="span"
                startIcon={<AttachFile />}
                sx={{ mb: 1 }}
              >
                Add Files
              </Button>
            </label>
            <Typography variant="caption" color="textSecondary">
              Attachments must be .txt files only. If you upload a .txt file, its content will be used as your answer.
            </Typography>

            {submissionFiles.length > 0 && (
              <Box sx={{ mt: 1 }}>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  Attached Files:
                </Typography>
                {submissionFiles.map((file, index) => (
                  <Box 
                    key={index} 
                    sx={{ 
                      display: 'flex', 
                      alignItems: 'center',
                      mb: 0.5
                    }}
                  >
                    <Typography variant="body2" sx={{ flexGrow: 1 }}>
                      {file.name} ({(file.size / 1024).toFixed(1)} KB)
                    </Typography>
                    <IconButton 
                      size="small" 
                      onClick={() => removeFile(index)}
                      color="error"
                    >
                      <Delete fontSize="small" />
                    </IconButton>
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button 
            onClick={() => {
              setOpenDialog(false);
              setSubmission("");
              setSubmissionFiles([]);
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            color="primary"
            disabled={!submission.trim() && submissionFiles.length === 0}
            startIcon={submitting ? <CircularProgress size={20} color="inherit" /> : null}
          >
            {submitting ? 'Submitting...' : 'Submit Assignment'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default StudentAssignments;
