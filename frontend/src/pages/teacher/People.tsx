import React, { useState, useEffect } from "react";
import {
  Container,
  Typography,
  Box,
  Paper,
  List,
  ListItem,
  ListItemText,
  Divider,
} from "@mui/material";
import { toast } from "react-toastify";

interface Student {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  class_name: string;
}

const TeacherPeople = () => {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to view students");
        return;
      }

      const response = await fetch("http://localhost:8000/api/people/teacher.php", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to fetch students");
      }

      const data = await response.json();
      setStudents(data.students || []);
    } catch (error) {
      console.error("Error fetching students:", error);
      toast.error("Failed to load students");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container maxWidth="md">
      <Box sx={{ my: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Students
        </Typography>
        <Paper sx={{ width: "100%", mb: 2 }}>
          <Box sx={{ p: 2 }}>
            <List>
              {students.map((student) => (
                <React.Fragment key={student.id}>
                  <ListItem>
                    <ListItemText
                      primary={`${student.first_name} ${student.last_name}`}
                      secondary={
                        <>
                          <Typography component="span" variant="body2" color="textPrimary">
                            {student.email}
                          </Typography>
                          <br />
                          <Typography component="span" variant="body2" color="textSecondary">
                            Class: {student.class_name}
                          </Typography>
                        </>
                      }
                    />
                  </ListItem>
                  <Divider />
                </React.Fragment>
              ))}
            </List>
          </Box>
        </Paper>
      </Box>
    </Container>
  );
};

export default TeacherPeople; 