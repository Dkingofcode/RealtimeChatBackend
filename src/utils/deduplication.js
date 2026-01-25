const { getRedisClient } = require('../config/redis');

const TTL_SECONDS = 60; // remember message IDs for 1 minute

async function isDuplicateMessage(messageId) {
  const redis = getRedisClient();
  if (!redis) return false; // fail open if redis down

  const key = `dedup:${messageId}`;

  // SETNX = set if not exists
  const result = await redis.set(key, '1', {
    NX: true,
    EX: TTL_SECONDS
  });

  return result === null; // null means already existed
}

module.exports = { isDuplicateMessage };
