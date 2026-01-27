const { createClient } = require("redis");

let client;

async function connectRedis() {
  if (client) return client;

  if (!process.env.REDIS_URL) {
    console.warn("⚠️ REDIS_URL not found. Redis disabled.");
    return null;
  }

  client = createClient({
    url: process.env.REDIS_URL,
    socket: {
      tls: true,
      rejectUnauthorized: false
    }
  });

  client.on("connect", () => {
    console.log("✅ Redis connected");
  });

  client.on("error", (err) => {
    console.error("❌ Redis Client Error:", err.message);
  });

  try {
    await client.connect();
  } catch (err) {
    console.error("❌ Initial Redis connection failed:", err.message);
  }

  return client;
}

function getRedisClient() {
  return client;
}

module.exports = { connectRedis, getRedisClient };
