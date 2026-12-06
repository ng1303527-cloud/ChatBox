const express=require('express');
const router=express.Router();
const authController=require('../controllers/authController');
const userController=require('../controllers/userController');


router.get('/',authController.protect,userController.getAllUsers)
// router.get('/groupUsers',authController.protect,userController.AvailableUsersToCreateGroup)
router.post('/updateMe',authController.protect,authController.requirePermission('canUpdateProfile','Your account is restricted from changing profile details.'),userController.UpdateMe)
router.post('/signup',authController.signup);
router.post('/login',authController.login);
router.post('/protect',authController.protect,authController.send);
router.post('/uploadPhoto',authController.protect,authController.requirePermission('canUpdateProfile','Your account is restricted from changing profile details.'),userController.uploadUserPhoto,userController.UploadPhoto)


module.exports=router;