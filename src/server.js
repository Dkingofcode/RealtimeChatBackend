// require('dotenv').config();
// const http = require('http');
// const { Server } = require('socket.io');
// const app = require('./app');
// const connectDB = require('./config/database');
// const { connectRedis } = require('./config/redis');
// const socketHandler = require('./socket/socketHandler');
// const logger = require('./utils/logger');

// const PORT = process.env.PORT || 5000;

// // Create HTTP server
// const server = http.createServer(app);

// // Initialize Socket.IO
// const io = new Server(server, {
//   cors: {
//     origin: process.env.CORS_ORIGIN?.split(',') || '*',
//     credentials: true,
//   },
//   pingTimeout: parseInt(process.env.WS_PING_TIMEOUT) || 60000,
//   pingInterval: parseInt(process.env.WS_PING_INTERVAL) || 25000,
// });

// // Start server
// const startServer = async () => {
//   try {
//     // Connect to MongoDB
//     await connectDB();

//     // Connect to Redis (optional)
//     await connectRedis();

//     // Initialize Socket.IO handlers
//     socketHandler(io);

//     // Start listening
//     server.listen(PORT, () => {
//       logger.info(`🚀 Server running on port ${PORT}`);
//       logger.info(`📚 Environment: ${process.env.NODE_ENV}`);
//       logger.info(`🌐 HTTP: http://localhost:${PORT}`);
//       logger.info(`⚡ WebSocket: ws://localhost:${PORT}`);
//       logger.info(`🏥 Health: http://localhost:${PORT}/health`);
//     });

//     // Graceful shutdown
//     const gracefulShutdown = async (signal) => {
//       logger.info(`${signal} received: closing server`);

//       server.close(() => {
//         logger.info('HTTP server closed');

//         // Close database connections
//         const mongoose = require('mongoose');
//         mongoose.connection.close();

//         // Close Redis connection
//        const redisClient = getRedisClient();
//       if (redisClient) await redisClient.quit();


//         logger.info('Connections closed');
//         process.exit(0);
//       });

//       // Force shutdown after 10 seconds
//       setTimeout(() => {
//         logger.error('Forced shutdown');
//         process.exit(1);
//       }, 10000);
//     };

//     process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
//     process.on('SIGINT', () => gracefulShutdown('SIGINT'));

//     // Handle unhandled rejections
//     process.on('unhandledRejection', (err) => {
//       logger.error('Unhandled Promise Rejection:', err);
//       server.close(() => process.exit(1));
//     });

//   } catch (error) {
//     logger.error('Failed to start server:', error);
//     process.exit(1);
//   }
// };

// startServer();





require('dotenv').config();
 const http = require('http');
 const { Server } = require('socket.io');
 const app = require('./app');
 const connectDB = require('./config/database');
 const { connectRedis, getRedisClient } = require('./config/redis');
 const socketHandler = require('./socket/socketHandler');
 const logger = require('./utils/logger');

 const PORT = process.env.PORT || 1100;
 const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: ['https://realtimechatbackend-mk7m.onrender.com'],
    credentials: true,
  }
});

const startServer = async () => {
  try {
    await connectDB();

 if (process.env.REDIS_ENABLED === 'true') {
  await connectRedis();
  logger.info('✅ Redis connected');
} else {
  logger.warn('⚠️ Redis disabled');
}

    socketHandler(io);

    server.listen(PORT, () => {
      logger.info(`🚀 Server running on port ${PORT}`);
      logger.info(`⚡ WebSocket: ws://localhost:${PORT}`);
    });

    const shutdown = async () => {
      logger.info('Shutting down...');
      server.close();

      const mongoose = require('mongoose');
      await mongoose.connection.close();

      const redisClient = getRedisClient();
      if (redisClient) await redisClient.quit();

      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);

  } catch (err) {
    logger.error('Startup failure:', err);
    process.exit(1);
  }
};

startServer();
