const assert = require('node:assert/strict');
const { test } = require('node:test');
const User = require('../models/userModel');
const Chat = require('../models/chatModel');

test('new accounts default to unrestricted and unbanned', () => {
  const user = new User({ name: 'member', username: 'member', password: 'Password1!' });
  assert.equal(user.isBanned, false);
  assert.deepEqual(user.permissions.toObject(), {
    canSendMessages: true,
    canCreateChats: true,
    canUpdateProfile: true
  });
});

test('new chats start with no chat-specific restrictions', () => {
  const chat = new Chat();
  assert.deepEqual(chat.bannedUsers, []);
  assert.deepEqual(chat.mutedUsers, []);
});
