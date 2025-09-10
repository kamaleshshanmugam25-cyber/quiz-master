import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Box,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  IconButton,
  Typography
} from "@mui/material";
import Tooltip from "@mui/material/Tooltip";
import DashboardIcon from "@mui/icons-material/Dashboard";
import LibraryBooksIcon from "@mui/icons-material/LibraryBooks";
import AssessmentIcon from "@mui/icons-material/Assessment";
import SettingsIcon from "@mui/icons-material/Settings";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { useAdminUI } from "../context/AdminUIContext";


export default function AdminSidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  // Consume global UI context for persistence
  // const { isSidebarOpen, setIsSidebarOpen } = require("../context/AdminUIContext");
  // const { useAdminUI } = require("../context/AdminUIContext");
  const ui = useAdminUI();
  const collapsed = !ui.isSidebarOpen;
  const isDark = ui.theme === "dark";

  const sidebarWidth = collapsed ? 72 : 240;

  const menuItems = [
    { name: "Dashboard", icon: <DashboardIcon />, onClick: () => navigate("/admin") },
    { name: "Library", icon: <LibraryBooksIcon />, onClick: () => navigate("/admin/quiz-management") },
    { name: "Reports", icon: <AssessmentIcon />, onClick: () => navigate("/admin/reports") },
    { name: "Settings", icon: <SettingsIcon />, onClick: () => navigate("/admin/settings") }
  ];

  return (
    <Box
      sx={{
        position: "fixed",
        top: 0,
        left: 0,
        height: "100vh",
        width: sidebarWidth,
        background: isDark ? "rgba(17,24,39,0.95)" : "rgba(30, 30, 30, 0.95)",
        backdropFilter: "blur(10px)",
        borderRight: "1px solid rgba(255, 255, 255, 0.1)",
        boxShadow: "2px 0 10px rgba(0, 0, 0, 0.3)",
        zIndex: 1000,
        overflow: "hidden",
        transition: "width 0.2s ease"
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "20px 12px",
          borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
          color: isDark ? "#e5e7eb" : "#ffffff",
        }}
      >
        <Typography
          variant="h6"
          sx={{
            color: "#ffffff",
            fontWeight: 600,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            opacity: collapsed ? 0 : 1,
            transition: "opacity 0.15s ease"
          }}
        >
          Admin Panel
        </Typography>
        <IconButton
          size="small"
          onClick={() => ui.setIsSidebarOpen((v) => !v)}
          sx={{ color: isDark ? "#e5e7eb" : "#ffffff" }}
        >
          {collapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />}
        </IconButton>
      </Box>

      <Box
        sx={{
          height: "calc(100vh - 80px)",
          overflowY: "auto",
          overflowX: "hidden"
        }}
      >
        <List sx={{ padding: "16px 0" }}>
          {menuItems.map((item) => (
            <ListItem key={item.name} disablePadding sx={{ margin: "4px 8px", borderRadius: "8px" }}>
              <ListItemButton
                onClick={item.onClick}
                sx={{
                  color: "#ffffff",
                  borderRadius: "8px",
                  padding: collapsed ? "10px 10px" : "12px 16px",
                  transition: "all 0.2s ease",
                  "&:hover": {
                    background: "rgba(255, 255, 255, 0.1)",
                    transform: "translateX(4px)"
                  }
                }}
              >
                <ListItemIcon
                  sx={{
                    color: isDark ? "#e5e7eb" : "#ffffff",
                    minWidth: collapsed ? 0 : 40,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}
                >
                  <Tooltip title={item.name} placement="right">
                    <Box component="span">{item.icon}</Box>
                  </Tooltip>
                </ListItemIcon>
                {!collapsed && (
                  <ListItemText
                    primary={item.name}
                    sx={{
                      "& .MuiListItemText-primary": {
                        fontWeight: 500,
                        fontSize: "0.95rem",
                        color: isDark ? "#e5e7eb" : "#ffffff"
                      }
                    }}
                  />
                )}
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Box>
    </Box>
  );
}


