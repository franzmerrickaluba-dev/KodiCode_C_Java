import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, 
  Typography, 
  Button, 
  IconButton, 
  Drawer, 
  List as MUIList, 
  ListItemIcon, 
  ListItemButton,
  ListItemText as MUIListItemText,
  AppBar,
  Toolbar,
  Menu,
  MenuItem,
  useMediaQuery,
  useTheme
} from '@mui/material';
import { 
  Home, 
  CalendarToday, 
  Archive, 
  Settings,
  Menu as MenuIcon,
  AccountCircle,
  ChevronLeft,
  ChevronRight,
  Class
} from '@mui/icons-material';

const drawerWidth = 220;

const TeacherCalendar = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const teacherName = user.firstName && user.lastName
    ? `${user.firstName} ${user.lastName}`
    : user.name || 'Teacher Name';
  const navigate = useNavigate();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [eventsByDate, setEventsByDate] = useState<Record<string, Array<{ type: 'assignment' | 'announcement'; title: string; time?: string; className?: string }>>>({});

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const handleProfileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/');
  };
  
  // Update current date every minute to keep it real-time
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentDate(new Date());
    }, 60000); // Update every minute
    
    return () => clearInterval(interval);
  }, []);
  
  // Fetch classes, assignments (deadlines) and announcements (posted dates)
  useEffect(() => {
    const fetchCalendarData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;

        // Fetch assignments (deadlines)
        const assignmentsRes = await fetch('http://localhost:8000/api/assignments/teacher.php', {
          headers: { Authorization: `Bearer ${token}` }
        });
        let assignmentsData: any = {};
        try { assignmentsData = await assignmentsRes.json(); } catch { assignmentsData = {}; }
        const assignments = (assignmentsData.data || assignmentsData.assignments || []).map((a: any) => ({
          date: (a.dueDate || a.due_date || '').slice(0, 10),
          title: a.title || 'Assignment',
          time: (a.dueDate || a.due_date || '').slice(11, 16),
          className: a.className || a.class_name,
        })).filter((e: any) => e.date);

        // Fetch classes, then announcements per class
        const classesRes = await fetch('http://localhost:8000/api/classes/teacher.php', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const classesJson = await classesRes.json();
        const classes = (classesJson.data || classesJson.classes || []) as Array<any>;

        const announcementsArrays = await Promise.all(
          classes.map(async (c) => {
            try {
              const res = await fetch(`http://localhost:8000/api/announcements/teacher.php?classId=${c.id}`, {
                headers: { Authorization: `Bearer ${token}` }
              });
              const data = await res.json();
              const items = (data.data || []).map((an: any) => ({
                date: (an.createdAt || an.created_at || '').slice(0, 10),
                title: an.title || 'Announcement',
                time: (an.createdAt || an.created_at || '').slice(11, 16),
                className: an.class_name || c.className,
              })).filter((e: any) => e.date);
              return items;
            } catch {
              return [];
            }
          })
        );
        const announcements = announcementsArrays.flat();

        // Bucket by date
        const map: Record<string, Array<{ type: 'assignment' | 'announcement'; title: string; time?: string; className?: string }>> = {};
        assignments.forEach((a: any) => {
          const key = a.date;
          if (!map[key]) map[key] = [];
          map[key].push({ type: 'assignment', title: a.title, time: a.time, className: a.className });
        });
        announcements.forEach((an: any) => {
          const key = an.date;
          if (!map[key]) map[key] = [];
          map[key].push({ type: 'announcement', title: an.title, time: an.time, className: an.className });
        });

        setEventsByDate(map);
      } catch {
        // no-op
      }
    };
    fetchCalendarData();
  }, []);
  
  const weekDays = [
    { short: 'M', full: 'Monday' },
    { short: 'T', full: 'Tuesday' },
    { short: 'W', full: 'Wednesday' },
    { short: 'TH', full: 'Thursday' },
    { short: 'F', full: 'Friday' },
    { short: 'S', full: 'Saturday' },
    { short: 'SU', full: 'Sunday' }
  ];
  
  // Generate calendar data dynamically based on current date
  const calendarData = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });
    
    // Get first day of the month and how many days in the month
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startDayOfWeek = firstDay.getDay(); // 0 = Sunday
    
    // Get previous month's last few days
    const prevMonth = new Date(year, month - 1, 0);
    const prevMonthDays = prevMonth.getDate();
    
    const calendarDays: Array<Array<{ day: number; isCurrentMonth: boolean; isToday: boolean }>> = [];
    let week: Array<{ day: number; isCurrentMonth: boolean; isToday: boolean }> = [];
    
    // Add previous month's days
    for (let i = startDayOfWeek - 1; i >= 0; i--) {
      week.push({
        day: prevMonthDays - i,
        isCurrentMonth: false,
        isToday: false
      });
    }
    
    // Add current month's days
    const today = new Date();
    const isCurrentMonthAndYear = today.getFullYear() === year && today.getMonth() === month;
    
    for (let day = 1; day <= daysInMonth; day++) {
      const isToday = isCurrentMonthAndYear && today.getDate() === day;
      
      week.push({
        day,
        isCurrentMonth: true,
        isToday
      });
      
      if (week.length === 7) {
        calendarDays.push(week);
        week = [];
      }
    }
    
    // Add next month's days to complete the last week
    let nextMonthDay = 1;
    while (week.length < 7) {
      week.push({
        day: nextMonthDay++,
        isCurrentMonth: false,
        isToday: false
      });
    }
    if (week.length > 0) {
      calendarDays.push(week);
    }
    
    return { monthName, calendarDays };
  }, [currentDate]);
  
  const handlePrevMonth = () => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() - 1);
      return newDate;
    });
  };
  
  const handleNextMonth = () => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() + 1);
      return newDate;
    });
  };
  
  const handleToday = () => {
    setCurrentDate(new Date());
  };

  return (
    <Box sx={{ display: 'flex', width: '100vw', height: '100vh', bgcolor: '#f7f7fa' }}>
      {/* Sidebar */}
      <Drawer
        variant={isMobile ? 'temporary' : 'permanent'}
        open={mobileOpen}
        onClose={handleDrawerToggle}
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: drawerWidth,
            boxSizing: 'border-box',
            bgcolor: '#232b3e',
            color: '#fff',
            borderRight: 'none',
          },
        }}
        ModalProps={{
          keepMounted: true, // Better open performance on mobile.
        }}
      >
        <Box sx={{ p: 3, borderBottom: '1px solid rgba(255, 255, 255, 0.12)' }}>
          <Typography variant="h6" sx={{ fontWeight: 'bold', fontSize: '1.2rem' }}>
            Kodi Code
          </Typography>
        </Box>
        
        <Box sx={{ flex: 1, overflow: 'auto', pt: 2 }}>
          <MUIList>
            <ListItemButton 
              onClick={() => navigate('/teacher/dashboard')}
              sx={{
                '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.08)' },
                py: 1.5,
                px: 3,
              }}
            >
              <ListItemIcon sx={{ minWidth: 40, color: 'inherit' }}>
                <Home sx={{ fontSize: 20 }} />
              </ListItemIcon>
              <MUIListItemText primary="Home" />
            </ListItemButton>
            
            <ListItemButton 
              onClick={() => navigate('/teacher/calendar')}
              sx={{
                backgroundColor: 'rgba(255, 255, 255, 0.16)',
                '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.2)' },
                py: 1.5,
                px: 3,
                borderLeft: '4px solid #3f51b5',
              }}
            >
              <ListItemIcon sx={{ minWidth: 40, color: 'inherit' }}>
                <CalendarToday sx={{ fontSize: 20 }} />
              </ListItemIcon>
              <MUIListItemText primary="Calendar" />
            </ListItemButton>
            
