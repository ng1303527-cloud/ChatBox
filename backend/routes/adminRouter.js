const express = require('express');
const authController = require('../controllers/authController');
const adminController = require('../controllers/adminController');

const router = express.Router();
router.use(authController.protect, authController.adminOnly);
router.get('/users', adminController.listUsers);
router.patch('/users/:userId', adminController.updateUser);
router.get('/chats', adminController.listChats);
router.patch('/chats/:chatId/users/:userId', adminController.updateChatMember);
router.get('/reports', adminController.listReports);
router.patch('/reports/:reportId', adminController.updateReport);

module.exports = router;
