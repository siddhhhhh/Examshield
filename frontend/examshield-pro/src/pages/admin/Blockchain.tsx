import { useState } from "react";
import { motion } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Link2, Search, ExternalLink, CheckCircle, Clock, RefreshCw,
  Download, Filter, Hash, FileText, Calendar, User,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppSelector } from "@/hooks/useAppDispatch";
import { blockchainRecords } from "@/data/mockData";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";

const Blockchain = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const filteredRecords = blockchainRecords.filter((record) => {
    const matchesSearch =
      record.studentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      record.examTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      record.hash.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  const totalRecords = blockchainRecords.length;
  const verifiedRecords = blockchainRecords.length; // All records are verified in mock data

  const handleVerify = (recordId: string) => {
    toast({
      title: "Verification initiated",
      description: "Blockchain verification in progress...",
    });
  };

  const handleExport = () => {
    toast({
      title: "Export started",
      description: "Downloading blockchain records...",
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const truncateHash = (hash: string, length: number = 20) => {
    if (hash.length <= length) return hash;
    return `${hash.substring(0, length)}...${hash.substring(hash.length - 8)}`;
  };

  return (
    <DashboardLayout>
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="space-y-6 max-w-7xl mx-auto"
      >
        <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Blockchain Management</h1>
            <p className="text-muted-foreground">View and manage blockchain verification records</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4 mr-2" /> Export
            </Button>
            <Button variant="outline" onClick={() => toast({ title: "Refreshing...", description: "Fetching latest records" })}>
              <RefreshCw className="h-4 w-4 mr-2" /> Refresh
            </Button>
          </div>
        </motion.div>

        {/* Stats Cards */}
        <motion.div variants={fadeInUp} className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="hover-lift card-premium border-0">
            <CardContent className="p-5">
              <Link2 className="h-5 w-5 text-primary mb-2" />
              <div className="text-2xl font-bold text-foreground">{totalRecords}</div>
              <p className="text-xs text-muted-foreground mt-1">Total Records</p>
            </CardContent>
          </Card>
          <Card className="hover-lift card-premium border-0">
            <CardContent className="p-5">
              <CheckCircle className="h-5 w-5 text-success mb-2" />
              <div className="text-2xl font-bold text-foreground">{verifiedRecords}</div>
              <p className="text-xs text-muted-foreground mt-1">Verified</p>
            </CardContent>
          </Card>
          <Card className="hover-lift card-premium border-0">
            <CardContent className="p-5">
              <Clock className="h-5 w-5 text-accent mb-2" />
              <div className="text-2xl font-bold text-foreground">0</div>
              <p className="text-xs text-muted-foreground mt-1">Pending</p>
            </CardContent>
          </Card>
          <Card className="hover-lift card-premium border-0">
            <CardContent className="p-5">
              <Hash className="h-5 w-5 text-secondary mb-2" />
              <div className="text-2xl font-bold text-foreground">100%</div>
              <p className="text-xs text-muted-foreground mt-1">Integrity Rate</p>
            </CardContent>
          </Card>
        </motion.div>

        {/* Filters */}
        <motion.div variants={fadeInUp}>
          <Card className="card-premium border-0">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search by student, exam, or hash..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full sm:w-[180px]">
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="verified">Verified</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Blockchain Records */}
        <motion.div variants={fadeInUp}>
          <Card className="card-premium border-0">
            <CardHeader>
              <CardTitle className="text-lg">Blockchain Records ({filteredRecords.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredRecords.map((record, i) => (
                  <motion.div
                    key={record.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="p-4 rounded-xl bg-muted/50 border border-border hover:bg-muted transition-colors"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                      <div className="flex-1 space-y-3">
                        <div className="flex items-start gap-3">
                          <CheckCircle className="h-5 w-5 text-success shrink-0 mt-0.5" />
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-2">
                              <div className="flex items-center gap-2">
                                <User className="h-4 w-4 text-muted-foreground" />
                                <span className="font-medium text-foreground">{record.studentName}</span>
                              </div>
                              <span className="hidden sm:inline text-muted-foreground">—</span>
                              <div className="flex items-center gap-2">
                                <FileText className="h-4 w-4 text-muted-foreground" />
                                <span className="text-foreground">{record.examTitle}</span>
                              </div>
                            </div>
                            <div className="space-y-2">
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                                <div className="flex items-center gap-2">
                                  <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                                  <span className="text-muted-foreground">Hash:</span>
                                  <code className="font-mono text-foreground bg-background px-2 py-0.5 rounded">
                                    {truncateHash(record.hash, 30)}
                                  </code>
                                </div>
                              </div>
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                                <div className="flex items-center gap-2">
                                  <Link2 className="h-3.5 w-3.5 text-muted-foreground" />
                                  <span className="text-muted-foreground">TX Hash:</span>
                                  <code className="font-mono text-foreground bg-background px-2 py-0.5 rounded">
                                    {truncateHash(record.txHash, 30)}
                                  </code>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Calendar className="h-3.5 w-3.5" />
                                <span>{formatDate(record.timestamp)}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 lg:flex-col lg:items-end">
                        <Badge className="bg-success text-success-foreground border-0">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          Verified
                        </Badge>
                        <Button
                          variant="outline"
                          size="sm"
                          asChild
                          className="text-primary"
                        >
                          <a
                            href={`https://etherscan.io/tx/${record.txHash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLink className="h-3.5 w-3.5 mr-1" />
                            View on Explorer
                          </a>
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
              {filteredRecords.length === 0 && (
                <div className="p-12 text-center">
                  <Link2 className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                  <p className="text-muted-foreground">No blockchain records found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Blockchain Info */}
        <motion.div variants={fadeInUp}>
          <Card className="card-premium border-0">
            <CardHeader>
              <CardTitle className="text-lg">Blockchain Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between py-2 border-b border-border">
                    <span className="text-sm text-muted-foreground">Network</span>
                    <span className="text-sm font-medium text-foreground">Ethereum Mainnet</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-border">
                    <span className="text-sm text-muted-foreground">Block Height</span>
                    <span className="text-sm font-medium text-foreground">18,542,321</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-border">
                    <span className="text-sm text-muted-foreground">Gas Price</span>
                    <span className="text-sm font-medium text-foreground">32 Gwei</span>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between py-2 border-b border-border">
                    <span className="text-sm text-muted-foreground">Last Verification</span>
                    <span className="text-sm font-medium text-foreground">2 minutes ago</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-border">
                    <span className="text-sm text-muted-foreground">Total Transactions</span>
                    <span className="text-sm font-medium text-foreground">{totalRecords}</span>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-sm text-muted-foreground">Node Status</span>
                    <Badge className="bg-success text-success-foreground border-0">
                      <CheckCircle className="h-3 w-3 mr-1" />
                      Connected
                    </Badge>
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

export default Blockchain;
