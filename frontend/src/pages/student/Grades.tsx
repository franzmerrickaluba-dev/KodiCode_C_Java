import React, { useState, useEffect } from "react";
import {
  Container,
  Typography,
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
} from "@mui/material";
import { toast } from "react-toastify";

interface Grade {
  id: number;
  class_name: string;
  assignment_title: string;
  score: number;
  total_points: number;
  submitted_at: string;
}

const StudentGrades = () => {
  const [grades, setGrades] = useState<Grade[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchGrades();
  }, []);

  const fetchGrades = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to view grades");
        return;
      }

      const response = await fetch("http://localhost:8000/api/grades/student.php", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to fetch grades");
      }

      const data = await response.json();
      setGrades(data.grades || []);
    } catch (error) {
      console.error("Error fetching grades:", error);
      toast.error("Failed to load grades");
    } finally {
      setLoading(false);
    }
  };

  const calculateAverage = (grades: Grade[]) => {
    if (grades.length === 0) return 0;
    const total = grades.reduce((sum, grade) => sum + (grade.score / grade.total_points) * 100, 0);
    return (total / grades.length).toFixed(2);
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="80vh">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="lg">
      <Box sx={{ my: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Grades
        </Typography>
        <Paper sx={{ width: "100%", mb: 2 }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Class</TableCell>
                  <TableCell>Assignment</TableCell>
                  <TableCell>Score</TableCell>
                  <TableCell>Percentage</TableCell>
                  <TableCell>Submitted Date</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {grades.map((grade) => (
                  <TableRow key={grade.id}>
                    <TableCell>{grade.class_name}</TableCell>
                    <TableCell>{grade.assignment_title}</TableCell>
                    <TableCell>{`${grade.score}/${grade.total_points}`}</TableCell>
                    <TableCell>{`${((grade.score / grade.total_points) * 100).toFixed(2)}%`}</TableCell>
                    <TableCell>
                      {new Date(grade.submitted_at).toLocaleDateString()}
                    </TableCell>
                  </TableRow>
                ))}
                {grades.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} align="center">
                      No grades available
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
        {grades.length > 0 && (
          <Typography variant="h6" gutterBottom>
            Overall Average: {calculateAverage(grades)}%
          </Typography>
        )}
      </Box>
    </Container>
  );
};

export default StudentGrades; 