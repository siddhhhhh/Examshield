import { ERROR_MESSAGES } from '../constants.js';

export const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      message: ERROR_MESSAGES.NOT_FOUND,
      path: req.originalUrl,
    },
  });
};
