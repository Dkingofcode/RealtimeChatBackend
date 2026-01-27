const { createClient } = require("redis");

let client;

async function connectRedis() {
  if (client) return client;

  if (!process.env.REDIS_URL) {
    console.warn("⚠️ REDIS_URL not found. Redis disabled.");
    return null;
  }

  client = createClient({
    url: process.env.REDIS_URL,   // ✅ Railway connection string
  });

  client.on("connect", () => {
    console.log("✅ Redis connected");
  });

  client.on("error", (err) => {
    console.error("❌ Redis Client Error:", err.message);
  });

  await client.connect();
  return client;
}

function getRedisClient() {
  return client;
}

module.exports = { connectRedis, getRedisClient };
