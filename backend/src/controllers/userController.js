import crypto from "node:crypto";
import asyncHandler from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import prisma from "../db/connection.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

/* ============================
   TOKEN HELPERS
============================ */

const generateAccessAndRefreshToken = async (userId) => {
  const jwtSecret = process.env.JWT_SECRET;
  const refreshSecret = process.env.REFRESH_TOKEN_SECRET;
  if (!jwtSecret || !refreshSecret) {
    throw new ApiError(
      500,
      "Server misconfiguration: JWT_SECRET and REFRESH_TOKEN_SECRET must be set in .env"
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  const accessToken = jwt.sign(
    { id: user.id, role: user.role },
    jwtSecret,
    { expiresIn: "2h" }
  );

  const refreshToken = jwt.sign(
    { id: user.id },
    refreshSecret,
    { expiresIn: "7d" }
  );

  try {
    await prisma.user.update({
      where: { id: userId },
      data: { refreshToken },
    });
  } catch (dbError) {
    // If refreshToken column doesn't exist (migration not run), still return tokens
    console.warn("Could not store refresh token (run: npx prisma migrate dev):", dbError?.message);
  }

  return { accessToken, refreshToken };
};

/* ============================
   REGISTER USER
============================ */

const registerUser = asyncHandler(async (req, res) => {
  const { firstName, lastName, email, password, role, studentId } = req.body;

  if (
    [firstName, lastName, email, password, role].some(
      (field) => !field || field === ""
    )
  ) {
    throw new ApiError(400, "All fields are required");
  }

  if (!email.includes("@")) {
    throw new ApiError(400, "Email is not valid");
  }

  const existedUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existedUser) {
    throw new ApiError(409, "Email already registered");
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  // When role is student, studentId is optional; default to unique id if not provided
  const studentProfilePayload =
    role === "student"
      ? {
          create: {
            studentId:
              studentId && String(studentId).trim()
                ? String(studentId).trim()
                : `STU-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
          },
        }
      : undefined;

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: hashedPassword,
      firstName,
      lastName,
      role,
      studentProfile: studentProfilePayload,
    },
    include: { studentProfile: true },
  });

  const { accessToken, refreshToken } =
    await generateAccessAndRefreshToken(user.id);

  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  };

  return res
    .status(201)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(
      new ApiResponse(
        201,
        {
          user: {
            id: user.id,
            email: user.email,
            role: user.role,
            firstName: user.firstName,
            lastName: user.lastName,
            studentProfile: user.studentProfile,
          },
          accessToken,
          refreshToken,
        },
        "User registered successfully"
      )
    );
});

/* ============================
   LOGIN USER
============================ */

const loginUser = asyncHandler(async (req, res) => {
  const { email, password, role: requestedRole } = req.body;

  if (!email || !password) {
    throw new ApiError(400, "Email and password are required");
  }

  const user = await prisma.user.findUnique({
    where: { email },
    include: { studentProfile: true },
  });

  if (!user || !user.isActive) {
    throw new ApiError(401, "Invalid credentials");
  }

  const isPasswordValid = await bcrypt.compare(
    password,
    user.passwordHash
  );

  if (!isPasswordValid) {
    throw new ApiError(401, "Invalid credentials");
  }

  // Role-based login: user must sign in with the role they are registered as
  if (requestedRole && requestedRole !== user.role) {
    const actualLabel = user.role.charAt(0).toUpperCase() + user.role.slice(1);
    const requestedLabel = requestedRole.charAt(0).toUpperCase() + requestedRole.slice(1);
    throw new ApiError(
      403,
      `You cannot sign in as ${requestedLabel} here. You are registered as a ${actualLabel}. Please select "${actualLabel}" and sign in again.`
    );
  }

  const { accessToken, refreshToken } =
    await generateAccessAndRefreshToken(user.id);

  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  };

  return res
    .status(200)
    .cookie("accessToken", accessToken, options)
    .cookie("refreshToken", refreshToken, options)
    .json(
      new ApiResponse(
        200,
        {
          user: {
            id: user.id,
            email: user.email,
            role: user.role,
            firstName: user.firstName,
            lastName: user.lastName,
            studentProfile: user.studentProfile,
          },
          accessToken,
          refreshToken,
        },
        "User logged in successfully"
      )
    );
});

/* ============================
   LOGOUT USER
============================ */

const logoutUser = asyncHandler(async (req, res) => {
  await prisma.user.update({
    where: { id: req.user.id },
    data: { refreshToken: null },
  });

  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  };

  return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(
      new ApiResponse(200, {}, "User logged out successfully")
    );
});

/* ============================
   REFRESH ACCESS TOKEN
============================ */

const refreshAccessToken = asyncHandler(async (req, res) => {
  const incomingRefreshToken =
    req.cookies.refreshToken || req.body.refreshToken;

  if (!incomingRefreshToken) {
    throw new ApiError(401, "Unauthorized request");
  }

  try {
    const decoded = jwt.verify(
      incomingRefreshToken,
      process.env.REFRESH_TOKEN_SECRET
    );

    const user = await prisma.user.findUnique({
      where: { id: decoded.id },
    });

    if (!user || user.refreshToken !== incomingRefreshToken) {
      throw new ApiError(401, "Invalid refresh token");
    }

    const { accessToken, refreshToken } =
      await generateAccessAndRefreshToken(user.id);

    const options = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    };

    return res
      .status(200)
      .cookie("accessToken", accessToken, options)
      .cookie("refreshToken", refreshToken, options)
      .json(
        new ApiResponse(
          200,
          { accessToken, refreshToken },
          "Access token refreshed successfully"
        )
      );
  } catch (error) {
    throw new ApiError(401, "Invalid refresh token");
  }
});

/* ============================
   CHANGE PASSWORD
============================ */

const changeCurrentPassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
  });

  const isPasswordCorrect = await bcrypt.compare(
    oldPassword,
    user.passwordHash
  );

  if (!isPasswordCorrect) {
    throw new ApiError(400, "Invalid credentials");
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);

  await prisma.user.update({
    where: { id: req.user.id },
    data: { passwordHash: hashedPassword },
  });

  return res.json(
    new ApiResponse(200, {}, "Password changed successfully")
  );
});

/* ============================
   GET CURRENT USER
============================ */

const getCurrentUser = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: { studentProfile: true },
  });

  return res.json(
    new ApiResponse(200, user, "User fetched successfully")
  );
});

/* ============================
   CRUD (for /users routes)
============================ */

const getAllUsers = asyncHandler(async (req, res) => {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  return res.json(new ApiResponse(200, users, 'Users fetched successfully'));
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.params.id },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return res.json(new ApiResponse(200, user, 'User fetched successfully'));
});

const createUser = asyncHandler(async (req, res) => {
  const { email, firstName, lastName, password, role } = req.body;
  const name = req.body.name;
  if (!email || !password) {
    throw new ApiError(400, 'Email and password are required');
  }
  const first = firstName ?? (name && name.split(' ')[0]) ?? '';
  const last = lastName ?? (name && name.split(' ').slice(1).join(' ')) ?? '';
  const existedUser = await prisma.user.findUnique({ where: { email } });
  if (existedUser) {
    throw new ApiError(409, 'Email already registered');
  }
  const hashedPassword = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: hashedPassword,
      firstName: first || 'User',
      lastName: last || 'Name',
      role: role ?? 'student',
    },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  return res.status(201).json(new ApiResponse(201, user, 'User created successfully'));
});

const updateUser = asyncHandler(async (req, res) => {
  const { email, firstName, lastName, name } = req.body;
  const existing = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    throw new ApiError(404, 'User not found');
  }
  const data = {};
  if (email !== undefined) data.email = email;
  if (firstName !== undefined) data.firstName = firstName;
  if (lastName !== undefined) data.lastName = lastName;
  if (name !== undefined) {
    const parts = name.trim().split(/\s+/);
    data.firstName = parts[0] ?? existing.firstName;
    data.lastName = parts.slice(1).join(' ') || existing.lastName;
  }
  const user = await prisma.user.update({
    where: { id: req.params.id },
    data,
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
    },
  });
  return res.json(new ApiResponse(200, user, 'User updated successfully'));
});

const deleteUser = asyncHandler(async (req, res) => {
  const existing = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!existing) {
    throw new ApiError(404, 'User not found');
  }
  await prisma.user.delete({ where: { id: req.params.id } });
  return res.json(new ApiResponse(200, null, 'User deleted successfully'));
});

/* ============================
   UPDATE USER DETAILS
============================ */

const updateUserAccountDetails = asyncHandler(async (req, res) => {
  const { firstName, lastName, email } = req.body;

  if (!firstName || !lastName || !email) {
    throw new ApiError(400, "All fields are required");
  }

  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: {
      firstName,
      lastName,
      email,
    },
  });

  return res.json(
    new ApiResponse(200, user, "User updated successfully")
  );
});

/* ============================
   EXPORTS
============================ */

export {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  registerUser,
  loginUser,
  logoutUser,
  refreshAccessToken,
  changeCurrentPassword,
  getCurrentUser,
  updateUserAccountDetails,
};
