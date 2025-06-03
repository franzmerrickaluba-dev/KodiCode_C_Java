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
  Divider,
  CircularProgress,
  Button,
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

const StudentClassroom = () => {
  const { classId } = useParams<{ classId: string }>();
  const [classDetails, setClassDetails] = useState<ClassDetails | null>(null);
  const [loading, setLoading] = useState(true);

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

  const handleDownload = (fileUrl: string, title: string) => {
    window.open(fileUrl, "_blank");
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
            <Typography variant="h6" gutterBottom>
              Class Materials
            </Typography>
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
                    <Button
                      variant="contained"
                      color="primary"
                      onClick={() => handleDownload(material.file_url, material.title)}
                    >
                      Download
                    </Button>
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
    </Container>
  );
};

export default StudentClassroom; 