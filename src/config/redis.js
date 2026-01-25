const { createClient } = require('redis');
let client;

async function connectRedis() {
  if (client) return client;

  client = createClient({
    socket: {
      host: process.env.REDIS_HOST,
      port: process.env.REDIS_PORT,
      reconnectStrategy: false, // ⛔ stop infinite spam
    },
  });

  client.on('error', (err) => {
    console.error('Redis Client Error:', err.message);
  });

  await client.connect();
  return client;
}

function getRedisClient() {
  return client;
}

module.exports = { connectRedis, getRedisClient };
