const express = require('express');
const { body } = require('express-validator');
const messageController = require('../controllers/message');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

const validateSendMessage = [
  body('roomId').notEmpty().withMessage('Room ID required'),
  body('content').optional().isLength({ max: 5000 }),
  body('type').optional().isIn(['text', 'image', 'file', 'audio', 'video']),
];

router.post('/rooms/:roomId', validateSendMessage, messageController.sendMessage);
router.get('/rooms/:roomId', messageController.getMessages);
router.put('/:messageId', messageController.editMessage);
router.delete('/:messageId', messageController.deleteMessage);
router.post('/:messageId/reactions', messageController.addReaction);
// router.delete('/:messageId/reactions', messageController.removeReaction);
 router.delete('/:messageId/reactions/:emoji', messageController.removeReaction);
 router.post("/rooms/:roomId/AImessages", messageController.generateAIMessage);


module.exports = router;