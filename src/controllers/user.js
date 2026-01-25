const User = require('../models/user');
const logger = require('../utils/logger');

exports.getUsers = async (req, res) => {
  try {
    const { search } = req.query;
    const query = search
      ? {
          $or: [
            { username: { $regex: search, $options: 'i' } },
            { displayName: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
          ],
        }
      : {};

    const users = await User.find(query)
      .select('username displayName avatar status bio')
      .limit(50);

    res.json({ success: true, data: { users } });
  } catch (error) {
    logger.error('Get users error:', error);
    res.status(500).json({ success: false, message: 'Failed to get users' });
  }
};

exports.searchUser = async (req, res) => {
  try {
    const { email, username } = req.query;

    if (!email && !username) {
      return res.status(400).json({
        success: false,
        message: 'Provide email or username'
      });
    }

    const user = await User.findOne({
      $or: [
        email ? { email } : null,
        username ? { username } : null
      ].filter(Boolean)
    }).select('_id username email avatar');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: { user }
    });

  } catch (error) {
    console.error('Search user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error'
    });
  }
};


exports.getUser = async (req, res) => {
  try {
    const { userId } = req.params;

    const user = await User.findById(userId).select('username displayName avatar status bio createdAt lastSeen');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({ success: true, data: { user } });
  } catch (error) {
    logger.error('Get user error:', error);
    res.status(500).json({ success: false, message: 'Failed to get user' });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { displayName, bio, avatar } = req.body;

    const user = await User.findByIdAndUpdate(
      userId,
      { displayName, bio, avatar },
      { new: true, runValidators: true }
    );

    res.json({ success: true, data: { user } });
  } catch (error) {
    logger.error('Update profile error:', error);
    res.status(500).json({ success: false, message: 'Failed to update profile' });
  }
};

exports.updateStatus = async (req, res) => {
  try {
    const userId = req.user.id;
    const { status } = req.body;

    const user = await User.findByIdAndUpdate(userId, { status }, { new: true });

    res.json({ success: true, data: { user } });
  } catch (error) {
    logger.error('Update status error:', error);
    res.status(500).json({ success: false, message: 'Failed to update status' });
  }
};

