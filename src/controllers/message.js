const Message = require('../models/Message');
const Room = require('../models/Room');
const logger = require('../utils/logger');
const {generateAIResponse} = require('../services/ai.service');
const { isDuplicateMessage } = require("../utils/deduplication");


exports.sendMessage = async (req, res) => {
  try {
    const { roomId } = req.params;
    const userId = req.user.id;
    const { clientMessageId, content, type = 'text', metadata = {} } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Message content is required'
      });
    }

    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found'
      });
    }

    if (!room.isMember(userId)) {
      return res.status(403).json({
        success: false,
        message: 'You are not a member of this room'
      });
    }

    if (clientMessageId) {
       const isDup = await isDuplicateMessage(clientMessageId);
       if (isDup) {
          return res.status(200).json({
            success: true,
            duplicate: true
          })
       }
    }

    const message = await Message.create({
      clientMessageId,
      room: roomId,
      sender: userId,
      content,
      type,
      metadata
    });

    room.lastActivity = new Date();
    await room.save();

    const populatedMessage = await Message.findById(message._id)
      .populate('sender', 'username avatar')
      .populate('room', 'name type');

    res.status(201).json({
      success: true,
      data: { message: populatedMessage }
    });
  } catch (error) {
    logger.error('Send message error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send message'
    });
  }
};



exports.getMessages = async (req, res) => {
  try {
    const { roomId } = req.params;
    const { page = 1, limit = 50 } = req.query;
    const userId = req.user.id;

    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    if (!room.isMember(userId)) {
      return res.status(403).json({ success: false, message: 'Not a member of this room' });
    }

    const messages = await Message.find({ room: roomId, isDeleted: false })
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .populate('sender', 'username displayName avatar')
      .populate('replyTo', 'content sender')
      .populate('reactions.user', 'username displayName');

    const count = await Message.countDocuments({ room: roomId, isDeleted: false });

    res.json({
      success: true,
      data: {
        messages: messages.reverse(),
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: count,
          pages: Math.ceil(count / limit),
        },
      },
    });
  } catch (error) {
    logger.error('Get messages error:', error);
    res.status(500).json({ success: false, message: 'Failed to get messages' });
  }
};

/**
 * EDIT MESSAGE
 * PUT /:messageId
 */
exports.editMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { content } = req.body;
    const userId = req.user.id;

    const message = await Message.findById(messageId);
    if (!message || message.isDeleted) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }

   const senderId =
  message.sender._id
    ? message.sender._id.toString()
    : message.sender.toString();

if (senderId !== userId.toString()) {
  return res.status(403).json({ success: false, message: 'Cannot edit this message' });
}


    message.content = content;
    message.isEdited = true;
    await message.save();

    res.json({ success: true, data: message });
  } catch (error) {
    logger.error('Edit message error:', error);
    res.status(500).json({ success: false, message: 'Failed to edit message' });
  }
};


/**
 * DELETE MESSAGE (SOFT DELETE)
 * DELETE /:messageId
 */
exports.deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user.id;

    const message = await Message.findById(messageId);
    if (!message || message.isDeleted) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }

      const senderId =
  message.sender._id
    ? message.sender._id.toString()
    : message.sender.toString();

if (senderId !== userId.toString()) {
  return res.status(403).json({ success: false, message: 'Cannot delete this message' });
}
    message.isDeleted = true;
    message.content = 'Message deleted';
    await message.save();

    res.json({ success: true, message: 'Message deleted' });
  } catch (error) {
    logger.error('Delete message error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete message' });
  }
};


exports.addReaction = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;
    const userId = req.user.id;

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }

    await message.addReaction(userId, emoji);

    res.json({ success: true, data: { message } });
  } catch (error) {
    logger.error('Add reaction error:', error);
    res.status(500).json({ success: false, message: 'Failed to add reaction' });
  }
};

exports.removeReaction = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user.id;

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({ success: false, message: 'Message not found' });
    }

    await message.removeReaction(userId);

    res.json({ success: true, message: 'Reaction removed' });
  } catch (error) {
    logger.error('Remove reaction error:', error);
    res.status(500).json({ success: false, message: 'Failed to remove reaction' });
  }
};




exports.generateAIMessage = async (req, res) => {
  try {
    const { roomId } = req.params;
    const { prompt } = req.body;
    const userId = req.user.id;

    if (!prompt) {
      return res.status(400).json({
        success: false,
        message: "Prompt is required",
      });
    }

    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({
        success: false,
        message: "Room not found",
      });
    }

    if (!room.isMember(userId)) {
      return res.status(403).json({
        success: false,
        message: "Not a member of this room",
      });
    }

    const recentMessages = await Message.find({ room: roomId })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    const context = recentMessages.reverse().map(msg => ({
      role: msg.type === "system" ? "assistant" : "user",
      content: msg.content,
    }));

    const aiResponse = await generateAIResponse({
      prompt,
      context,
    });

    const message = await Message.create({
      room: roomId,
      sender: process.env.AI_SYSTEM_USER_ID,
      content: aiResponse,
      type: "system",
      isAI: true,
    });

    res.status(201).json({
      success: true,
      data: { message },
    });
  } catch (error) {
    logger.error("AI message error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to generate AI message",
    });
  }
};
