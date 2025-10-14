import React, { useState, useEffect } from "react";
import {
  Container,
  Typography,
  Box,
  Paper,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Avatar,
  Divider,
  CircularProgress,
  Tabs,
  Tab,
  TextField,
  InputAdornment,
} from "@mui/material";
import { toast } from "react-toastify";
interface Person {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  role: "teacher" | "student";
  class_name: string;
}

const StudentPeople = () => {
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(0);
  const [query, setQuery] = useState("");
  useEffect(() => {
    fetchPeople();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchPeople = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to view people");
        return;
      }

      const response = await fetch("http://localhost:8000/api/people/student.php", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to fetch people");
      }

      const data = await response.json();
      setPeople(data.people || []);
    } catch (error) {
      console.error("Error fetching people:", error);
      toast.error("Failed to load people");
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const filteredPeople = people
    .filter((person) => (activeTab === 0 ? person.role === "teacher" : person.role === "student"))
    .filter((p) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      const name = `${p.first_name} ${p.last_name}`.toLowerCase();
      const nameRev = `${p.last_name} ${p.first_name}`.toLowerCase();
      const email = (p.email || "").toLowerCase();
      const cls = (p.class_name || "").toLowerCase();
      const role = (p.role || "").toLowerCase();
      return (
        name.includes(q) ||
        nameRev.includes(q) ||
        email.includes(q) ||
        cls.includes(q) ||
        role.includes(q)
      );
    });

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
          People
        </Typography>

        <Paper sx={{ width: "100%", mb: 2 }}>
          <Tabs
            value={activeTab}
            onChange={handleTabChange}
            indicatorColor="primary"
            textColor="primary"
            centered
          >
            <Tab label="Teachers" />
            <Tab label="Students" />
          </Tabs>
          <Box sx={{ p: 2, pt: 1 }}>
            <TextField
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${activeTab === 0 ? "teachers" : "students"} by name, email, role, or class`}
              size="small"
              fullWidth
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">🔎</InputAdornment>
                )
              }}
            />
          </Box>

          <List>
            {filteredPeople.map((person) => (
              <React.Fragment key={`${person.role}-${person.id}`}>
                <ListItem alignItems="flex-start">
                  <ListItemAvatar>
                    <Avatar>
                      {person.first_name[0]}
                      {person.last_name[0]}
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={`${person.first_name} ${person.last_name}`}
                    secondary={
                      <>
                        <Typography component="span" variant="body2" color="textPrimary">
                          {person.email}
                        </Typography>
                        <br />
                        <Typography component="span" variant="body2" color="textSecondary">
                          Class: {person.class_name}
                        </Typography>
                      </>
                    }
                  />
                </ListItem>
                <Divider component="li" />
              </React.Fragment>
            ))}
            {filteredPeople.length === 0 && (
              <ListItem>
                <ListItemText
                  primary={`No ${activeTab === 0 ? "teachers" : "students"} available`}
                />
              </ListItem>
            )}
          </List>
        </Paper>
      </Box>
    </Container>
  );
};

export default StudentPeople; 