const rateLimit = require('express-rate-limit');
const { getRedisClient } = require('../config/redis');
const logger = require('../utils/logger');

// Create rate limiter with Redis store
const createLimiter = (options = {}) => {
  const {
    windowMs = parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    message = 'Too many requests from this IP, please try again later',
    skipSuccessfulRequests = false,
    skipFailedRequests = false,
  } = options;

  const redisClient = getRedisClient();

  // Use Redis store if available, otherwise use memory store
  const limiter = rateLimit({
    windowMs,
    max,
    message: {
      success: false,
      message,
    },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests,
    skipFailedRequests,
    // Redis store configuration
    store: redisClient
      ? {
          init: async () => {},
          increment: async (key) => {
            try {
              const current = await redisClient.incr(key);
              if (current === 1) {
                await redisClient.expire(key, Math.ceil(windowMs / 1000));
              }
              return { totalHits: current, resetTime: new Date(Date.now() + windowMs) };
            } catch (error) {
              logger.error('Rate limit Redis error:', error);
              return { totalHits: 1, resetTime: new Date(Date.now() + windowMs) };
            }
          },
          decrement: async (key) => {
            try {
              await redisClient.decr(key);
            } catch (error) {
              logger.error('Rate limit Redis decrement error:', error);
            }
          },
          resetKey: async (key) => {
            try {
              await redisClient.del(key);
            } catch (error) {
              logger.error('Rate limit Redis reset error:', error);
            }
          },
        }
      : undefined,
  });

  return limiter;
};

// General API rate limiter
exports.generalLimiter = createLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,
  message: 'Too many requests, please try again later',
});

// Auth rate limiter (stricter)
exports.authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: 'Too many authentication attempts, please try again later',
  skipSuccessfulRequests: true,
});

// Message rate limiter
exports.messageLimiter = createLimiter({
  windowMs: 60 * 1000, // 1 minute
  max: 30,
  message: 'Too many messages, please slow down',
});

// Upload rate limiter
exports.uploadLimiter = createLimiter({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20,
  message: 'Too many file uploads, please try again later',
});

// Create room rate limiter
exports.roomLimiter = createLimiter({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  message: 'Too many rooms created, please try again later',
});