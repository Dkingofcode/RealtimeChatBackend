const express = require('express');
const authRoutes = require('./auth');
const userRoutes = require('./user');
const roomRoutes = require('./room');
const messageRoutes = require('./message');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/rooms', roomRoutes);
router.use('/messages', messageRoutes);

module.exports = router;