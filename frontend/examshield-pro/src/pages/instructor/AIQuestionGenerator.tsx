import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import { motion, AnimatePresence } from "framer-motion";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Bot, Send, User, Sparkles, BookOpen, CheckCircle,
  Loader2, Plus, ArrowRight,
} from "lucide-react";
import { useAppSelector } from "@/hooks/useAppDispatch";
import type { Question } from "@/data/mockData";
import { staggerContainer, fadeInUp } from "@/lib/animations";
import { toast } from "@/hooks/use-toast";
import * as api from "@/lib/api";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  questions?: Question[];
}

// Note: This is a demo/template generator. In production, this would integrate with an AI service.
// For now, it generates template questions that can be saved to question banks.
// Hardcoded question templates organized by topic keywords (for demo purposes only)
const questionBank: Record<string, Record<string, Array<{ text: string; options?: string[]; correctAnswer?: number }>>> = {
  "data structure": {
    mcq: [
      { text: "Which data structure is best for implementing a priority queue?", options: ["Array", "Heap", "Stack", "Linked List"], correctAnswer: 1 },
      { text: "What is the space complexity of an adjacency matrix for a graph with V vertices?", options: ["O(V)", "O(V²)", "O(V+E)", "O(E)"], correctAnswer: 1 },
      { text: "Which sorting algorithm has the best average-case time complexity?", options: ["Bubble Sort", "Selection Sort", "Merge Sort", "Insertion Sort"], correctAnswer: 2 },
      { text: "What is the maximum number of nodes in a binary tree of height h?", options: ["2h", "2^h - 1", "2^(h+1) - 1", "h²"], correctAnswer: 2 },
      { text: "Which data structure is used in BFS traversal?", options: ["Stack", "Queue", "Priority Queue", "Deque"], correctAnswer: 1 },
      { text: "What is the time complexity of searching in a balanced BST?", options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"], correctAnswer: 1 },
      { text: "Which of the following is a self-balancing binary search tree?", options: ["Binary Tree", "AVL Tree", "Trie", "B-Heap"], correctAnswer: 1 },
      { text: "What is the worst-case time complexity of hash table lookup?", options: ["O(1)", "O(log n)", "O(n)", "O(n²)"], correctAnswer: 2 },
    ],
    "true-false": [
      { text: "A stack follows First-In-First-Out (FIFO) principle.", options: ["True", "False"], correctAnswer: 1 },
      { text: "AVL trees maintain a balance factor of -1, 0, or 1 for every node.", options: ["True", "False"], correctAnswer: 0 },
      { text: "A complete binary tree can be efficiently stored in an array.", options: ["True", "False"], correctAnswer: 0 },
      { text: "Graph traversal using DFS always finds the shortest path.", options: ["True", "False"], correctAnswer: 1 },
    ],
    essay: [
      { text: "Compare and contrast the time and space complexities of BFS and DFS. Provide examples of when each is preferred." },
      { text: "Explain how hash collisions are handled using chaining and open addressing. Discuss the trade-offs." },
      { text: "Describe the process of balancing an AVL tree after insertion. Include rotations with examples." },
      { text: "Discuss the advantages of using a B-tree over a binary search tree for database indexing." },
    ],
    others: [
      { text: "Draw the state of a min-heap after inserting the following elements in order: 15, 10, 20, 8, 12, 25, 5. Show each step." },
      { text: "Trace through Dijkstra's algorithm on a weighted graph of your choice with at least 6 vertices. Show the distance table at each step." },
    ],
  },
  "machine learning": {
    mcq: [
      { text: "Which algorithm is commonly used for classification tasks?", options: ["Linear Regression", "K-Means", "Logistic Regression", "PCA"], correctAnswer: 2 },
      { text: "What does overfitting mean in machine learning?", options: ["Model performs well on training and test data", "Model performs poorly on all data", "Model performs well on training but poorly on test data", "Model cannot be trained"], correctAnswer: 2 },
      { text: "Which of the following is an unsupervised learning algorithm?", options: ["Decision Tree", "K-Means Clustering", "SVM", "Naive Bayes"], correctAnswer: 1 },
      { text: "What is the purpose of a validation set?", options: ["To train the model", "To test the final model", "To tune hyperparameters", "To collect data"], correctAnswer: 2 },
      { text: "Which metric is most appropriate for imbalanced classification?", options: ["Accuracy", "F1-Score", "MSE", "R-squared"], correctAnswer: 1 },
    ],
    "true-false": [
      { text: "Gradient descent always converges to the global minimum.", options: ["True", "False"], correctAnswer: 1 },
      { text: "Random Forest is an ensemble learning method.", options: ["True", "False"], correctAnswer: 0 },
      { text: "PCA is a supervised dimensionality reduction technique.", options: ["True", "False"], correctAnswer: 1 },
    ],
    essay: [
      { text: "Explain the bias-variance tradeoff in machine learning. How does it affect model selection?" },
      { text: "Compare supervised and unsupervised learning with real-world examples of each." },
      { text: "Describe how a neural network learns through backpropagation. Include the role of activation functions." },
    ],
    others: [
      { text: "Given a confusion matrix with TP=80, FP=10, FN=15, TN=95, calculate Precision, Recall, F1-Score, and Accuracy. Show all work." },
    ],
  },
  "database": {
    mcq: [
      { text: "Which normal form eliminates transitive dependencies?", options: ["1NF", "2NF", "3NF", "BCNF"], correctAnswer: 2 },
      { text: "What does ACID stand for in database transactions?", options: ["Atomicity, Consistency, Isolation, Durability", "Access, Control, Integrity, Data", "Atomicity, Control, Isolation, Data", "Access, Consistency, Integrity, Durability"], correctAnswer: 0 },
      { text: "Which SQL command is used to remove all rows from a table without deleting the table?", options: ["DELETE", "DROP", "TRUNCATE", "REMOVE"], correctAnswer: 2 },
      { text: "What type of join returns all rows from both tables?", options: ["INNER JOIN", "LEFT JOIN", "RIGHT JOIN", "FULL OUTER JOIN"], correctAnswer: 3 },
    ],
    "true-false": [
      { text: "A foreign key can reference a non-primary key column.", options: ["True", "False"], correctAnswer: 1 },
      { text: "Indexes always improve query performance.", options: ["True", "False"], correctAnswer: 1 },
      { text: "A view in SQL stores data physically.", options: ["True", "False"], correctAnswer: 1 },
    ],
    essay: [
      { text: "Explain the concept of database normalization. Discuss 1NF through BCNF with examples." },
      { text: "Compare SQL and NoSQL databases. When would you choose one over the other?" },
    ],
    others: [
      { text: "Write SQL queries to: (a) Find the second highest salary, (b) Find duplicate records, (c) Perform a self-join to find employees and their managers." },
    ],
  },
  "operating system": {
    mcq: [
      { text: "Which scheduling algorithm may cause starvation?", options: ["Round Robin", "FCFS", "Shortest Job First", "Multilevel Queue"], correctAnswer: 2 },
      { text: "What is thrashing in operating systems?", options: ["CPU overheating", "Excessive paging activity", "Disk failure", "Network congestion"], correctAnswer: 1 },
      { text: "Which of the following is NOT a necessary condition for deadlock?", options: ["Mutual Exclusion", "Hold and Wait", "Preemption", "Circular Wait"], correctAnswer: 2 },
      { text: "What is the purpose of a TLB (Translation Lookaside Buffer)?", options: ["Cache disk data", "Speed up virtual-to-physical address translation", "Store process control blocks", "Manage I/O requests"], correctAnswer: 1 },
    ],
    "true-false": [
      { text: "A process and a thread share the same address space.", options: ["True", "False"], correctAnswer: 1 },
      { text: "Semaphores can be used to solve the producer-consumer problem.", options: ["True", "False"], correctAnswer: 0 },
      { text: "Virtual memory allows programs larger than physical memory to run.", options: ["True", "False"], correctAnswer: 0 },
    ],
    essay: [
      { text: "Explain the differences between preemptive and non-preemptive CPU scheduling algorithms with examples." },
      { text: "Describe deadlock prevention, avoidance, and detection strategies with examples." },
    ],
    others: [
      { text: "Given processes P1(0,5), P2(1,3), P3(2,8), P4(3,6) with arrival time and burst time, calculate average waiting time and turnaround time for FCFS and SJF scheduling." },
    ],
  },
  "network": {
    mcq: [
      { text: "Which layer of the OSI model handles routing?", options: ["Data Link", "Network", "Transport", "Session"], correctAnswer: 1 },
      { text: "What protocol is used for secure web browsing?", options: ["HTTP", "FTP", "HTTPS", "SMTP"], correctAnswer: 2 },
      { text: "What is the default subnet mask for a Class B IP address?", options: ["255.0.0.0", "255.255.0.0", "255.255.255.0", "255.255.255.255"], correctAnswer: 1 },
    ],
    "true-false": [
      { text: "TCP is a connectionless protocol.", options: ["True", "False"], correctAnswer: 1 },
      { text: "DNS translates domain names to IP addresses.", options: ["True", "False"], correctAnswer: 0 },
    ],
    essay: [
      { text: "Compare TCP and UDP protocols. Discuss use cases for each with real-world examples." },
      { text: "Explain the three-way handshake process in TCP connection establishment." },
    ],
    others: [
      { text: "Given the IP address 192.168.10.0/26, calculate: (a) Number of subnets, (b) Hosts per subnet, (c) Valid host ranges for the first 3 subnets." },
    ],
  },
};

function findTopicQuestions(topic: string): Record<string, Array<{ text: string; options?: string[]; correctAnswer?: number }>> | null {
  const lowerTopic = topic.toLowerCase();
  for (const [key, value] of Object.entries(questionBank)) {
    if (lowerTopic.includes(key) || key.includes(lowerTopic)) {
      return value;
    }
  }
  // Fallback: check partial matches
  for (const [key, value] of Object.entries(questionBank)) {
    const keywords = key.split(" ");
    if (keywords.some(kw => lowerTopic.includes(kw))) {
      return value;
    }
  }
  return null;
}

function generateQuestions(
  topic: string,
  type: Question["type"],
  difficulty: Question["difficulty"],
  marks: number,
  count: number,
  existingExamId: string
): { questions: Question[]; message: string } {
  const topicData = findTopicQuestions(topic);

  if (!topicData || !topicData[type] || topicData[type].length === 0) {
    // Fallback: generate generic questions
    const fallbackQuestions: Question[] = Array.from({ length: count }, (_, i) => ({
      id: crypto.randomUUID(),
      examId: existingExamId,
      type,
      text: `[${topic}] ${type === "mcq" ? "MCQ" : type === "true-false" ? "True/False" : type === "essay" ? "Essay" : "Question"} ${i + 1}: Explain the key concepts of ${topic} related to ${difficulty} level topics.`,
      ...(type === "mcq" ? { options: ["Option A", "Option B", "Option C", "Option D"], correctAnswer: 0 } : {}),
      ...(type === "true-false" ? { options: ["True", "False"], correctAnswer: 0 } : {}),
      difficulty,
      points: marks,
    }));
    return {
      questions: fallbackQuestions,
      message: `I generated ${count} ${difficulty} ${type.toUpperCase()} question${count > 1 ? "s" : ""} on **${topic}** (${marks} marks each). These are template questions — you can edit them in the Question Bank.`,
    };
  }

  const available = topicData[type];
  const selectedCount = Math.min(count, available.length);
  const shuffled = [...available].sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, selectedCount);

  const questions: Question[] = selected.map((q) => ({
    id: crypto.randomUUID(),
    examId: existingExamId,
    type,
    text: q.text,
    ...(q.options ? { options: q.options } : {}),
    ...(q.correctAnswer !== undefined ? { correctAnswer: q.correctAnswer } : {}),
    difficulty,
    points: marks,
  }));

  return {
    questions,
    message: `I've generated **${questions.length} ${difficulty} ${type.toUpperCase()} question${questions.length > 1 ? "s" : ""}** on **${topic}** (${marks} marks each). They've been added to your Question Bank! Here they are:`,
  };
}

