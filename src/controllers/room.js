const Room = require('../models/Room');
const Message = require('../models/Message');
const User = require('../models/user');
const logger = require('../utils/logger');

exports.createRoom = async (req, res) => {
  try {
    const { name, type, description, memberIds } = req.body;
    const creatorId = req.user.id;

    if (type === 'direct' && (!memberIds || memberIds.length !== 1)) {
      return res.status(400).json({ success: false, message: 'Direct room requires exactly one other member' });
    }

    let room;

    if (type === 'direct') {
      room = await Room.findOrCreateDirectRoom(creatorId, memberIds[0]);
    } else {
      const members = [{ user: creatorId, role: 'admin' }];
      
      if (memberIds && memberIds.length > 0) {
        memberIds.forEach(memberId => {
          members.push({ user: memberId, role: 'member' });
        });
      }

      room = await Room.create({
        name,
        type,
        description,
        members,
        creator: creatorId,
      });
    }

    const populatedRoom = await Room.findById(room._id)
      .populate('members.user', 'username displayName avatar status')
      .populate('lastMessage');

    logger.info(`Room created: ${room._id} by ${creatorId}`);

    res.status(201).json({ success: true, data: { room: populatedRoom } });
  } catch (error) {
    logger.error('Create room error:', error);
    res.status(500).json({ success: false, message: 'Failed to create room', error: error.message });
  }
};

exports.getRooms = async (req, res) => {
  try {
    const userId = req.user.id;

    const rooms = await Room.find({
      'members.user': userId,
      isActive: true,
    })
      .sort({ lastActivity: -1 })
      .populate('members.user', 'username displayName avatar status')
      .populate('lastMessage')
      .populate('creator', 'username displayName');

    res.json({ success: true, data: { rooms } });
  } catch (error) {
    logger.error('Get rooms error:', error);
    res.status(500).json({ success: false, message: 'Failed to get rooms' });
  }
};

exports.getRoom = async (req, res) => {
  try {
    const { roomId } = req.params;
    const userId = req.user.id;

    const room = await Room.findById(roomId)
      .populate('members.user', 'username displayName avatar status')
      .populate('lastMessage')
      .populate('creator', 'username displayName');

    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    if (!room.isMember(userId)) {
      return res.status(403).json({ success: false, message: 'Not a member of this room' });
    }

    res.json({ success: true, data: { room } });
  } catch (error) {
    logger.error('Get room error:', error);
    res.status(500).json({ success: false, message: 'Failed to get room' });
  }
};

exports.addMember = async (req, res) => {
  try {
    const { roomId } = req.params;
    const { userId: newMemberId } = req.body;
    const userId = req.user.id;

    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    if (room.type === 'direct') {
      return res.status(400).json({ success: false, message: 'Cannot add members to direct rooms' });
    }

    if (!room.isAdmin(userId)) {
      return res.status(403).json({ success: false, message: 'Only admins can add members' });
    }

    await room.addMember(newMemberId);

    const populatedRoom = await Room.findById(roomId).populate('members.user', 'username displayName avatar');

    res.json({ success: true, data: { room: populatedRoom } });
  } catch (error) {
    logger.error('Add member error:', error);
    res.status(500).json({ success: false, message: 'Failed to add member' });
  }
};

exports.removeMember = async (req, res) => {
  try {
    const { roomId, userId: memberToRemove } = req.params;
    const userId = req.user.id;

    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    if (!room.isAdmin(userId)) {
      return res.status(403).json({ success: false, message: 'Only admins can remove members' });
    }

    await room.removeMember(memberToRemove);

    res.json({ success: true, message: 'Member removed' });
  } catch (error) {
    logger.error('Remove member error:', error);
    res.status(500).json({ success: false, message: 'Failed to remove member' });
  }
};

exports.leaveRoom = async (req, res) => {
  try {
    const { roomId } = req.params;
    const userId = req.user.id;

    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    const isAdmin = room.isAdmin(userId);
    const adminCount = room.members.filter(m => m.role === 'admin').length;

    if (isAdmin && adminCount === 1) {
      return res.status(400).json({
        success: false,
        message: 'You are the last admin. Assign another admin before leaving.'
      });
    }

    await room.removeMember(userId);

    res.json({ success: true, message: 'Left room successfully' });
  } catch (error) {
    logger.error('Leave room error:', error);
    res.status(500).json({ success: false, message: 'Failed to leave room' });
  }
};


exports.promoteMember = async (req, res) => {
  try {
    const { roomId, userId } = req.params;

    const adminUserId = req.user.id; // Current logged-in user

    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: 'Room not found' });
    }

    if (!room.isAdmin(adminUserId)) {
      return res.status(403).json({ success: false, message: 'Only admins can promote members' });
    }

    const updatedRoom = await room.promoteMember(userId);

    const populatedRoom = await Room.findById(roomId).populate(
      'members.user',
      'username displayName avatar'
    );

    res.json({ success: true, data: { room: populatedRoom } });
  } catch (error) {
    logger.error('Promote member error:', error);
    res.status(500).json({ success: false, message: 'Failed to promote member' });
  }
};

