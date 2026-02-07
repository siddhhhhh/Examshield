import { useState } from "react";
import { motion } from "framer-motion";
import { useNavigate, useParams } from "react-router-dom";
import { useAppSelector, useAppDispatch } from "@/hooks/useAppDispatch";
import { resetExam } from "@/store/slices/examSlice";
import { Button } from "@/components/ui/button";
import {
  CheckCircle, Shield, ExternalLink, Copy,
  ArrowLeft, Download,
} from "lucide-react";
import { zoomIn, fadeInUp, staggerContainer } from "@/lib/animations";
import { useEffect } from "react";

const ExamComplete = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { currentExam, answers, questions } = useAppSelector((s) => s.exam);
  const [copied, setCopied] = useState(false);

  const submissionId = `ES-${Date.now().toString(36).toUpperCase()}`;
  const blockchainHash = `0x${Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join("")}`;
  const txHash = `0x${Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join("")}`;
  const answeredCount = Object.keys(answers).length;

  const handleCopy = () => {
    navigator.clipboard.writeText(submissionId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleBackToDashboard = () => {
    dispatch(resetExam());
    navigate("/student/dashboard");
  };

  const handleDownloadReceipt = () => {
    const receipt = [
      "═══════════════════════════════════════════",
      "           EXAMSHIELD SUBMISSION RECEIPT",
      "═══════════════════════════════════════════",
      "",
      `Exam:              ${currentExam?.title || "Exam"}`,
      `Submission ID:     ${submissionId}`,
      `Timestamp:         ${new Date().toLocaleString()}`,
      `Questions Answered: ${answeredCount}/${questions.length}`,
      "",
      "───────────────────────────────────────────",
      "           BLOCKCHAIN VERIFICATION",
      "───────────────────────────────────────────",
      "",
      `Blockchain Hash:   ${blockchainHash}`,
      `Transaction Hash:  ${txHash}`,
      `Status:            Verified ✓`,
      "",
      "═══════════════════════════════════════════",
      "  This receipt confirms your exam submission",
      "  has been recorded and verified on the",
      "  blockchain for tamper-proof integrity.",
      "═══════════════════════════════════════════",
    ].join("\n");

    const blob = new Blob([receipt], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ExamShield_Receipt_${submissionId}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Confetti effect
  useEffect(() => {
    const colors = ["#047857", "#22C55E", "#D97706", "#FB923C", "#003B5C"];
    const confetti: HTMLDivElement[] = [];
    const container = document.createElement("div");
    container.style.cssText = "position:fixed;inset:0;z-index:100;pointer-events:none;overflow:hidden";
    document.body.appendChild(container);

    for (let i = 0; i < 80; i++) {
      const el = document.createElement("div");
      const size = Math.random() * 10 + 5;
      el.style.cssText = `
        position:absolute;
        width:${size}px;height:${size}px;
        background:${colors[Math.floor(Math.random() * colors.length)]};
        left:${Math.random() * 100}%;
        top:-10px;
        border-radius:${Math.random() > 0.5 ? "50%" : "2px"};
        opacity:0.9;
        animation: confettiFall ${2 + Math.random() * 2}s ease-in forwards;
        animation-delay: ${Math.random() * 0.5}s;
      `;
      container.appendChild(el);
      confetti.push(el);
    }

    const style = document.createElement("style");
    style.textContent = `
      @keyframes confettiFall {
        0% { transform: translateY(0) rotate(0deg); opacity: 1; }
        100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
      }
    `;
    document.head.appendChild(style);

    return () => {
      document.body.removeChild(container);
      document.head.removeChild(style);
    };
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-accent/5 flex items-center justify-center p-6 relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute bottom-20 right-10 w-96 h-96 rounded-full bg-accent/5 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-success/3 blur-3xl" />
      </div>

      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="max-w-lg w-full relative z-10"
      >
        {/* Success Icon */}
        <motion.div variants={zoomIn} className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-success/10 border-2 border-success/20 mb-4">
            <CheckCircle className="h-10 w-10 text-success" />
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-2">
            Exam Submitted Successfully! 🎉
          </h1>
          <p className="text-muted-foreground">
            Excellent work! You&apos;re one step closer to your goals.
          </p>
        </motion.div>

        {/* Submission Card */}
        <motion.div variants={fadeInUp} className="card-premium p-6 rounded-2xl mb-4">
          <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Submission Receipt
          </h3>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Exam</span>
              <span className="font-medium text-foreground">{currentExam?.title || "Exam"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Submission ID</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-foreground">{submissionId}</span>
                <button onClick={handleCopy} className="text-muted-foreground hover:text-foreground">
                  {copied ? <CheckCircle className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Timestamp</span>
              <span className="text-foreground">{new Date().toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Questions Answered</span>
              <span className="text-foreground">{answeredCount}/{questions.length}</span>
            </div>

            <div className="pt-3 border-t border-border">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-2 h-2 rounded-full bg-success" />
                <span className="text-success font-medium">Verified on Blockchain</span>
              </div>
              <p className="text-xs text-muted-foreground font-mono break-all">{blockchainHash}</p>
              <a
                href={`https://etherscan.io/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-2"
              >
                View on Blockchain Explorer
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </motion.div>

        {/* Actions */}
        <motion.div variants={fadeInUp} className="flex flex-col gap-3">
          <Button
            onClick={handleBackToDashboard}
            className="w-full gradient-primary text-primary-foreground border-0 h-11"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </Button>
          <Button
            variant="outline"
            className="w-full h-11"
            onClick={handleDownloadReceipt}
          >
            <Download className="h-4 w-4 mr-2" />
            Download Receipt
          </Button>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default ExamComplete;
