import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Activity, Users as UsersIcon, Shield, Database,
  CheckCircle, ExternalLink, Search,
} from "lucide-react";
import { AnimatedCounter } from "@/components/shared/AnimatedCounter";
import { Input } from "@/components/ui/input";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { users } from "@/data/mockData";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, LineChart, Line,
} from "recharts";
import { staggerContainer, fadeInUp } from "@/lib/animations";

const examFrequencyData = [
  { month: "Jan", count: 12 }, { month: "Feb", count: 19 },
  { month: "Mar", count: 15 }, { month: "Apr", count: 25 },
  { month: "May", count: 32 }, { month: "Jun", count: 28 },
];

const integrityFlagsData = [
  { month: "Jan", flags: 2 }, { month: "Feb", flags: 5 },
  { month: "Mar", flags: 3 }, { month: "Apr", flags: 1 },
  { month: "May", flags: 4 }, { month: "Jun", flags: 2 },
];

const AdminDashboard = () => {
  const { blockchainRecords, exams, examAttempts } = useAppSelector((s) => s.data);

  const stats = [
    { label: "Active Sessions", value: 127, icon: Activity, color: "text-success" },
    { label: "Total Users", value: users.length, icon: UsersIcon, color: "text-primary" },
    { label: "Total Exams", value: exams.length, icon: Shield, color: "text-success" },
    { label: "Total Attempts", value: examAttempts.length, icon: Database, color: "text-primary" },
  ];

  return (
    <DashboardLayout>
      <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="space-y-6 max-w-7xl mx-auto">
        <motion.div variants={fadeInUp}>
          <h1 className="text-2xl font-bold text-foreground">Admin Dashboard</h1>
          <p className="text-muted-foreground">System overview and management</p>
        </motion.div>

        <motion.div variants={fadeInUp} className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {stats.map((stat, i) => (
            <Card key={i} className="hover-lift card-premium border-0">
              <CardContent className="p-5">
                <stat.icon className={`h-5 w-5 ${stat.color} mb-2`} />
                <div className="text-2xl font-bold text-foreground"><AnimatedCounter to={stat.value} /></div>
                <p className="text-xs text-muted-foreground mt-1">{stat.label}</p>
              </CardContent>
            </Card>
          ))}
        </motion.div>

        <motion.div variants={fadeInUp} className="grid md:grid-cols-2 gap-4">
          <Card className="card-premium border-0">
            <CardHeader><CardTitle className="text-base">Exam Frequency</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={examFrequencyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(215, 16%, 47%)" strokeOpacity={0.15} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: "hsl(215, 16%, 47%)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: "hsl(215, 16%, 47%)" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: "12px", border: "1px solid hsl(40, 15%, 88%)", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                  <Bar dataKey="count" fill="hsl(162, 94%, 24%)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card className="card-premium border-0">
            <CardHeader><CardTitle className="text-base">Integrity Flags Over Time</CardTitle></CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={integrityFlagsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(215, 16%, 47%)" strokeOpacity={0.15} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: "hsl(215, 16%, 47%)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: "hsl(215, 16%, 47%)" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: "12px", border: "1px solid hsl(40, 15%, 88%)", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }} />
                  <Line type="monotone" dataKey="flags" stroke="hsl(201, 100%, 18%)" strokeWidth={2.5} dot={{ fill: "hsl(201, 100%, 18%)", r: 4 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={fadeInUp}>
          <Card className="card-premium border-0">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-lg">User Management</CardTitle>
              <div className="relative w-48 sm:w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Search users..." className="pl-9 h-9" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="text-left py-3 px-2 font-medium">User</th>
                      <th className="text-left py-3 px-2 font-medium hidden md:table-cell">Email</th>
                      <th className="text-left py-3 px-2 font-medium">Role</th>
                      <th className="text-left py-3 px-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id} className="border-b border-border last:border-0 hover:bg-muted/50 transition-colors">
                        <td className="py-3 px-2">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full overflow-hidden shrink-0">
                              {user.avatar ? (
                                <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full gradient-primary flex items-center justify-center text-primary-foreground text-xs font-medium">{user.name.charAt(0)}</div>
                              )}
                            </div>
                            <span className="font-medium text-foreground">{user.name}</span>
                          </div>
                        </td>
                        <td className="py-3 px-2 text-muted-foreground hidden md:table-cell">{user.email}</td>
                        <td className="py-3 px-2">
                          <Badge variant="outline" className={`capitalize ${
                            user.role === "admin" ? "border-destructive/30 text-destructive" :
                            user.role === "instructor" ? "border-secondary/30 text-secondary" :
                            "border-primary/30 text-primary"
                          }`}>{user.role}</Badge>
                        </td>
                        <td className="py-3 px-2">
                          <Badge variant={user.status === "active" ? "default" : "secondary"} className={user.status === "active" ? "bg-success text-success-foreground border-0" : ""}>
                            {user.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={fadeInUp}>
          <Card className="card-premium border-0">
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-lg">Blockchain Verification</CardTitle>
              <Button variant="outline" size="sm">Anchor New Batch</Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {blockchainRecords.map((record) => (
                <div key={record.id} className="flex items-center gap-3 p-3 rounded-xl bg-muted/50">
                  <CheckCircle className="h-4 w-4 text-success shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{record.studentName} — {record.examTitle}</p>
                    <p className="text-xs text-muted-foreground font-mono truncate">{record.hash}</p>
                  </div>
                  <Button variant="ghost" size="sm" className="text-primary shrink-0" asChild>
                    <a href={`https://etherscan.io/tx/${record.txHash}`} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                </div>
              ))}
              {blockchainRecords.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">No blockchain records yet</p>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

export default AdminDashboard;
