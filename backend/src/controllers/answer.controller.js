import prisma from "../db/connection.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import asyncHandler from "../utils/asyncHandler.js";

export const saveAnswer = asyncHandler(async (req, res) => {
  const { attemptId, questionId, answerText, answerData, version } = req.body;

  const latestAnswer = await prisma.studentAnswer.findFirst({
    where: { attemptId, questionId },
    orderBy: { version: "desc" },
  });

  if (latestAnswer && version <= latestAnswer.version) {
    throw new ApiError(409, "Stale answer version detected");
  }

  const answer = await prisma.studentAnswer.create({
    data: {
      attemptId,
      questionId,
      answerText,
      answerData,
      version,
      savedAtClient: new Date(),
    },
  });

  res.status(201).json(
    new ApiResponse(201, answer, "Answer saved successfully")
  );
});