<ListItemButton 
              onClick={() => navigate('/teacher/archive')}
              sx={{
                '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.08)' },
                py: 1.5,
                px: 3,
              }}
            >
              <ListItemIcon sx={{ minWidth: 40, color: 'inherit' }}>
                <Archive sx={{ fontSize: 20 }} />
              </ListItemIcon>
              <MUIListItemText primary="Archive Classes" />
            </ListItemButton>
            
            <ListItemButton 
              onClick={() => navigate('/teacher/settings')}
              sx={{
                '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.08)' },
                py: 1.5,
                px: 3,
              }}
            >
              <ListItemIcon sx={{ minWidth: 40, color: 'inherit' }}>
                <Settings sx={{ fontSize: 20 }} />
              </ListItemIcon>
              <MUIListItemText primary="Settings" />
            </ListItemButton>
          </MUIList>
        </Box>
      </Drawer>

      {/* Main Content */}
      <Box component="main" sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        {/* App Bar */}
        <AppBar
          position="static"
          elevation={0}
          sx={{
            bgcolor: 'white',
            color: '#333',
            borderBottom: '1px solid #e0e0e0',
            boxShadow: 'none',
          }}
        >
          <Toolbar>
            <IconButton
              color="inherit"
              aria-label="open drawer"
              edge="start"
              onClick={handleDrawerToggle}
              sx={{ mr: 2, color: '#333', display: { md: 'none' } }}
            >
              <MenuIcon />
            </IconButton>
            
            <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1, fontWeight: 600 }}>
              Teacher Dashboard
            </Typography>
            
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Button
                variant="contained"
                size="small"
                onClick={() => navigate('/teacher/create-class')}
                sx={{
                  textTransform: 'none',
                  bgcolor: '#3f51b5',
                  '&:hover': { bgcolor: '#303f9f' },
                }}
              >
                Create Class
              </Button>
              
              <IconButton
                size="large"
                edge="end"
                aria-label="account of current user"
                aria-haspopup="true"
                onClick={handleProfileMenuOpen}
                color="inherit"
                sx={{ color: '#333' }}
              >
                <AccountCircle />
              </IconButton>
              
              <Menu
                anchorEl={anchorEl}
                anchorOrigin={{
                  vertical: 'bottom',
                  horizontal: 'right',
                }}
                keepMounted
                transformOrigin={{
                  vertical: 'top',
                  horizontal: 'right',
                }}
                open={Boolean(anchorEl)}
                onClose={handleMenuClose}
              >
                <MenuItem onClick={() => { navigate('/teacher/profile'); handleMenuClose(); }}>Profile</MenuItem>
                <MenuItem onClick={handleLogout}>Logout</MenuItem>
              </Menu>
            </Box>
          </Toolbar>
        </AppBar>
        
        {/* Calendar Content */}
        <Box sx={{ p: 3, flex: 1, overflow: 'auto', bgcolor: 'white' }}>
          {/* Calendar Header */}
          <Box 
            display="flex" 
            justifyContent="space-between" 
            alignItems="center"
            sx={{ 
              mb: 3,
              flexWrap: 'wrap',
              gap: 2
            }}
          >
            <Typography
              variant="h4"
              sx={{
                fontWeight: 700,
                fontSize: { xs: '1.5rem', sm: '2rem' },
                color: '#1a1a1a',
                lineHeight: 1.2,
              }}
            >
              {calendarData.monthName}
            </Typography>
            
            <Box display="flex" alignItems="center" gap={1} flexWrap="wrap">
              <Button 
                variant="outlined" 
                size="medium" 
                onClick={handleToday}
                sx={{
                  textTransform: 'none',
                  minWidth: 'auto',
                  px: 3,
                  py: 1,
                  fontSize: '0.9rem',
                  fontWeight: 500,
                  borderRadius: '8px',
                  borderColor: '#e0e0e0',
                  '&:hover': {
                    borderColor: '#bdbdbd',
                    bgcolor: 'rgba(0, 0, 0, 0.02)'
                  }
                }}
              >
                Today
              </Button>
              
              <Box display="flex" alignItems="center" sx={{ bgcolor: '#f5f5f5', borderRadius: '8px', p: 0.5 }}>
                <IconButton 
                  onClick={handlePrevMonth} 
                  size="small"
                  sx={{
                    color: '#424242',
                    '&:hover': { 
                      bgcolor: 'rgba(0, 0, 0, 0.08)',
                      color: '#1a1a1a'
                    }
                  }}
                >
                  <ChevronLeft />
                </IconButton>
                
                <IconButton 
                  onClick={handleNextMonth} 
                  size="small"
                  sx={{
                    color: '#424242',
                    '&:hover': { 
                      bgcolor: 'rgba(0, 0, 0, 0.08)',
                      color: '#1a1a1a'
                    }
                  }}
                >
                  <ChevronRight />
                </IconButton>
              </Box>
            </Box>
          </Box>
          
          {/* Calendar Grid */}
          <Box 
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: 0,
              border: '1px solid #e0e0e0',
              borderRadius: '8px',
              overflow: 'hidden',
              bgcolor: 'white',
              boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
            }}
          >
            {/* Days of week header */}
            {weekDays.map((day, index) => (
              <Box
                key={day.full}
                sx={{
                  py: 1.5,
                  textAlign: 'center',
                  bgcolor: '#f8f9fa',
                  borderBottom: '1px solid #e0e0e0',
                  borderRight: index < 6 ? '1px solid #e0e0e0' : 'none',
                }}
              >
                <Typography 
                  variant="body2" 
                  sx={{ 
                    fontWeight: 600, 
                    color: '#555',
                    fontSize: '0.8rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px'
                  }}
                >
                  {day.short}
                </Typography>
              </Box>
            ))}
            
            {/* Calendar days */}
            {calendarData.calendarDays.map((week, weekIndex) => (
              <React.Fragment key={weekIndex}>
                {week.map((dayData, dayIndex) => {
                  const isCurrentMonth = dayData.isCurrentMonth;
                  const isToday = dayData.isToday;
                  const isWeekend = dayIndex === 0 || dayIndex === 6;
                  
                  return (
                    <Box
                      key={`${weekIndex}-${dayIndex}`}
                      sx={{
                        aspectRatio: '1',
                        p: 1.5,
                        borderBottom: weekIndex < calendarData.calendarDays.length - 1 ? '1px solid #e0e0e0' : 'none',
                        borderRight: dayIndex < 6 ? '1px solid #e0e0e0' : 'none',
                        position: 'relative',
                        bgcolor: isCurrentMonth ? 'white' : '#fafafa',
                        '&:hover': {
                          bgcolor: isCurrentMonth ? '#f5f5f5' : '#f0f0f0',
                          cursor: 'pointer',
                        },
                        transition: 'background-color 0.2s ease',
                      }}
                    >
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: isToday ? 700 : (isCurrentMonth ? 500 : 400),
                          color: isToday 
                            ? '#1976d2' 
                            : isCurrentMonth 
                              ? isWeekend 
                                ? '#1976d2' 
                                : 'text.primary' 
                              : 'text.disabled',
                          fontSize: '0.9rem',
                          bgcolor: isToday ? 'rgba(25, 118, 210, 0.1)' : 'transparent',
                          borderRadius: '50%',
                          width: 28,
                          height: 28,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          position: 'absolute',
                          top: 8,
                          right: 8,
                        }}
                      >
                        {dayData.day}
                      </Typography>
                      
                      {/* Events: assignments due and announcements posted */}
                      <Box sx={{ mt: 4, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        {(() => {
                          const year = currentDate.getFullYear();
                          const month = currentDate.getMonth();
                          const realMonth = dayData.isCurrentMonth ? month : (dayData.day <= 15 ? month + 1 : month - 1);
                          const d = new Date(year, realMonth, dayData.day);
                          const key = d.toISOString().slice(0, 10);
                          const items = eventsByDate[key] || [];
                          const top = items.slice(0, 3);
                          return (
                            <>
                              {top.map((ev, i) => (
                                <Box
                                  key={i}
                                  sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 0.5,
                                    px: 0.5,
                                    py: 0.25,
                                    borderRadius: 1,
                                    bgcolor: ev.type === 'assignment' ? 'rgba(25,118,210,0.12)' : 'rgba(76,175,80,0.12)',
                                    color: ev.type === 'assignment' ? '#1976d2' : '#2e7d32',
                                    fontSize: '0.7rem',
                                    overflow: 'hidden',
                                    whiteSpace: 'nowrap',
                                    textOverflow: 'ellipsis'
                                  }}
                                  title={`${ev.type === 'assignment' ? 'Assignment due' : 'Announcement'}${ev.className ? ' • ' + ev.className : ''}${ev.time ? ' @ ' + ev.time : ''}\n${ev.title}`}
                                >
                                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: ev.type === 'assignment' ? '#1976d2' : '#2e7d32' }} />
                                  <span>{ev.type === 'assignment' ? 'Due: ' : 'Ann: '}{ev.title}</span>
                                </Box>
                              ))}
                              {items.length > 3 && (
                                <Typography variant="caption" sx={{ color: 'text.secondary' }}>+{items.length - 3} more</Typography>
                              )}
                            </>
                          );
                        })()}
                      </Box>
                    </Box>
                  );
                })}
              </React.Fragment>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default TeacherCalendar;