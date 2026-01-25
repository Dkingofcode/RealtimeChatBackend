const express = require('express');
const { body } = require('express-validator');
const roomController = require('../controllers/room');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

const validateCreateRoom = [
  body('type').isIn(['direct', 'group', 'channel']).withMessage('Invalid room type'),
  body('name').optional().trim().isLength({ min: 1, max: 100 }),
];

router.post('/', validateCreateRoom, roomController.createRoom);
router.get('/', roomController.getRooms);
router.get('/:roomId', roomController.getRoom);
router.post('/:roomId/members', roomController.addMember);
router.delete('/:roomId/members/:userId', roomController.removeMember);
router.post('/:roomId/leave', roomController.leaveRoom);
router.patch('/:roomId/members/:userId/promote', roomController.promoteMember);

module.exports = router;