import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Activity, Server, Database, Cpu, HardDrive, Wifi,
  CheckCircle, AlertTriangle, XCircle, Clock, TrendingUp,
} from "lucide-react";
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, AreaChart, Area,
} from "recharts";
import { staggerContainer, fadeInUp } from "@/lib/animations";

const systemMetrics = [
  { time: "00:00", cpu: 45, memory: 62, disk: 38, network: 12 },
  { time: "04:00", cpu: 52, memory: 68, disk: 40, network: 15 },
  { time: "08:00", cpu: 78, memory: 75, disk: 42, network: 28 },
  { time: "12:00", cpu: 65, memory: 70, disk: 41, network: 22 },
  { time: "16:00", cpu: 82, memory: 80, disk: 43, network: 35 },
  { time: "20:00", cpu: 58, memory: 65, disk: 39, network: 18 },
];

const requestData = [
  { hour: "00:00", requests: 120, errors: 2 },
  { hour: "04:00", requests: 95, errors: 1 },
  { hour: "08:00", requests: 450, errors: 5 },
  { hour: "12:00", requests: 680, errors: 8 },
  { hour: "16:00", requests: 520, errors: 4 },
  { hour: "20:00", requests: 380, errors: 3 },
];

const Health = () => {
  const services = [
    { name: "API Server", status: "healthy", uptime: "99.9%", latency: "12ms", icon: Server },
    { name: "Database", status: "healthy", uptime: "99.8%", latency: "5ms", icon: Database },
    { name: "Blockchain Node", status: "healthy", uptime: "99.7%", latency: "245ms", icon: Activity },
    { name: "File Storage", status: "warning", uptime: "98.5%", latency: "18ms", icon: HardDrive },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "healthy":
        return "bg-success text-success-foreground border-0";
      case "warning":
        return "bg-accent text-accent-foreground border-0";
      case "error":
        return "bg-destructive text-destructive-foreground border-0";
      default:
        return "";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "healthy":
        return <CheckCircle className="h-4 w-4" />;
      case "warning":
        return <AlertTriangle className="h-4 w-4" />;
      case "error":
        return <XCircle className="h-4 w-4" />;
      default:
        return null;
    }
  };

  return (
    <DashboardLayout>
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="space-y-6 max-w-7xl mx-auto"
      >
        <motion.div variants={fadeInUp}>
          <h1 className="text-2xl font-bold text-foreground">System Health</h1>
          <p className="text-muted-foreground">Monitor system performance and service status</p>
        </motion.div>

        {/* Service Status Cards */}
        <motion.div variants={fadeInUp} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {services.map((service, i) => (
            <Card key={i} className="hover-lift card-premium border-0">
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <service.icon className="h-5 w-5 text-primary" />
                  <Badge className={getStatusColor(service.status)}>
                    {getStatusIcon(service.status)}
                    <span className="ml-1 capitalize">{service.status}</span>
                  </Badge>
                </div>
                <h3 className="font-semibold text-foreground mb-2">{service.name}</h3>
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>Uptime:</span>
                    <span className="font-medium text-foreground">{service.uptime}</span>
                  </div>
                  <div className="flex items-center justify-between text-muted-foreground">
                    <span>Latency:</span>
                    <span className="font-medium text-foreground">{service.latency}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </motion.div>

        {/* System Metrics */}
        <motion.div variants={fadeInUp} className="grid md:grid-cols-2 gap-4">
          <Card className="card-premium border-0">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Cpu className="h-4 w-4" />
                System Resources (24h)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={systemMetrics}>
                  <defs>
                    <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(162, 94%, 24%)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(162, 94%, 24%)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorMemory" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(201, 100%, 18%)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="hsl(201, 100%, 18%)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(215, 16%, 47%)" strokeOpacity={0.15} />
                  <XAxis dataKey="time" tick={{ fontSize: 11, fill: "hsl(215, 16%, 47%)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(215, 16%, 47%)" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid hsl(40, 15%, 88%)",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cpu"
                    stroke="hsl(162, 94%, 24%)"
                    fillOpacity={1}
                    fill="url(#colorCpu)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="memory"
                    stroke="hsl(201, 100%, 18%)"
                    fillOpacity={1}
                    fill="url(#colorMemory)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
              <div className="flex items-center justify-center gap-6 mt-4 text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-[hsl(162,94%,24%)]" />
                  <span className="text-muted-foreground">CPU Usage</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-[hsl(201,100%,18%)]" />
                  <span className="text-muted-foreground">Memory Usage</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="card-premium border-0">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Request Volume (24h)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={requestData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(215, 16%, 47%)" strokeOpacity={0.15} />
                  <XAxis dataKey="hour" tick={{ fontSize: 11, fill: "hsl(215, 16%, 47%)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "hsl(215, 16%, 47%)" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      border: "1px solid hsl(40, 15%, 88%)",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                    }}
                  />
                  <Bar dataKey="requests" fill="hsl(162, 94%, 24%)" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="errors" fill="hsl(0, 84%, 60%)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              <div className="flex items-center justify-center gap-6 mt-4 text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-[hsl(162,94%,24%)]" />
                  <span className="text-muted-foreground">Requests</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-[hsl(0,84%,60%)]" />
                  <span className="text-muted-foreground">Errors</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Current Metrics */}
        <motion.div variants={fadeInUp} className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="hover-lift card-premium border-0">
            <CardContent className="p-5">
              <Cpu className="h-5 w-5 text-primary mb-2" />
              <div className="text-2xl font-bold text-foreground">65%</div>
              <p className="text-xs text-muted-foreground mt-1">CPU Usage</p>
            </CardContent>
          </Card>
          <Card className="hover-lift card-premium border-0">
            <CardContent className="p-5">
              <Database className="h-5 w-5 text-secondary mb-2" />
              <div className="text-2xl font-bold text-foreground">72%</div>
              <p className="text-xs text-muted-foreground mt-1">Memory Usage</p>
            </CardContent>
          </Card>
          <Card className="hover-lift card-premium border-0">
            <CardContent className="p-5">
              <HardDrive className="h-5 w-5 text-accent mb-2" />
              <div className="text-2xl font-bold text-foreground">41%</div>
              <p className="text-xs text-muted-foreground mt-1">Disk Usage</p>
            </CardContent>
          </Card>
          <Card className="hover-lift card-premium border-0">
            <CardContent className="p-5">
              <Wifi className="h-5 w-5 text-success mb-2" />
              <div className="text-2xl font-bold text-foreground">23ms</div>
              <p className="text-xs text-muted-foreground mt-1">Avg Latency</p>
            </CardContent>
          </Card>
        </motion.div>

        {/* System Information */}
        <motion.div variants={fadeInUp}>
          <Card className="card-premium border-0">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="h-5 w-5" />
                System Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between py-2 border-b border-border">
                    <span className="text-sm text-muted-foreground">System Uptime</span>
                    <span className="text-sm font-medium text-foreground">127 days, 14 hours</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-border">
                    <span className="text-sm text-muted-foreground">Total Requests (24h)</span>
                    <span className="text-sm font-medium text-foreground">2,145</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-border">
                    <span className="text-sm text-muted-foreground">Error Rate</span>
                    <span className="text-sm font-medium text-foreground">0.12%</span>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between py-2 border-b border-border">
                    <span className="text-sm text-muted-foreground">Active Sessions</span>
                    <span className="text-sm font-medium text-foreground">127</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-border">
                    <span className="text-sm text-muted-foreground">Database Connections</span>
                    <span className="text-sm font-medium text-foreground">45/100</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-sm text-muted-foreground">Last Backup</span>
                    <span className="text-sm font-medium text-foreground">2 hours ago</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

export default Health;
