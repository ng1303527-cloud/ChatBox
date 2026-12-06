const express = require('express');
const authController = require('../controllers/authController');
const serverController = require('../controllers/serverController');
const messageController = require('../controllers/messageController');

const router = express.Router();
router.use(authController.protect);
router.get('/', serverController.listServers);
router.post('/', serverController.createServer);
router.post('/join', serverController.joinServer);
router.get('/:serverId/channels', serverController.listChannels);
router.post('/:serverId/channels', serverController.createChannel);
router.patch('/:serverId/channels/:channelId/permissions', serverController.setChannelPermissions);
router.get('/:serverId/members', serverController.listMembers);
router.post('/:serverId/roles', serverController.createRole);
router.patch('/:serverId/members/:userId/role', serverController.assignRole);
router.get('/channels/:channelId/messages', messageController.getChannelMessages);
router.post('/channels/:channelId/messages', messageController.sendMessage);

module.exports = router;
