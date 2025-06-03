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
  CircularProgress,
} from "@mui/material";
import { toast } from "react-toastify";

interface CalendarEvent {
  id: number;
  title: string;
  description: string;
  event_type: "class" | "assignment";
  start_time: string;
  end_time: string;
  class_name: string;
}

const TeacherCalendar = () => {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        toast.error("Please log in to view calendar");
        return;
      }

      const response = await fetch("http://localhost:8000/api/calendar/teacher.php", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to fetch events");
      }

      const data = await response.json();
      setEvents(data.events || []);
    } catch (error) {
      console.error("Error fetching events:", error);
      toast.error("Failed to load calendar");
    } finally {
      setLoading(false);
    }
  };

  // Group events by date
  const groupedEvents = events.reduce((groups, event) => {
    const date = new Date(event.start_time).toLocaleDateString();
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(event);
    return groups;
  }, {} as Record<string, CalendarEvent[]>);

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
          Calendar
        </Typography>

        <Paper sx={{ width: "100%", mb: 2 }}>
          {Object.entries(groupedEvents).map(([date, dateEvents]) => (
            <React.Fragment key={date}>
              <Box sx={{ p: 2, bgcolor: "background.default" }}>
                <Typography variant="h6">{date}</Typography>
              </Box>
              <List>
                {dateEvents.map((event) => (
                  <React.Fragment key={event.id}>
                    <ListItem alignItems="flex-start">
                      <ListItemText
                        primary={
                          <Typography variant="subtitle1">
                            {event.title}
                            <Typography
                              component="span"
                              variant="body2"
                              color="textSecondary"
                              sx={{ ml: 1 }}
                            >
                              ({event.event_type})
                            </Typography>
                          </Typography>
                        }
                        secondary={
                          <>
                            <Typography component="span" variant="body2" color="textPrimary">
                              {event.description}
                            </Typography>
                            <br />
                            <Typography component="span" variant="body2" color="textSecondary">
                              Class: {event.class_name} | Time:{" "}
                              {new Date(event.start_time).toLocaleTimeString()} -{" "}
                              {new Date(event.end_time).toLocaleTimeString()}
                            </Typography>
                          </>
                        }
                      />
                    </ListItem>
                    <Divider component="li" />
                  </React.Fragment>
                ))}
              </List>
            </React.Fragment>
          ))}
          {events.length === 0 && (
            <Box sx={{ p: 2 }}>
              <Typography variant="body1" color="textSecondary">
                No events scheduled
              </Typography>
            </Box>
          )}
        </Paper>
      </Box>
    </Container>
  );
};

export default TeacherCalendar; 