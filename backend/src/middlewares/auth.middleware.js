import asyncHandler from "../utils/asyncHandler.js";
import {ApiError} from "../utils/ApiError.js";
import jwt from "jsonwebtoken";
import {UserModel} from "../models/User.js";


export const verifyJWT=asyncHandler(async (req, res, next) => {
    try {
        const token = 
          req.cookies?.accessToken || 
          (req.header("Authorization")?.startsWith("Bearer ") 
            ? req.header("Authorization").replace("Bearer ", "") 
            : null);
      
  if(!token){
  throw new ApiError(401,"Unauthorized request" );
  }
  const decodedToken=jwt.verify(token, process.env.JWT_SECRET || process.env.ACCESS_TOKEN_SECRET)
  const user=  await UserModel.findById(decodedToken?.id ?? decodedToken?._id)

    if(!user){
        throw new ApiError(401,"Unauthorized request" );
    }
    const { passwordHash: _, ...userWithoutPassword } = user;
    req.user = userWithoutPassword;
    next();
    }catch(error){
        throw new ApiError(401,error?.message ||"Invalid access token" );
    }

    
})