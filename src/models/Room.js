const mongoose = require('mongoose');

const RoomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: function() {
        return this.type === 'group';
      },
      trim: true,
      maxlength: [100, 'Room name cannot exceed 100 characters'],
    },
    type: {
      type: String,
      enum: ['direct', 'group', 'channel'],
      default: 'direct',
      required: true,
    },
    description: {
      type: String,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    avatar: {
      type: String,
      default: 'https://ui-avatars.com/api/?name=Group&background=random',
    },
    members: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        role: {
          type: String,
          enum: ['admin', 'moderator', 'member'],
          default: 'member',
        },
        joinedAt: {
          type: Date,
          default: Date.now,
        },
        isMuted: {
          type: Boolean,
          default: false,
        },
      },
    ],
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message',
    },
    lastActivity: {
      type: Date,
      default: Date.now,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    settings: {
      allowMemberInvite: {
        type: Boolean,
        default: true,
      },
      allowMediaSharing: {
        type: Boolean,
        default: true,
      },
      requireApprovalToJoin: {
        type: Boolean,
        default: false,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Indexes
RoomSchema.index({ members: 1 });
RoomSchema.index({ type: 1 });
RoomSchema.index({ lastActivity: -1 });

// Create unique index for direct messages between two users
RoomSchema.index(
  { 'members.user': 1, type: 1 },
  {
    unique: true,
    partialFilterExpression: { type: 'direct' },
  }
);

// Method to add member
RoomSchema.methods.addMember = function(userId, role = 'member') {
  const existingMember = this.members.find(
    (member) => member.user.toString() === userId.toString()
  );

  if (existingMember) {
    return this; // Already a member
  }

  this.members.push({
    user: userId,
    role,
    joinedAt: Date.now(),
  });

  return this.save();
};

// Method to remove member
RoomSchema.methods.removeMember = function(userId) {
  this.members = this.members.filter(
    (member) => member.user.toString() !== userId.toString()
  );

  return this.save();
};

// Method to check if user is member
RoomSchema.methods.isMember = function (userId) {
  if (!userId) return false;

  const userIdStr = userId.toString();

  // Creator always allowed
  if (this.creator?.toString() === userIdStr) {
    return true;
  }

  return this.members.some((member) => {
    const memberId =
      member.user?._id
        ? member.user._id.toString()
        : member.user.toString();

    return memberId === userIdStr;
  });
};


// src/models/Room.js
RoomSchema.methods.promoteMember = async function (id) {
  if (!id) {
    throw new Error('Member ID is required');
  }

  const idStr = id.toString();

  const member = this.members.find(m => {
    if (!m) return false;

    // Case 1: subdocument _id (members._id)
    if (m._id && m._id.toString() === idStr) {
      return true;
    }

    if (!m.user) return false;

    // Case 2: populated user
    if (typeof m.user === 'object' && m.user._id) {
      return m.user._id.toString() === idStr;
    }

    // Case 3: unpopulated ObjectId
    return m.user.toString() === idStr;
  });

  if (!member) {
    throw new Error('User is not a member of this room');
  }

  member.role = 'admin';

  await this.save();
  return this;
};


// Method to check if user is admin
RoomSchema.methods.isAdmin = function(userId) {
  const member = this.members.find(
    (member) => member.user.toString() === userId.toString()
  );

  return member && member.role === 'admin';
};

// Method to promote member to admin
RoomSchema.methods.promoteToAdmin = function(userId) {
  const member = this.members.find(
    (member) => member.user.toString() === userId.toString()
  );

  if (member) {
    member.role = 'admin';
  }

  return this.save();
};

// Method to update last activity
RoomSchema.methods.updateLastActivity = function(messageId = null) {
  this.lastActivity = Date.now();
  if (messageId) {
    this.lastMessage = messageId;
  }
  return this.save();
};

// Method to mute/unmute member
RoomSchema.methods.toggleMuteMember = function(userId) {
  const member = this.members.find(
    (member) => member.user.toString() === userId.toString()
  );

  if (member) {
    member.isMuted = !member.isMuted;
  }

  return this.save();
};

// Static method to find or create direct room
RoomSchema.statics.findOrCreateDirectRoom = async function(user1Id, user2Id) {
  // Check if room already exists
  let room = await this.findOne({
    type: 'direct',
    'members.user': { $all: [user1Id, user2Id] },
  });

  if (!room) {
    // Create new direct room
    room = await this.create({
      type: 'direct',
      members: [
        { user: user1Id, role: 'member' },
        { user: user2Id, role: 'member' },
      ],
      creator: user1Id,
    });
  }

  return room;
};

module.exports = mongoose.model('Room', RoomSchema);