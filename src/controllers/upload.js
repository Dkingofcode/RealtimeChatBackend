const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const cloudinary = require('cloudinary').v2;
const Message = require('../models/Message');
const Room = require('../models/Room');
const logger = require('../utils/logger');

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Configure multer for memory storage
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx|mp4|mp3|wav/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);

  if (extname && mimetype) {
    return cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only images, videos, audio, and documents are allowed.'));
  }
};

const upload = multer({
  storage: storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024, // 10MB default
  },
  fileFilter: fileFilter,
});

// Upload single file
exports.uploadFile = upload.single('file');

// Handle file upload
exports.handleFileUpload = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded',
      });
    }

    const { roomId, replyTo } = req.body;
    const senderId = req.user.id;

    // Verify room membership
    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({
        success: false,
        message: 'Room not found',
      });
    }

    if (!room.isMember(senderId)) {
      return res.status(403).json({
        success: false,
        message: 'Not a member of this room',
      });
    }

    // Determine message type
    let messageType = 'file';
    if (req.file.mimetype.startsWith('image/')) {
      messageType = 'image';
    } else if (req.file.mimetype.startsWith('video/')) {
      messageType = 'video';
    } else if (req.file.mimetype.startsWith('audio/')) {
      messageType = 'audio';
    }

    // Upload to Cloudinary
    const uploadResult = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          resource_type: 'auto',
          folder: 'chat-uploads',
          public_id: `${uuidv4()}-${req.file.originalname}`,
        },
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );

      uploadStream.end(req.file.buffer);
    });

    // Create message with file
    const message = await Message.create({
      sender: senderId,
      room: roomId,
      type: messageType,
      content: req.file.originalname,
      fileUrl: uploadResult.secure_url,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      fileType: req.file.mimetype,
      replyTo,
    });

    await room.updateLastActivity(message._id);

    const populatedMessage = await Message.findById(message._id)
      .populate('sender', 'username displayName avatar')
      .populate('replyTo', 'content sender');

    logger.info(`File uploaded: ${req.file.originalname} by ${senderId} in room ${roomId}`);

    res.status(201).json({
      success: true,
      data: {
        message: populatedMessage,
        file: {
          url: uploadResult.secure_url,
          type: messageType,
          name: req.file.originalname,
          size: req.file.size,
        },
      },
    });
  } catch (error) {
    logger.error('File upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload file',
      error: error.message,
    });
  }
};

// Alternative: Local file storage (if not using Cloudinary)
exports.uploadFileLocal = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded',
      });
    }

    const { roomId, replyTo } = req.body;
    const senderId = req.user.id;

    const room = await Room.findById(roomId);
    if (!room || !room.isMember(senderId)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized',
      });
    }

    // File is already saved by multer to disk
    const fileUrl = `/uploads/${req.file.filename}`;

    let messageType = 'file';
    if (req.file.mimetype.startsWith('image/')) {
      messageType = 'image';
    } else if (req.file.mimetype.startsWith('video/')) {
      messageType = 'video';
    } else if (req.file.mimetype.startsWith('audio/')) {
      messageType = 'audio';
    }

    const message = await Message.create({
      sender: senderId,
      room: roomId,
      type: messageType,
      content: req.file.originalname,
      fileUrl,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      fileType: req.file.mimetype,
      replyTo,
    });

    await room.updateLastActivity(message._id);

    const populatedMessage = await Message.findById(message._id)
      .populate('sender', 'username displayName avatar')
      .populate('replyTo', 'content sender');

    res.status(201).json({
      success: true,
      data: { message: populatedMessage },
    });
  } catch (error) {
    logger.error('File upload error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload file',
      error: error.message,
    });
  }
};

// For local storage setup
const localStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = process.env.UPLOAD_FOLDER || 'uploads';
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
    cb(null, uniqueName);
  },
});

exports.uploadLocal = multer({
  storage: localStorage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024,
  },
  fileFilter: fileFilter,
});