const AIQuestionGenerator = () => {
  const accessToken = useAppSelector((s) => s.auth.accessToken);
  const [questionBanks, setQuestionBanks] = useState<api.ApiQuestionBank[]>([]);
  const [selectedBankId, setSelectedBankId] = useState<string>("");

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: `Hello! I'm your **AI Question Generator** powered by Gemini. I create exam questions from your course topics.

**How to use:**
1. Select a **Question Bank**
2. Enter a **topic** (e.g. Data Structures, Machine Learning)
3. Choose **type** (MCQ, True/False, Essay, Others), **difficulty**, **marks**, and **count**
4. Click **Generate** — questions are added to your bank in **markdown** format

All content is kept in **markdown** for easy editing and readability.`,
    },
  ]);
  const [isGenerating, setIsGenerating] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Input state
  const [topic, setTopic] = useState("");
  const [type, setType] = useState<Question["type"]>("mcq");
  const [difficulty, setDifficulty] = useState<Question["difficulty"]>("medium");
  const [marks, setMarks] = useState("4");
  const [count, setCount] = useState("3");

  useEffect(() => {
    const fetchBanks = async () => {
      if (!accessToken) return;
      try {
        const list = await api.listQuestionBanks(accessToken);
        setQuestionBanks(list);
        if (list.length > 0 && !selectedBankId) {
          setSelectedBankId(list[0].id);
        }
      } catch {
        toast({ title: "Failed to load question banks", variant: "destructive" });
      }
    };
    void fetchBanks();
  }, [accessToken, selectedBankId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleGenerate = async () => {
    if (!topic.trim()) {
      toast({ title: "Please enter a topic", variant: "destructive" });
      return;
    }
    if (!selectedBankId || !accessToken) {
      toast({ title: "Please select a question bank", variant: "destructive" });
      return;
    }

    const marksNum = parseInt(marks) || 4;
    const countNum = Math.min(parseInt(count) || 3, 20);

    // Add user message
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: `Generate ${countNum} ${difficulty} ${type.toUpperCase()} question${countNum > 1 ? "s" : ""} on "${topic}" worth ${marksNum} marks each.`,
    };

    setMessages((prev) => [...prev, userMsg]);
    setIsGenerating(true);

    try {
      // Call Gemini API
      const UI_TYPE_TO_API: Record<Question["type"], string> = {
        mcq: "multiple_choice",
        "true-false": "true_false",
        essay: "essay",
        others: "short_answer",
      };
      const DIFF_API = (d: Question["difficulty"]) => (d === "easy" ? 1 : d === "hard" ? 3 : 2);

      const response = await api.generateQuestions(accessToken, {
        topic: topic.trim(),
        count: countNum,
        questionType: UI_TYPE_TO_API[type] as any,
        difficultyLevel: DIFF_API(difficulty),
      });

      const generatedQuestions = response.questions.map((q): Question => ({
        id: crypto.randomUUID(),
        examId: selectedBankId,
        type,
        text: q.questionText,
        options: Array.isArray(q.options) ? q.options : undefined,
        correctAnswer: typeof q.correctAnswer === "number" ? q.correctAnswer : undefined,
        difficulty,
        points: q.points ?? marksNum,
      }));

      // Save to backend question bank
      for (const q of generatedQuestions) {
        await api.createQuestion(accessToken, {
          questionBankId: selectedBankId,
          questionText: q.text,
          questionType: UI_TYPE_TO_API[q.type],
          difficultyLevel: DIFF_API(q.difficulty),
          points: q.points,
          options: q.options ?? undefined,
          correctAnswer: q.correctAnswer,
        });
      }

      const assistantMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: `I've generated **${generatedQuestions.length} ${difficulty} ${type.toUpperCase()} question${generatedQuestions.length > 1 ? "s" : ""}** on **${topic}** (${marksNum} marks each) using **Gemini**. They've been added to your Question Bank in markdown format.`,
        questions: generatedQuestions,
      };

      setMessages((prev) => [...prev, assistantMsg]);
      setIsGenerating(false);
      setTopic("");

      toast({
        title: "Questions Generated!",
        description: `${generatedQuestions.length} question${generatedQuestions.length > 1 ? "s" : ""} added to the Question Bank.`,
      });
    } catch (e) {
      toast({
        title: "Failed to generate questions",
        description: e instanceof Error ? e.message : "Unknown error. Please check if Gemini API is configured.",
        variant: "destructive",
      });
      setIsGenerating(false);
    }
  };

  return (
    <DashboardLayout>
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="max-w-4xl mx-auto h-[calc(100vh-8rem)] flex flex-col"
      >
        <motion.div variants={fadeInUp} className="mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Bot className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">AI Question Generator</h1>
              <p className="text-muted-foreground text-sm">Generate exam questions from your course topics</p>
            </div>
          </div>
        </motion.div>

        {/* Chat Messages */}
        <motion.div variants={fadeInUp} className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2">
          <AnimatePresence mode="popLayout">
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  msg.role === "assistant" ? "bg-primary/10" : "bg-secondary/10"
                }`}>
                  {msg.role === "assistant" ? (
                    <Bot className="h-4 w-4 text-primary" />
                  ) : (
                    <User className="h-4 w-4 text-secondary" />
                  )}
                </div>
                <div className={`max-w-[80%] ${msg.role === "user" ? "text-right" : ""}`}>
                  <div className={`inline-block p-4 rounded-2xl text-sm leading-relaxed prose prose-sm dark:prose-invert max-w-none ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground rounded-tr-md prose-p:text-primary-foreground [&_*]:text-primary-foreground"
                      : "bg-card border border-border rounded-tl-md"
                  }`}>
                    {msg.role === "assistant" ? (
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    ) : (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    )}
                  </div>

                  {/* Generated questions display */}
                  {msg.questions && msg.questions.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {msg.questions.map((q, i) => (
                        <Card key={q.id} className="card-premium border-0 text-left">
                          <CardContent className="p-3">
                            <div className="flex items-start gap-2">
                              <div className="w-6 h-6 rounded-md bg-primary/10 flex items-center justify-center shrink-0 text-xs font-bold text-primary">
                                {i + 1}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <Badge variant="outline" className="text-xs capitalize">{q.type}</Badge>
                                  <Badge variant="outline" className="text-xs capitalize">{q.difficulty}</Badge>
                                  <span className="text-xs text-muted-foreground">{q.points} pts</span>
                                </div>
                                <div className="text-sm text-foreground prose prose-sm dark:prose-invert max-w-none [&_p]:my-0.5">
                                  <ReactMarkdown>{q.text}</ReactMarkdown>
                                </div>
                                {q.options && (
                                  <div className="mt-2 space-y-1">
                                    {q.options.map((opt, oi) => (
                                      <div key={oi} className={`text-xs px-2 py-1 rounded ${
                                        q.correctAnswer === oi
                                          ? "bg-success/10 text-success border border-success/20"
                                          : "text-muted-foreground"
                                      }`}>
                                        {String.fromCharCode(65 + oi)}. {opt}
                                        {q.correctAnswer === oi && " ✓"}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                      <div className="flex items-center gap-2 text-xs text-success">
                        <CheckCircle className="h-3.5 w-3.5" />
                        <span>Added to Question Bank</span>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {isGenerating && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex gap-3"
            >
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Bot className="h-4 w-4 text-primary" />
              </div>
              <div className="p-4 rounded-2xl rounded-tl-md bg-card border border-border">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing course materials and generating questions...</span>
                </div>
              </div>
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </motion.div>

        {/* Input Area */}
        <motion.div variants={fadeInUp} className="card-premium p-4 rounded-2xl border-0">
          {questionBanks.length > 0 && (
            <div className="mb-3">
              <label className="text-xs text-muted-foreground mb-1 block">Question Bank</label>
              <Select value={selectedBankId} onValueChange={setSelectedBankId}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Select question bank" />
                </SelectTrigger>
                <SelectContent>
                  {questionBanks.map((bank) => (
                    <SelectItem key={bank.id} value={bank.id}>
                      {bank.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {questionBanks.length === 0 && (
            <div className="mb-3 p-3 rounded-lg bg-accent/5 border border-accent/20">
              <p className="text-xs text-muted-foreground">
                No question banks found. Create one in the Question Bank page first.
              </p>
            </div>
          )}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Type</label>
              <Select value={type} onValueChange={(v) => setType(v as Question["type"])}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mcq">MCQ</SelectItem>
                  <SelectItem value="true-false">True/False</SelectItem>
                  <SelectItem value="essay">Essay</SelectItem>
                  <SelectItem value="others">Others</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Difficulty</label>
              <Select value={difficulty} onValueChange={(v) => setDifficulty(v as Question["difficulty"])}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="easy">Easy</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="hard">Hard</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Marks Each</label>
              <Input
                type="number"
                min={1}
                max={50}
                value={marks}
                onChange={(e) => setMarks(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Count</label>
              <Input
                type="number"
                min={1}
                max={10}
                value={count}
                onChange={(e) => setCount(e.target.value)}
                className="h-9 text-sm"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <Input
              placeholder="Enter topic (e.g., Data Structures, Machine Learning, Database Systems...)"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !isGenerating && handleGenerate()}
              className="flex-1"
              disabled={isGenerating}
            />
            <Button
              onClick={handleGenerate}
              disabled={isGenerating || !topic.trim()}
              className="gradient-primary text-primary-foreground border-0 gap-2"
            >
              {isGenerating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Generate
            </Button>
          </div>

          <div className="flex flex-wrap gap-2 mt-3">
            <span className="text-xs text-muted-foreground">Quick topics:</span>
            {["Data Structures", "Machine Learning", "Database Systems", "Operating Systems", "Computer Networks"].map((t) => (
              <button
                key={t}
                onClick={() => setTopic(t)}
                className="text-xs px-2 py-1 rounded-full bg-muted hover:bg-muted/80 text-muted-foreground hover:text-foreground transition-colors"
              >
                {t}
              </button>
            ))}
          </div>
        </motion.div>
      </motion.div>
    </DashboardLayout>
  );
};

export default AIQuestionGenerator;
