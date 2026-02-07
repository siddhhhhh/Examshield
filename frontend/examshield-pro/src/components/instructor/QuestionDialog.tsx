import { useState, useEffect } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2 } from "lucide-react";
import { type Question } from "@/data/mockData";

interface QuestionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  question: Question | null; // null = create new
  onSave: (question: Question) => void;
}

const emptyQuestion: Omit<Question, "id"> = {
  examId: "1",
  type: "mcq",
  text: "",
  options: ["", "", "", ""],
  correctAnswer: 0,
  difficulty: "medium",
  points: 4,
};

export const QuestionDialog = ({ open, onOpenChange, question, onSave }: QuestionDialogProps) => {
  const [form, setForm] = useState<Omit<Question, "id"> & { id?: string }>(emptyQuestion);

  useEffect(() => {
    if (question) {
      setForm({ ...question });
    } else {
      setForm({ ...emptyQuestion });
    }
  }, [question, open]);

  const handleSave = () => {
    const saved: Question = {
      ...form,
      id: form.id || crypto.randomUUID(),
    } as Question;
    onSave(saved);
    onOpenChange(false);
  };

  const updateOption = (index: number, value: string) => {
    const opts = [...(form.options || [])];
    opts[index] = value;
    setForm({ ...form, options: opts });
  };

  const addOption = () => {
    setForm({ ...form, options: [...(form.options || []), ""] });
  };

  const removeOption = (index: number) => {
    const opts = (form.options || []).filter((_, i) => i !== index);
    setForm({
      ...form,
      options: opts,
      correctAnswer: form.correctAnswer === index ? 0 : (form.correctAnswer as number) > index ? (form.correctAnswer as number) - 1 : form.correctAnswer,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{question ? "Edit Question" : "Add New Question"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {/* Question Text */}
          <div className="space-y-2">
            <Label>Question Text</Label>
            <textarea
              value={form.text}
              onChange={(e) => setForm({ ...form, text: e.target.value })}
              className="w-full h-24 px-3 py-2 bg-background border border-input rounded-lg text-sm resize-none focus:outline-none focus:ring-2 focus:ring-ring"
              placeholder="Enter your question..."
            />
          </div>

          {/* Type & Difficulty */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label>Type</Label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as Question["type"] })}
                className="w-full h-10 px-3 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="mcq">MCQ</option>
                <option value="true-false">True/False</option>
                <option value="essay">Essay</option>
                <option value="others">Others</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Difficulty</Label>
              <select
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value as Question["difficulty"] })}
                className="w-full h-10 px-3 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Points</Label>
              <Input
                type="number"
                min={1}
                value={form.points}
                onChange={(e) => setForm({ ...form, points: Number(e.target.value) })}
              />
            </div>
          </div>

          {/* Options (for MCQ / True-False) */}
          {(form.type === "mcq" || form.type === "true-false") && (
            <div className="space-y-3">
              <Label>Answer Options</Label>
              {(form.options || []).map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, correctAnswer: i })}
                    className={`w-8 h-8 rounded-lg border-2 flex items-center justify-center text-xs font-medium shrink-0 transition-all ${
                      form.correctAnswer === i
                        ? "bg-success border-success text-success-foreground"
                        : "border-border text-muted-foreground hover:border-success/50"
                    }`}
                    title="Mark as correct answer"
                  >
                    {String.fromCharCode(65 + i)}
                  </button>
                  <Input
                    value={opt}
                    onChange={(e) => updateOption(i, e.target.value)}
                    placeholder={`Option ${String.fromCharCode(65 + i)}`}
                    className="flex-1"
                  />
                  {(form.options?.length || 0) > 2 && (
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive shrink-0" onClick={() => removeOption(i)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}
              {form.type === "mcq" && (form.options?.length || 0) < 6 && (
                <Button variant="outline" size="sm" onClick={addOption} className="w-full">
                  <Plus className="h-3.5 w-3.5 mr-1" /> Add Option
                </Button>
              )}
              <p className="text-xs text-muted-foreground">
                Click the letter button to mark the correct answer. Currently:{" "}
                <Badge variant="outline" className="text-xs bg-success/10 text-success border-success/30">
                  {String.fromCharCode(65 + (form.correctAnswer as number || 0))}
                </Badge>
              </p>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            className="gradient-primary text-primary-foreground border-0"
            onClick={handleSave}
            disabled={!form.text.trim()}
          >
            {question ? "Update Question" : "Add Question"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
