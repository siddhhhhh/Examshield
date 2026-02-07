import { validationResult } from 'express-validator';
import { ERROR_MESSAGES } from '../constants.js';

export const validateRequest = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: {
        message: ERROR_MESSAGES.VALIDATION_ERROR,
        details: errors.array(),
      },
    });
  }
  
  next();
};
