-- Run this script manually if you use prisma db push instead of migrations.
-- Part 1: PostgreSQL function is_exam_active(examId, studentId)

CREATE OR REPLACE FUNCTION is_exam_active(p_exam_id UUID, p_student_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  v_exam RECORD;
  v_effective_end TIMESTAMPTZ;
  v_completed BIGINT;
  v_time_extension INT := 0;
BEGIN
  SELECT id, "isPublished", "startTime", "endTime", "gracePeriodMinutes", "maxAttempts"
  INTO v_exam
  FROM "Exam"
  WHERE id = p_exam_id;

  IF v_exam.id IS NULL THEN
    RETURN FALSE;
  END IF;

  IF NOT COALESCE(v_exam."isPublished", FALSE) THEN
    RETURN FALSE;
  END IF;

  v_effective_end := v_exam."endTime" + (COALESCE(v_exam."gracePeriodMinutes", 0) || ' minutes')::interval;

  SELECT COALESCE("timeExtensionMinutes", 0) INTO v_time_extension
  FROM "AccommodationRequest"
  WHERE "examId" = p_exam_id AND "studentId" = p_student_id AND status = 'approved'
  LIMIT 1;

  IF v_time_extension > 0 THEN
    v_effective_end := v_effective_end + (v_time_extension || ' minutes')::interval;
  END IF;

  IF now() < v_exam."startTime" OR now() > v_effective_end THEN
    RETURN FALSE;
  END IF;

  SELECT COUNT(*) INTO v_completed
  FROM "ExamAttempt"
  WHERE "examId" = p_exam_id AND "studentId" = p_student_id
  AND status IN ('submitted', 'auto_submitted', 'graded');

  IF v_completed >= COALESCE(v_exam."maxAttempts", 1) THEN
    RETURN FALSE;
  END IF;

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;
