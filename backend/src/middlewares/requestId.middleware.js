import crypto from 'crypto';

/**
 * Attach a request id (UUID) to req.id and set X-Request-Id response header.
 */
export const requestIdMiddleware = (req, res, next) => {
  const id = req.headers['x-request-id'] || crypto.randomUUID();
  req.id = id;
  res.setHeader('X-Request-Id', id);
  next();
};
