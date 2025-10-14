import React, { useState, useEffect } from "react";
import {
  Container,
  Typography,
  Box,
  Paper,
  Divider,
  TextField,
  InputAdornment,
} from "@mui/material";
import { toast } from "react-toastify";
import { useParams } from "react-router-dom";

interface Student {
  id: number;
  first_name: string;
  last_name: string;
}

interface Teacher {
  id: number;
  first_name: string;
  last_name: string;
}

interface ClassInfo {
  class_name: string;
  class_code: string;
  schedule: string;
  section: string;
  teacher: Teacher;
  students: Student[];
}

const TeacherPeople = () => {
  const { classId } = useParams<{ classId: string }>();
  const [classInfo, setClassInfo] = useState<ClassInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");


  useEffect(() => {
    fetchPeople();
    // eslint-disable-next-line
  }, [classId]);

  const fetchPeople = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to view people");
        return;
      }
      const response = await fetch(`http://localhost:8000/api/people/class.php?class_id=${classId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok) throw new Error("Failed to fetch people");
      const data = await response.json();
      setClassInfo(data.classInfo);
    } catch (error) {
      toast.error("Failed to load people");
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <Typography>Loading...</Typography>;
  if (!classInfo) return <Typography>No class info found.</Typography>;

  const filteredStudents = (classInfo.students || []).filter((s) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const name = `${s.first_name} ${s.last_name}`.toLowerCase();
    const nameRev = `${s.last_name} ${s.first_name}`.toLowerCase();
    return name.includes(q) || nameRev.includes(q);
  });

  return (
    <Container maxWidth="md">
      <Box sx={{ my: 4 }}>
        {/* Class Info */}
        <Paper
          sx={{
            bgcolor: "#f8bcbc",
            p: 2,
            mb: 2,
            borderRadius: 3,
            boxShadow: 2,
            display: "flex",
            flexDirection: "column",
            gap: 1,
          }}
        >
          <Typography variant="h6" sx={{ fontFamily: "monospace", fontWeight: "bold" }}>
            {classInfo.class_name} - {classInfo.class_code}
          </Typography>
          <Typography variant="body2" sx={{ fontFamily: "monospace" }}>
            {classInfo.schedule}
          </Typography>
          <Typography variant="body2" sx={{ fontFamily: "monospace" }}>
            {classInfo.section}
          </Typography>
        </Paper>
        {/* Teacher */}
        <Paper sx={{ mb: 2, borderRadius: 3, boxShadow: 2 }}>
          <Box sx={{ p: 2 }}>
            <Typography sx={{ fontFamily: "monospace", fontWeight: "bold" }}>
              Teacher (Subject Handler)
            </Typography>
            <Typography
              sx={{
                fontFamily: "monospace",
                fontWeight: "bold",
                fontSize: "1.1rem",
                mt: 1,
              }}
            >
              {classInfo.teacher.last_name}, {classInfo.teacher.first_name}
            </Typography>
          </Box>
        </Paper>
        {/* Students */}
        <Paper sx={{ borderRadius: 3, boxShadow: 2 }}>
          <Box sx={{ p: 2 }}>
            <Typography sx={{ fontFamily: "monospace", fontWeight: "bold" }}>Students</Typography>
            <Box sx={{ mt: 1.5 }}>
              <TextField
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search students by name"
                size="small"
                fullWidth
                InputProps={{ startAdornment: <InputAdornment position="start">🔎</InputAdornment> }}
              />
            </Box>
            <Box sx={{ mt: 2, display: "flex", flexDirection: "column", gap: 1 }}>
              {filteredStudents.length === 0 ? (
                <Typography sx={{ fontFamily: "monospace" }}>No students joined.</Typography>
              ) : (
                filteredStudents.map((student) => (
                  <Typography key={student.id} sx={{ fontFamily: "monospace" }}>
                    {student.last_name}, {student.first_name}
                  </Typography>
                ))
              )}
            </Box>
          </Box>
        </Paper>
      </Box>
    </Container>
  );
}

export default TeacherPeople;