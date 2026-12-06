const express=require('express');
const router=express.Router();
const authController=require('../controllers/authController')
const messageController=require('../controllers/messageController');

router.post('/audio',authController.protect,messageController.uploadAudio,messageController.sendAudioMessage)
router.get('/audio/:audioId',authController.protect,messageController.getAudio)
router.post('/',authController.protect,messageController.sendMessage)
router.post('/:messageId/report',authController.protect,messageController.reportMessage)
router.delete('/:messageId',authController.protect,messageController.deleteMessage)
router.get('/:chatId',authController.protect,messageController.getAllMessages);

module.exports=router;