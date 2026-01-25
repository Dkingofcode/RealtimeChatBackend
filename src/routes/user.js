const express = require('express');
const userController = require('../controllers/user');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/', userController.getUsers);
router.get('/search', userController.searchUser);
router.get('/:userId', userController.getUser);
router.put('/profile', userController.updateProfile);
router.put('/status', userController.updateStatus);

module.exports = router;