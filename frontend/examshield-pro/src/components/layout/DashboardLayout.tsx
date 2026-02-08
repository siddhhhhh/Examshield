import { useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield, Menu, X, LogOut, LayoutDashboard, FileText, Users,
  BarChart3, Settings, BookOpen, Monitor, ClipboardList,
  Activity, Link2, ChevronRight, FolderOpen, Eye, Bot, WifiOff,Mail,Clock,
} from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAppSelector, useAppDispatch } from "@/hooks/useAppDispatch";
import { logoutThunk } from "@/store/slices/authSlice";
import { toggleTheme } from "@/store/slices/uiSlice";
import { type UserRole } from "@/data/mockData";
import { Sun, Moon } from "lucide-react";

type NavItem = { label: string; icon: React.ElementType; path: string };

const navItems: Record<UserRole, NavItem[]> = {
  student: [
    { label: "Dashboard", icon: LayoutDashboard, path: "/student/dashboard" },
    { label: "My Exams", icon: FileText, path: "/student/exams" },
    { label: "Mock Test", icon: Bot, path: "/student/mock-test" },
    { label: "My Accommodations", icon: Clock, path: "/student/accommodations" },
    { label: "Results", icon: BarChart3, path: "/student/results" },
    { label: "Settings", icon: Settings, path: "/settings" },
  ],
  instructor: [
    { label: "Dashboard", icon: LayoutDashboard, path: "/instructor/dashboard" },
    { label: "Exams", icon: FileText, path: "/instructor/exams" },
    { label: "Question Bank", icon: BookOpen, path: "/instructor/questions" },
    { label: "AI Generator", icon: Bot, path: "/instructor/ai-generator" },
    { label: "Email Students", icon: Mail, path: "/instructor/email-students" },
    { label: "Monitor", icon: Monitor, path: "/instructor/monitor" },
    { label: "Student Responses", icon: Eye, path: "/instructor/responses" },
    { label: "Analytics", icon: BarChart3, path: "/instructor/analytics" },
    { label: "Accommodations", icon: Clock, path: "/instructor/accommodations" },
    { label: "Course Materials", icon: FolderOpen, path: "/instructor/materials" },
    { label: "Audit Logs", icon: ClipboardList, path: "/instructor/audit" },
    { label: "Settings", icon: Settings, path: "/settings" },
  ],
  admin: [
    { label: "Dashboard", icon: LayoutDashboard, path: "/admin/dashboard" },
    { label: "Users", icon: Users, path: "/admin/users" },
    { label: "Email Students", icon: Mail, path: "/instructor/email-students" },
    { label: "System Health", icon: Activity, path: "/admin/health" },
    { label: "Blockchain", icon: Link2, path: "/admin/blockchain" },
    { label: "Offline Demo", icon: WifiOff, path: "/admin/offline-demo" },
    { label: "Settings", icon: Settings, path: "/settings" },
  ],
};

interface DashboardLayoutProps {
  children: ReactNode;
}

export const DashboardLayout = ({ children }: DashboardLayoutProps) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const dispatch = useAppDispatch();
  const { user, role } = useAppSelector((s) => s.auth);
  const theme = useAppSelector((s) => s.ui.theme);
  const navigate = useNavigate();
  const items = navItems[role] || navItems.student;

  const handleLogout = () => {
    void dispatch(logoutThunk());
    navigate("/login");
  };

  const SidebarContent = ({ onNavClick }: { onNavClick?: () => void }) => (
    <>
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1 min-h-0">
        {items.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={onNavClick}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                isActive
                  ? "bg-primary/10 text-primary shadow-sm"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`
            }
          >
            <item.icon className="h-5 w-5 shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-border shrink-0">
        <div className="flex items-center gap-3 mb-3 px-2">
          <div className="w-9 h-9 rounded-full overflow-hidden shrink-0">
            {user?.avatar ? (
              <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full gradient-primary flex items-center justify-center text-primary-foreground font-medium text-sm">
                {user?.name?.charAt(0) || "U"}
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate text-foreground">
              {user?.name || "User"}
            </p>
            <p className="text-xs text-muted-foreground capitalize">{role}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-destructive transition-colors w-full rounded-lg hover:bg-destructive/10"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex w-full bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 border-r border-border bg-card shrink-0 h-screen sticky top-0">
        <div className="p-6 flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-lg gradient-primary flex items-center justify-center">
            <Shield className="h-4.5 w-4.5 text-primary-foreground" />
          </div>
          <span className="text-lg font-bold text-foreground">ExamShield</span>
        </div>
        <SidebarContent />
      </aside>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-h-screen min-w-0">
        {/* Top Bar */}
        <header className="h-16 border-b border-border bg-card/80 backdrop-blur-sm flex items-center justify-between px-4 lg:px-6 sticky top-0 z-30">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 rounded-lg hover:bg-muted"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="lg:hidden flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg gradient-primary flex items-center justify-center">
              <Shield className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-bold text-foreground">ExamShield</span>
          </div>

          <div className="hidden lg:block" />

          <div className="flex items-center gap-2">
            <button
              onClick={() => dispatch(toggleTheme())}
              className="p-2 rounded-lg hover:bg-muted transition-colors"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? (
                <Sun className="h-5 w-5 text-accent" />
              ) : (
                <Moon className="h-5 w-5 text-muted-foreground" />
              )}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-foreground/40 backdrop-blur-sm z-40 lg:hidden"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.aside
              initial={{ x: -288 }}
              animate={{ x: 0 }}
              exit={{ x: -288 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="fixed left-0 top-0 bottom-0 w-72 bg-card z-50 shadow-2xl lg:hidden flex flex-col"
            >
              <div className="p-6 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg gradient-primary flex items-center justify-center">
                    <Shield className="h-4.5 w-4.5 text-primary-foreground" />
                  </div>
                  <span className="text-lg font-bold text-foreground">ExamShield</span>
                </div>
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-muted"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <SidebarContent onNavClick={() => setSidebarOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
