const express = require('express');
const uploadController = require('../controllers/upload');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

// Upload file (Cloudinary)
router.post(
  '/file',
  uploadController.uploadFile,
  uploadController.handleFileUpload
);

// Upload file (Local storage)
router.post(
  '/file-local',
  uploadController.uploadLocal.single('file'),
  uploadController.uploadFileLocal
);

module.exports = router;