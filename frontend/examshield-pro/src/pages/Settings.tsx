import { useState } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  User, Bell, Shield, Palette, Lock, Mail,
  Camera, Save, Eye, EyeOff, Smartphone,
  Globe, Moon, Sun, Monitor, CheckCircle,
  AlertTriangle, Key, FileText, Clock,
} from "lucide-react";
import { useAppSelector, useAppDispatch } from "@/hooks/useAppDispatch";
import { toggleTheme } from "@/store/slices/uiSlice";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";

type SettingsTab = "profile" | "notifications" | "security" | "appearance";

const tabs: { id: SettingsTab; label: string; icon: React.ElementType }[] = [
  { id: "profile", label: "Profile", icon: User },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "security", label: "Security", icon: Shield },
  { id: "appearance", label: "Appearance", icon: Palette },
];

const Settings = () => {
  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");
  const { user, role } = useAppSelector((s) => s.auth);
  const theme = useAppSelector((s) => s.ui.theme);
  const dispatch = useAppDispatch();

  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    bio: "Passionate about learning and technology.",
    phone: "+1 (555) 123-4567",
    timezone: "America/New_York",
  });

  const [notifications, setNotifications] = useState({
    emailExamReminders: true,
    emailResults: true,
    emailSystem: false,
    pushExamStart: true,
    pushGrading: true,
    pushAnnouncements: false,
    smsUrgent: false,
  });

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);

  const handleSave = () => {
    toast({
      title: "Settings saved",
      description: "Your preferences have been updated successfully.",
    });
  };

  return (
    <DashboardLayout>
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="max-w-4xl mx-auto space-y-6"
      >
        {/* Header */}
        <motion.div variants={fadeInUp}>
          <h1 className="text-2xl font-bold text-foreground">Settings</h1>
          <p className="text-muted-foreground">
            Manage your account preferences and configuration
          </p>
        </motion.div>

        {/* Tab Navigation */}
        <motion.div variants={fadeInUp}>
          <div className="flex gap-1 p-1 rounded-xl bg-muted/50 border border-border w-fit">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                  activeTab === tab.id
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <tab.icon className="h-4 w-4" />
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            ))}
          </div>
        </motion.div>

        {/* Tab Content */}
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          {activeTab === "profile" && (
            <div className="space-y-6">
              {/* Avatar & Basic Info */}
              <Card className="card-premium border-0">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <User className="h-5 w-5 text-primary" />
                    Profile Information
                  </CardTitle>
                  <CardDescription>
                    Update your personal details and public profile
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Avatar */}
                  <div className="flex items-center gap-5">
                    <div className="relative">
                      <div className="w-20 h-20 rounded-2xl overflow-hidden ring-2 ring-border">
                        {user?.avatar ? (
                          <img
                            src={user.avatar}
                            alt={user.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full gradient-primary flex items-center justify-center text-primary-foreground text-2xl font-bold">
                            {user?.name?.charAt(0) || "U"}
                          </div>
                        )}
                      </div>
                      <button className="absolute -bottom-1 -right-1 w-8 h-8 rounded-lg gradient-primary flex items-center justify-center shadow-md hover:scale-105 transition-transform">
                        <Camera className="h-4 w-4 text-primary-foreground" />
                      </button>
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">{user?.name || "User"}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline" className="capitalize text-xs border-primary/30 text-primary">
                          {role}
                        </Badge>
                        <Badge variant="outline" className="text-xs border-success/30 text-success">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Verified
                        </Badge>
                      </div>
                    </div>
                  </div>

                  <Separator />

                  {/* Form Fields */}
                  <div className="grid md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <Label htmlFor="name">Full Name</Label>
                      <Input
                        id="name"
                        value={profileForm.name}
                        onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                        className="h-11"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email Address</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="email"
                          type="email"
                          value={profileForm.email}
                          onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                          className="h-11 pl-10"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone Number</Label>
                      <div className="relative">
                        <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="phone"
                          value={profileForm.phone}
                          onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                          className="h-11 pl-10"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="timezone">Timezone</Label>
                      <div className="relative">
                        <Globe className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="timezone"
                          value={profileForm.timezone}
                          onChange={(e) => setProfileForm({ ...profileForm, timezone: e.target.value })}
                          className="h-11 pl-10"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="bio">Bio</Label>
                    <Textarea
                      id="bio"
                      value={profileForm.bio}
                      onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                      placeholder="Tell us about yourself..."
                      className="min-h-[100px] resize-none"
                    />
                    <p className="text-xs text-muted-foreground">
                      {profileForm.bio.length}/200 characters
                    </p>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      className="gradient-primary text-primary-foreground border-0 shadow-lg shadow-primary/20"
                      onClick={handleSave}
                    >
                      <Save className="h-4 w-4 mr-2" />
                      Save Changes
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Role-Specific: Instructor Exam Defaults */}
              {role === "instructor" && (
                <Card className="card-premium border-0">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <FileText className="h-5 w-5 text-secondary" />
                      Exam Defaults
                    </CardTitle>
                    <CardDescription>
                      Set default values for new exams you create
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid md:grid-cols-2 gap-5">
                      <div className="space-y-2">
                        <Label>Default Duration (minutes)</Label>
                        <Input type="number" defaultValue={60} className="h-11" />
                      </div>
                      <div className="space-y-2">
                        <Label>Default Grace Period (minutes)</Label>
                        <Input type="number" defaultValue={5} className="h-11" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between p-4 rounded-xl bg-muted/50">
                      <div>
                        <p className="font-medium text-foreground text-sm">Randomize Questions</p>
                        <p className="text-xs text-muted-foreground">Shuffle question order by default</p>
                      </div>
                      <Switch defaultChecked />
                    </div>
                    <div className="flex items-center justify-between p-4 rounded-xl bg-muted/50">
                      <div>
                        <p className="font-medium text-foreground text-sm">Randomize Options</p>
                        <p className="text-xs text-muted-foreground">Shuffle MCQ option order by default</p>
                      </div>
                      <Switch />
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Role-Specific: Admin System Settings */}
              {role === "admin" && (
                <Card className="card-premium border-0">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Monitor className="h-5 w-5 text-destructive" />
                      System Configuration
                    </CardTitle>
                    <CardDescription>
                      Global system settings and maintenance options
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between p-4 rounded-xl bg-muted/50">
                      <div>
                        <p className="font-medium text-foreground text-sm">Maintenance Mode</p>
                        <p className="text-xs text-muted-foreground">
                          Temporarily disable exam access for all users
                        </p>
                      </div>
                      <Switch />
                    </div>
                    <div className="flex items-center justify-between p-4 rounded-xl bg-muted/50">
                      <div>
                        <p className="font-medium text-foreground text-sm">Blockchain Anchoring</p>
                        <p className="text-xs text-muted-foreground">
                          Automatically anchor exam submissions to blockchain
                        </p>
                      </div>
                      <Switch defaultChecked />
                    </div>
                    <div className="flex items-center justify-between p-4 rounded-xl bg-muted/50">
                      <div>
                        <p className="font-medium text-foreground text-sm">Auto-Archive Exams</p>
                        <p className="text-xs text-muted-foreground">
                          Archive completed exams after 90 days
                        </p>
                      </div>
                      <Switch defaultChecked />
                    </div>
                    <div className="grid md:grid-cols-2 gap-5 pt-2">
                      <div className="space-y-2">
                        <Label>Max Concurrent Sessions</Label>
                        <Input type="number" defaultValue={500} className="h-11" />
                      </div>
                      <div className="space-y-2">
                        <Label>Session Timeout (minutes)</Label>
                        <Input type="number" defaultValue={180} className="h-11" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {activeTab === "notifications" && (
            <Card className="card-premium border-0">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Bell className="h-5 w-5 text-accent" />
                  Notification Preferences
                </CardTitle>
                <CardDescription>
                  Choose how and when you want to be notified
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Email Notifications */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <h3 className="font-semibold text-foreground text-sm">Email Notifications</h3>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between p-4 rounded-xl hover:bg-muted/30 transition-colors">
                      <div>
                        <p className="font-medium text-foreground text-sm">Exam Reminders</p>
                        <p className="text-xs text-muted-foreground">
                          Get notified 24 hours and 1 hour before exams
                        </p>
                      </div>
                      <Switch
                        checked={notifications.emailExamReminders}
                        onCheckedChange={(v) => setNotifications({ ...notifications, emailExamReminders: v })}
                      />
                    </div>
                    <div className="flex items-center justify-between p-4 rounded-xl hover:bg-muted/30 transition-colors">
                      <div>
                        <p className="font-medium text-foreground text-sm">Results & Grades</p>
                        <p className="text-xs text-muted-foreground">
                          Receive email when your exam results are published
                        </p>
                      </div>
                      <Switch
                        checked={notifications.emailResults}
                        onCheckedChange={(v) => setNotifications({ ...notifications, emailResults: v })}
                      />
                    </div>
                    <div className="flex items-center justify-between p-4 rounded-xl hover:bg-muted/30 transition-colors">
                      <div>
                        <p className="font-medium text-foreground text-sm">System Updates</p>
                        <p className="text-xs text-muted-foreground">
                          Platform updates, maintenance notices, and changelog
                        </p>
                      </div>
                      <Switch
                        checked={notifications.emailSystem}
                        onCheckedChange={(v) => setNotifications({ ...notifications, emailSystem: v })}
                      />
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Push Notifications */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Smartphone className="h-4 w-4 text-muted-foreground" />
                    <h3 className="font-semibold text-foreground text-sm">Push Notifications</h3>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between p-4 rounded-xl hover:bg-muted/30 transition-colors">
                      <div>
                        <p className="font-medium text-foreground text-sm">Exam Start Alerts</p>
                        <p className="text-xs text-muted-foreground">
                          Browser notification when an exam begins
                        </p>
                      </div>
                      <Switch
                        checked={notifications.pushExamStart}
                        onCheckedChange={(v) => setNotifications({ ...notifications, pushExamStart: v })}
                      />
                    </div>
                    <div className="flex items-center justify-between p-4 rounded-xl hover:bg-muted/30 transition-colors">
                      <div>
                        <p className="font-medium text-foreground text-sm">Grading Completed</p>
                        <p className="text-xs text-muted-foreground">
                          Notify when an instructor has graded your exam
                        </p>
                      </div>
                      <Switch
                        checked={notifications.pushGrading}
                        onCheckedChange={(v) => setNotifications({ ...notifications, pushGrading: v })}
                      />
                    </div>
                    <div className="flex items-center justify-between p-4 rounded-xl hover:bg-muted/30 transition-colors">
                      <div>
                        <p className="font-medium text-foreground text-sm">Announcements</p>
                        <p className="text-xs text-muted-foreground">
                          Important announcements from instructors and admin
                        </p>
                      </div>
                      <Switch
                        checked={notifications.pushAnnouncements}
                        onCheckedChange={(v) => setNotifications({ ...notifications, pushAnnouncements: v })}
                      />
                    </div>
                  </div>
                </div>

                <Separator />

                {/* SMS */}
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <h3 className="font-semibold text-foreground text-sm">SMS Notifications</h3>
                  </div>
                  <div className="flex items-center justify-between p-4 rounded-xl hover:bg-muted/30 transition-colors">
                    <div>
                      <p className="font-medium text-foreground text-sm">Urgent Alerts Only</p>
                      <p className="text-xs text-muted-foreground">
                        SMS for critical issues like submission failures
                      </p>
                    </div>
                    <Switch
                      checked={notifications.smsUrgent}
                      onCheckedChange={(v) => setNotifications({ ...notifications, smsUrgent: v })}
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    className="gradient-primary text-primary-foreground border-0 shadow-lg shadow-primary/20"
                    onClick={handleSave}
                  >
                    <Save className="h-4 w-4 mr-2" />
                    Save Preferences
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {activeTab === "security" && (
            <div className="space-y-6">
              {/* Password */}
              <Card className="card-premium border-0">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Lock className="h-5 w-5 text-destructive" />
                    Change Password
                  </CardTitle>
                  <CardDescription>
                    Update your password to keep your account secure
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="currentPassword">Current Password</Label>
                    <div className="relative">
                      <Input
                        id="currentPassword"
                        type={showCurrentPassword ? "text" : "password"}
                        value={passwordForm.currentPassword}
                        onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                        className="h-11 pr-10"
                        placeholder="Enter current password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <Label htmlFor="newPassword">New Password</Label>
                      <div className="relative">
                        <Input
                          id="newPassword"
                          type={showNewPassword ? "text" : "password"}
                          value={passwordForm.newPassword}
                          onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                          className="h-11 pr-10"
                          placeholder="Enter new password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        >
                          {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">Confirm New Password</Label>
                      <Input
                        id="confirmPassword"
                        type="password"
                        value={passwordForm.confirmPassword}
                        onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                        className="h-11"
                        placeholder="Confirm new password"
                      />
                    </div>
                  </div>
                  {passwordForm.newPassword && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-muted-foreground">Password Strength</p>
                      <div className="flex gap-1.5">
                        {[1, 2, 3, 4].map((i) => (
                          <div
                            key={i}
                            className={`h-1.5 flex-1 rounded-full transition-colors ${
                              passwordForm.newPassword.length >= i * 3
                                ? i <= 2 ? "bg-destructive" : i === 3 ? "bg-accent" : "bg-success"
                                : "bg-muted"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {passwordForm.newPassword.length < 6
                          ? "Too short"
                          : passwordForm.newPassword.length < 9
                            ? "Could be stronger"
                            : passwordForm.newPassword.length < 12
                              ? "Good"
                              : "Strong"}
                      </p>
                    </div>
                  )}
                  <div className="flex justify-end">
                    <Button
                      variant="outline"
                      className="border-destructive/30 text-destructive hover:bg-destructive/10"
                      onClick={handleSave}
                    >
                      <Key className="h-4 w-4 mr-2" />
                      Update Password
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Two-Factor Authentication */}
              <Card className="card-premium border-0">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Smartphone className="h-5 w-5 text-secondary" />
                    Two-Factor Authentication
                  </CardTitle>
                  <CardDescription>
                    Add an extra layer of security to your account
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between p-5 rounded-xl bg-muted/50 border border-border">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                        twoFactorEnabled
                          ? "bg-success/10"
                          : "bg-muted"
                      }`}>
                        {twoFactorEnabled ? (
                          <CheckCircle className="h-6 w-6 text-success" />
                        ) : (
                          <AlertTriangle className="h-6 w-6 text-muted-foreground" />
                        )}
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">
                          {twoFactorEnabled ? "2FA is enabled" : "2FA is not enabled"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {twoFactorEnabled
                            ? "Your account is protected with authenticator app"
                            : "Enable 2FA to secure your account with a verification code"}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant={twoFactorEnabled ? "outline" : "default"}
                      className={
                        twoFactorEnabled
                          ? ""
                          : "gradient-primary text-primary-foreground border-0"
                      }
                      onClick={() => setTwoFactorEnabled(!twoFactorEnabled)}
                    >
                      {twoFactorEnabled ? "Disable" : "Enable"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Active Sessions */}
              <Card className="card-premium border-0">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Monitor className="h-5 w-5 text-primary" />
                    Active Sessions
                  </CardTitle>
                  <CardDescription>
                    Manage your active login sessions across devices
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {[
                    { device: "Chrome on MacOS", location: "New York, US", time: "Current session", current: true },
                    { device: "Safari on iPhone", location: "New York, US", time: "2 hours ago", current: false },
                    { device: "Firefox on Windows", location: "Boston, US", time: "3 days ago", current: false },
                  ].map((session, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-4 rounded-xl bg-muted/30 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-2.5 h-2.5 rounded-full ${
                          session.current ? "bg-success" : "bg-muted-foreground/30"
                        }`} />
                        <div>
                          <p className="text-sm font-medium text-foreground">
                            {session.device}
                            {session.current && (
                              <Badge variant="outline" className="ml-2 text-[10px] border-success/30 text-success">
                                Current
                              </Badge>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {session.location} · {session.time}
                          </p>
                        </div>
                      </div>
                      {!session.current && (
                        <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive hover:bg-destructive/10">
                          Revoke
                        </Button>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          )}

          {activeTab === "appearance" && (
            <Card className="card-premium border-0">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Palette className="h-5 w-5 text-accent" />
                  Appearance
                </CardTitle>
                <CardDescription>
                  Customize how ExamShield looks and feels
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Theme Selection */}
                <div>
                  <h3 className="font-semibold text-foreground text-sm mb-4">Theme</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { id: "light" as const, label: "Light", icon: Sun, preview: "bg-[hsl(45,40%,97%)]" },
                      { id: "dark" as const, label: "Dark", icon: Moon, preview: "bg-[hsl(220,50%,7%)]" },
                      { id: "system" as const, label: "System", icon: Monitor, preview: "bg-gradient-to-r from-[hsl(45,40%,97%)] to-[hsl(220,50%,7%)]" },
                    ].map((themeOption) => (
                      <button
                        key={themeOption.id}
                        onClick={() => {
                          if (themeOption.id !== "system") {
                            if (theme !== themeOption.id) dispatch(toggleTheme());
                          }
                        }}
                        className={`p-4 rounded-xl border-2 transition-all duration-200 text-center ${
                          (themeOption.id === "system" ? false : theme === themeOption.id)
                            ? "border-primary bg-primary/5 shadow-sm"
                            : "border-border hover:border-primary/30"
                        }`}
                      >
                        <div className={`w-full h-16 rounded-lg mb-3 ${themeOption.preview} border border-border`} />
                        <div className="flex items-center justify-center gap-2">
                          <themeOption.icon className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm font-medium text-foreground">{themeOption.label}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <Separator />

                {/* Font Size */}
                <div>
                  <h3 className="font-semibold text-foreground text-sm mb-4">Interface Density</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { id: "comfortable", label: "Comfortable", desc: "More spacing" },
                      { id: "default", label: "Default", desc: "Balanced" },
                      { id: "compact", label: "Compact", desc: "Less spacing" },
                    ].map((density) => (
                      <button
                        key={density.id}
                        className={`p-4 rounded-xl border-2 transition-all duration-200 text-center ${
                          density.id === "default"
                            ? "border-primary bg-primary/5 shadow-sm"
                            : "border-border hover:border-primary/30"
                        }`}
                      >
                        <p className="text-sm font-medium text-foreground">{density.label}</p>
                        <p className="text-xs text-muted-foreground mt-1">{density.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <Separator />

                {/* Accessibility */}
                <div>
                  <h3 className="font-semibold text-foreground text-sm mb-4">Accessibility</h3>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between p-4 rounded-xl hover:bg-muted/30 transition-colors">
                      <div>
                        <p className="font-medium text-foreground text-sm">Reduce Motion</p>
                        <p className="text-xs text-muted-foreground">
                          Minimize animations throughout the interface
                        </p>
                      </div>
                      <Switch />
                    </div>
                    <div className="flex items-center justify-between p-4 rounded-xl hover:bg-muted/30 transition-colors">
                      <div>
                        <p className="font-medium text-foreground text-sm">High Contrast</p>
                        <p className="text-xs text-muted-foreground">
                          Increase contrast for better readability
                        </p>
                      </div>
                      <Switch />
                    </div>
                    <div className="flex items-center justify-between p-4 rounded-xl hover:bg-muted/30 transition-colors">
                      <div>
                        <p className="font-medium text-foreground text-sm">Large Text</p>
                        <p className="text-xs text-muted-foreground">
                          Increase base font size across the application
                        </p>
                      </div>
                      <Switch />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

export default Settings;
