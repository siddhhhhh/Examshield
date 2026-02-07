import asyncHandler from "../utils/asyncHandler.js";
import {ApiError} from "../utils/ApiError.js";
import jwt from "jsonwebtoken";
import {UserModel} from "../models/User.js";


export const verifyJWT = asyncHandler(async (req, res, next) => {
  try {
    let token =
      req.cookies?.accessToken ||
      (req.header("Authorization")?.startsWith("Bearer ")
        ? req.header("Authorization").replace("Bearer ", "").trim()
        : null);
    if (token === "undefined" || token === "null" || token === "") {
      token = null;
    }
    if (!token) {
      throw new ApiError(401, "Unauthorized request");
    }
    const decodedToken = jwt.verify(
      token,
      process.env.JWT_SECRET || process.env.ACCESS_TOKEN_SECRET
    );
    const userId = decodedToken?.id ?? decodedToken?._id;
    const user = await UserModel.findById(userId);
    if (!user) {
      throw new ApiError(401, "Unauthorized request");
    }
    const { passwordHash: _, ...userWithoutPassword } = user;
    req.user = userWithoutPassword;
    next();
  } catch (error) {
    throw new ApiError(401, error?.message || "Invalid access token");
  }
});