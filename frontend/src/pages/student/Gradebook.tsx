import React from 'react';
import { Box, Typography, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, CircularProgress, Button, Chip, Card, CardContent } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AssignmentIcon from '@mui/icons-material/Assignment';
import GradeIcon from '@mui/icons-material/Grade';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';

interface Assignment {
  id: number;
  className: string;
  title: string;
  grade?: number;
  status: 'pending' | 'submitted' | 'graded';
  feedback?: string;
  maxPoints?: number | null;
}

const Gradebook: React.FC = () => {
  const [assignments, setAssignments] = React.useState<Assignment[]>([]);
  const [loading, setLoading] = React.useState(true);
  const navigate = useNavigate();

  React.useEffect(() => {
    const fetchAssignments = async () => {
      const token = localStorage.getItem('token');
      if (!token) return;
      const response = await fetch('http://localhost:8000/api/assignments/student.php', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();
      const rawAssignments: any[] = Array.isArray(data.assignments) ? data.assignments : [];
      const mapped: Assignment[] = rawAssignments.map((a) => ({
        id: a.id,
        className: a.className,
        title: a.title,
        grade: a.grade,
        status: a.status,
        feedback: a.feedback,
        maxPoints: typeof a.maxPoints === 'number' ? a.maxPoints : (a.max_points ?? null),
      }));
      setAssignments(mapped);
      setLoading(false);
    };
    fetchAssignments();
  }, []);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'graded': return 'success';
      case 'submitted': return 'info';
      case 'pending': return 'warning';
      default: return 'default';
    }
  };

  const getGradeColor = (grade: number) => {
    if (grade >= 90) return '#4caf50';
    if (grade >= 80) return '#8bc34a';
    if (grade >= 70) return '#ffc107';
    if (grade >= 60) return '#ff9800';
    return '#f44336';
  };

  const gradedAssignments = assignments.filter(a => a.grade !== undefined && a.grade !== null);

  // Compute per-assignment percentage using maxPoints when available
  const percentageFor = (a: Assignment): number | null => {
    if (a.grade === undefined || a.grade === null) return null;
    const maxPts = (typeof a.maxPoints === 'number' && a.maxPoints > 0) ? a.maxPoints : 100;
    if (maxPts <= 0) return null;
    return (a.grade / maxPts) * 100;
  };

  const gradePercentages = gradedAssignments
    .map(a => percentageFor(a))
    .filter((v): v is number => typeof v === 'number' && !Number.isNaN(v));

  const averagePercentage = gradePercentages.length > 0
    ? Math.round(gradePercentages.reduce((sum, v) => sum + v, 0) / gradePercentages.length)
    : 0;
  const totalAssignments = assignments.length;
  const completedAssignments = gradedAssignments.length; // Count assignments with grades

  return (
    <Box sx={{ display: 'flex', width: '100vw', height: '100vh', bgcolor: '#f7f7fa' }}>
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', p: 0 }}>
        {/* Header */}
        <Box sx={{ 
          p: 3, 
          bgcolor: '#232b3e',
          boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
          color: '#fff'
        }}>
          <Button 
            startIcon={<ArrowBackIcon />}
            variant="outlined" 
            sx={{ 
              mb: 2, 
              color: '#fff',
              borderColor: 'rgba(255,255,255,0.3)',
              fontFamily: 'monospace',
              '&:hover': {
                borderColor: '#fff',
                bgcolor: 'rgba(255,255,255,0.1)'
              }
            }} 
            onClick={() => navigate('/student/dashboard')}
          >
            Back to Dashboard
          </Button>
          <Typography variant="h4" sx={{ fontFamily: 'monospace', fontWeight: 700, mb: 1 }}>
            📊 My Gradebook
          </Typography>
          <Typography variant="body2" sx={{ opacity: 0.9, fontFamily: 'monospace' }}>
            Track your academic performance and grades
          </Typography>
        </Box>

        <Box sx={{ flex: 1, p: 3, overflow: 'auto', minHeight: 0 }}>
          {loading ? (
            <Box display="flex" justifyContent="center" alignItems="center" minHeight="40vh">
              <CircularProgress size={60} />
            </Box>
          ) : (
            <Box sx={{ maxWidth: 1200, mx: 'auto' }}>
              {/* Stats Cards */}
              <Box sx={{ 
                display: 'flex', 
                gap: 3, 
                mb: 4,
                flexWrap: 'wrap'
              }}>
                <Box sx={{ flex: '1 1 300px', minWidth: 250 }}>
                  <Card sx={{ 
                    bgcolor: '#fff', 
                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                    transition: 'transform 0.2s',
                    '&:hover': { transform: 'translateY(-4px)', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' },
                    height: '100%'
                  }}>
                    <CardContent>
                      <Box display="flex" alignItems="center" mb={1}>
                        <AssignmentIcon sx={{ color: '#1976d2', mr: 1, fontSize: 28 }} />
                        <Typography variant="h6" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                          Total Assignments
                        </Typography>
                      </Box>
                      <Typography variant="h3" sx={{ fontFamily: 'monospace', fontWeight: 700, color: '#1976d2' }}>
                        {totalAssignments}
                      </Typography>
                    </CardContent>
                  </Card>
                </Box>
                <Box sx={{ flex: '1 1 300px', minWidth: 250 }}>
                  <Card sx={{ 
                    bgcolor: '#fff', 
                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                    transition: 'transform 0.2s',
                    '&:hover': { transform: 'translateY(-4px)', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' },
                    height: '100%'
                  }}>
                    <CardContent>
                      <Box display="flex" alignItems="center" mb={1}>
                        <GradeIcon sx={{ color: '#4caf50', mr: 1, fontSize: 28 }} />
                        <Typography variant="h6" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                          Completed
                        </Typography>
                      </Box>
                      <Typography variant="h3" sx={{ fontFamily: 'monospace', fontWeight: 700, color: '#4caf50' }}>
                        {completedAssignments}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                        {totalAssignments > 0 
                          ? `${Math.round((completedAssignments / totalAssignments) * 100)}% complete`
                          : 'No assignments yet'
                        }
                      </Typography>
                    </CardContent>
                  </Card>
                </Box>
                <Box sx={{ flex: '1 1 300px', minWidth: 250 }}>
                  <Card sx={{ 
                    bgcolor: '#fff', 
                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                    transition: 'transform 0.2s',
                    '&:hover': { transform: 'translateY(-4px)', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' },
                    height: '100%'
                  }}>
                    <CardContent>
                      <Box display="flex" alignItems="center" mb={1}>
                        <TrendingUpIcon sx={{ color: '#ff9800', mr: 1, fontSize: 28 }} />
                        <Typography variant="h6" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                          Average Percentage
                        </Typography>
                      </Box>
                      <Typography variant="h3" sx={{ 
                        fontFamily: 'monospace', 
                        fontWeight: 700, 
                        color: averagePercentage > 0 ? getGradeColor(averagePercentage) : '#999'
                      }}>
                        {gradedAssignments.length > 0 ? `${averagePercentage}%` : '-'}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                        {gradedAssignments.length > 0 ? 'Average of assignment percentages' : 'No grades yet'}
                      </Typography>
                    </CardContent>
                  </Card>
                </Box>
              </Box>

              {/* Assignments Table */}
              <Paper sx={{ 
                boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                borderRadius: 2,
                overflow: 'hidden'
              }}>
                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow sx={{ bgcolor: '#f5f7fa' }}>
                        <TableCell sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: 14 }}>Class</TableCell>
                        <TableCell sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: 14 }}>Assignment</TableCell>
                        <TableCell sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: 14 }}>Status</TableCell>
                        <TableCell sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: 14 }}>Grade</TableCell>
                        <TableCell sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: 14 }}>Feedback</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {assignments.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} align="center" sx={{ py: 8 }}>
                            <AssignmentIcon sx={{ fontSize: 64, color: '#ccc', mb: 2 }} />
                            <Typography variant="h6" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                              No assignments found
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace', mt: 1 }}>
                              Your assignments will appear here once they are created
                            </Typography>
                          </TableCell>
                        </TableRow>
                      ) : (
                        assignments.map((a) => (
                          <TableRow 
                            key={a.id}
                            sx={{ 
                              '&:hover': { bgcolor: '#f9fafb' },
                              transition: 'background-color 0.2s'
                            }}
                          >
                            <TableCell sx={{ fontFamily: 'monospace', fontWeight: 600, color: '#232b3e' }}>
                              {a.className}
                            </TableCell>
                            <TableCell sx={{ fontFamily: 'monospace' }}>
                              {a.title}
                            </TableCell>
                            <TableCell>
                              <Chip 
                                label={(a.grade !== undefined && a.grade !== null) ? 'Graded' : a.status.charAt(0).toUpperCase() + a.status.slice(1)}
                                color={getStatusColor((a.grade !== undefined && a.grade !== null) ? 'graded' : a.status) as any}
                                size="small"
                                sx={{ 
                                  fontWeight: 600,
                                  fontFamily: 'monospace',
                                  fontSize: 12
                                }}
                              />
                            </TableCell>
                            <TableCell>
                              {a.grade !== undefined && a.grade !== null ? (
                                <Box display="flex" alignItems="center" gap={1}>
                                  <Typography 
                                    sx={{ 
                                      fontFamily: 'monospace', 
                                      fontWeight: 700,
                                      fontSize: 16,
                                      color: getGradeColor(percentageFor(a) ?? a.grade)
                                    }}
                                  >
                                    {a.grade}
                                  </Typography>
                                  <Typography 
                                    variant="body2" 
                                    sx={{ fontFamily: 'monospace', color: '#999' }}
                                  >
                                    {(() => {
                                      const maxPts = (typeof a.maxPoints === 'number' && a.maxPoints > 0) ? a.maxPoints : 100;
                                      const pct = percentageFor(a);
                                      return pct !== null
                                        ? `/${maxPts} (${pct.toFixed(1)}%)`
                                        : `/${maxPts}`;
                                    })()}
                                  </Typography>
                                </Box>
                              ) : (
                                <Typography sx={{ fontFamily: 'monospace', color: '#999' }}>-</Typography>
                              )}
                            </TableCell>
                            <TableCell sx={{ 
                              fontFamily: 'monospace', 
                              fontSize: 13,
                              maxWidth: 400,
                              wordWrap: 'break-word',
                              whiteSpace: 'normal'
                            }}>
                              {a.feedback ? (
                                <Typography sx={{ fontFamily: 'monospace', fontSize: 13, lineHeight: 1.5 }}>
                                  {a.feedback}
                                </Typography>
                              ) : (
                                <Typography sx={{ fontFamily: 'monospace', color: '#999', fontStyle: 'italic', fontSize: 13 }}>
                                  No feedback yet
                                </Typography>
                              )}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default Gradebook;
