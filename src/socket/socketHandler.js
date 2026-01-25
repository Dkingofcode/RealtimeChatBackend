const jwt = require('jsonwebtoken');
const User = require('../models/user');
const Message = require('../models/Message');
const Room = require('../models/Room');
const logger = require('../utils/logger');
const { getRedisClient } = require('../config/redis');
const { isDuplicateMessage  } = require("../utils/deduplication");

const connectedUsers = new Map();

module.exports = (io) => {
  // Authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;

      if (!token) {
        return next(new Error('Authentication error: Token required'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);

      if (!user || !user.isActive) {
        return next(new Error('Authentication error: Invalid user'));
      }

      socket.userId = user._id.toString();
      socket.username = user.username;
      next();
    } catch (error) {
      logger.error('Socket auth error:', error);
      next(new Error('Authentication error'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.userId;
    logger.info(`User connected: ${socket.username} (${userId})`);

    // Store connection
    connectedUsers.set(userId, socket.id);

    // Update user status to online
    await User.findByIdAndUpdate(userId, {
      status: 'online',
      socketId: socket.id,
    });

    // Store in Redis
    const redisClient = getRedisClient();
    if (redisClient) {
      await redisClient.setEx(`online:${userId}`, 3600, socket.id);
    }

    // Notify others
    socket.broadcast.emit('user:online', {
      userId,
      status: 'online',
      socketId: socket.id,
    });

    // Join user's rooms
    const rooms = await Room.find({ 'members.user': userId });
    rooms.forEach(room => {
      socket.join(room._id.toString());
    });

    // Handle join room
    socket.on('room:join', async (roomId) => {
      try {
        const room = await Room.findById(roomId);
        if (room && room.isMember(userId)) {
          socket.join(roomId);
          logger.info(`User ${userId} joined room ${roomId}`);
          
          socket.to(roomId).emit('room:user-joined', {
            roomId,
            userId,
            username: socket.username,
          });
        }
      } catch (error) {
        logger.error('Join room error:', error);
      }
    });

    socket.on('file:upload', async (data) => {
  try {
    const { roomId, fileData, fileName, fileType } = data;

    const room = await Room.findById(roomId);
    if (!room || !room.isMember(userId)) {
      return socket.emit('error', { message: 'Not authorized' });
    }

    // Process file upload
    // Note: For production, use proper file upload handling
    const message = await Message.create({
      sender: userId,
      room: roomId,
      type: fileType.startsWith('image/') ? 'image' : 'file',
      content: fileName,
      fileUrl: fileData, // In production, upload to storage first
      fileName,
      fileType,
    });

    await room.updateLastActivity(message._id);

    const populatedMessage = await Message.findById(message._id)
      .populate('sender', 'username displayName avatar');

    io.to(roomId).emit('message:new', {
      roomId,
      message: populatedMessage,
    });

    logger.info(`File uploaded via WebSocket in room ${roomId}`);
  } catch (error) {
    logger.error('WebSocket file upload error:', error);
    socket.emit('error', { message: 'Failed to upload file' });
  }
});

    // Handle leave room
    socket.on('room:leave', (roomId) => {
      socket.leave(roomId);
      socket.to(roomId).emit('room:user-left', {
        roomId,
        userId,
        username: socket.username,
      });
    });

    // Handle send message
    socket.on('message:send', async (data) => {
      try {
        const { clientMessageId, roomId, content, type, replyTo } = data;

        if(!clientMessageId) {
          return socket.emit('error', {
            message: 'clientMessageId required'
          });
        }


        const isDup = await isDuplicateMessage(clientMessageId);
        if (isDup) {
           console.log('Duplicate message ignored:', clientMessageId);
           return;
        }

        const room = await Room.findById(roomId);
        if (!room || !room.isMember(userId)) {
          return socket.emit('error', { message: 'Not authorized' });
        }

        const message = await Message.create({
          clientMessageId,
          sender: userId,
          room: roomId,
          content,
          type: type || 'text',
          replyTo,
        });

        await room.updateLastActivity(message._id);

        const populatedMessage = await Message.findById(message._id)
          .populate('sender', 'username displayName avatar')
          .populate('replyTo', 'content sender');

        io.to(roomId).emit('message:new', {
          roomId,
          message: populatedMessage,
        });

        logger.info(`Message sent in room ${roomId}`);
      } catch (error) {
        logger.error('Send message error:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Handle typing indicator
    socket.on('typing:start', (roomId) => {
      socket.to(roomId).emit('typing:user-typing', {
        roomId,
        userId,
        username: socket.username,
      });
    });

    socket.on('typing:stop', (roomId) => {
      socket.to(roomId).emit('typing:user-stopped', {
        roomId,
        userId,
      });
    });

    // Handle message read
    socket.on('message:read', async (data) => {
      try {
        const { messageId } = data;
        const message = await Message.findById(messageId);
        
        if (message) {
          await message.markAsRead(userId);
          
          io.to(message.room.toString()).emit('message:read', {
            messageId,
            userId,
            readAt: Date.now(),
          });
        }
      } catch (error) {
        logger.error('Mark as read error:', error);
      }
    });

    // Handle reactions
    socket.on('message:react', async (data) => {
      try {
        const { messageId, emoji } = data;
        const message = await Message.findById(messageId);
        
        if (message) {
          await message.addReaction(userId, emoji);
          
          io.to(message.room.toString()).emit('message:reaction', {
            messageId,
            userId,
            emoji,
          });
        }
      } catch (error) {
        logger.error('Add reaction error:', error);
      }
    });

    // Handle disconnect
    socket.on('disconnect', async () => {
      logger.info(`User disconnected: ${socket.username} (${userId})`);

      connectedUsers.delete(userId);

      await User.findByIdAndUpdate(userId, {
        status: 'offline',
        socketId: null,
        lastSeen: Date.now(),
      });

      if (redisClient) {
        await redisClient.del(`online:${userId}`);
      }

      socket.broadcast.emit('user:offline', {
        userId,
        status: 'offline',
        lastSeen: Date.now(),
      });
    });
  });

  return { connectedUsers };
};