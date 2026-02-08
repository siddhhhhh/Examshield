import type { ApiExam } from "@/lib/api";
import type { Exam } from "@/data/mockData";

export function apiExamToExam(api: ApiExam): Exam {
  const now = Date.now();
  const start = new Date(api.startTime).getTime();
  const end = new Date(api.endTime).getTime();
  const settings = (api.settings || {}) as Record<string, unknown>;
  let status: Exam["status"] = "upcoming";
  if (settings.archived === true) status = "archived";
  else if (now > end) status = "completed";
  else if (now >= start && now <= end) status = "in-progress";
  else status = "upcoming";
  return {
    id: api.id,
    title: api.title,
    description: api.description ?? "",
    duration: api.durationMinutes,
    totalQuestions: 0,
    status,
    date: api.startTime,
    instructorId: api.createdById,
    courseCode: (settings.courseCode as string) ?? "",
    startTime: api.startTime,
    endTime: api.endTime,
    isPublished: api.isPublished,
    settings,
  };
}
