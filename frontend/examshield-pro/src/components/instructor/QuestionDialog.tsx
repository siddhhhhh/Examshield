import { useState, useEffect } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Sparkles } from "lucide-react";
import { type Question, type RubricCriterion } from "@/data/mockData";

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

  // ---- Rubric helpers (essay / short-answer) ----
  const showRubric = form.type === "essay" || form.type === "others";
  const rubric: RubricCriterion[] = form.rubric ?? [];
  const rubricTotal = rubric.reduce((s, c) => s + (Number(c.maxPoints) || 0), 0);
  const rubricMismatch = rubric.length > 0 && Math.abs(rubricTotal - Number(form.points)) > 0.01;

  const updateRubric = (next: RubricCriterion[]) => setForm({ ...form, rubric: next });
  const addCriterion = () => updateRubric([
    ...rubric,
    { criterion: "", description: "", maxPoints: 0 },
  ]);
  const updateCriterion = (i: number, patch: Partial<RubricCriterion>) => {
    const next = rubric.slice();
    next[i] = { ...next[i], ...patch };
    updateRubric(next);
  };
  const removeCriterion = (i: number) => updateRubric(rubric.filter((_, idx) => idx !== i));
  const fillDefaultRubric = () => updateRubric([
    { criterion: "Correctness",  description: "Answer is factually accurate.",      maxPoints: Math.round(Number(form.points) * 0.4 * 100) / 100 },
    { criterion: "Completeness", description: "Covers the key parts of the prompt.", maxPoints: Math.round(Number(form.points) * 0.4 * 100) / 100 },
    { criterion: "Clarity",      description: "Well-organized and easy to follow.",  maxPoints: Math.round(Number(form.points) * 0.2 * 100) / 100 },
  ]);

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

          {/* Rubric (essay / short-answer) — used for AI grading and manual grading guidance */}
          {showRubric && (
            <div className="space-y-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <Label className="text-xs font-medium uppercase tracking-wide text-primary mb-0">
                    Grading rubric {rubric.length > 0 && (
                      <span className="ml-2 text-muted-foreground normal-case">
                        ({rubricTotal} / {form.points} pts)
                      </span>
                    )}
                  </Label>
                </div>
                {rubric.length === 0 ? (
                  <Button type="button" variant="outline" size="sm" onClick={fillDefaultRubric} className="h-7">
                    Use default 3-criterion rubric
                  </Button>
                ) : (
                  <Button type="button" variant="ghost" size="sm" onClick={addCriterion} className="h-7">
                    <Plus className="h-3.5 w-3.5 mr-1" /> Add criterion
                  </Button>
                )}
              </div>

              {rubric.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Optional. Add criteria like <em>Correctness</em>, <em>Completeness</em>, <em>Clarity</em> — each with its own max points.
                  When set, AI grading and instructors will score per-criterion. Total should equal the question's points.
                </p>
              ) : (
                <div className="space-y-2">
                  {rubric.map((c, i) => (
                    <div key={i} className="grid grid-cols-12 gap-2 items-start">
                      <Input
                        className="col-span-4 h-9 text-sm"
                        placeholder="Criterion"
                        value={c.criterion}
                        onChange={(e) => updateCriterion(i, { criterion: e.target.value })}
                      />
                      <Input
                        className="col-span-6 h-9 text-sm"
                        placeholder="What earns points here?"
                        value={c.description}
                        onChange={(e) => updateCriterion(i, { description: e.target.value })}
                      />
                      <Input
                        type="number"
                        min={0}
                        step={0.5}
                        className="col-span-1 h-9 text-sm text-center"
                        placeholder="pts"
                        value={c.maxPoints}
                        onChange={(e) => updateCriterion(i, { maxPoints: Number(e.target.value) || 0 })}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="col-span-1 h-9 w-9 text-destructive justify-self-end"
                        onClick={() => removeCriterion(i)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                  {rubricMismatch && (
                    <p className="text-xs text-destructive">
                      Rubric totals {rubricTotal} but question is worth {form.points} — adjust criteria or the question's points.
                    </p>
                  )}
                </div>
              )}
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
