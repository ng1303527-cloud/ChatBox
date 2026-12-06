const User=require('../models/userModel');
const catchAsync=require('../utils/catchAsync');
const AppError = require('../utils/AppError');
const Chat=require('../models/chatModel');
const multer=require('multer');

const multerstorage=multer.diskStorage({
  destination:(req,file,cb)=>{
    cb(null,'public/img/user')
  },
  filename:(req,file,cb)=>{
    const ext=file.mimetype.split('/')[1];
    cb(null,`user-${req.user._id}-${Date.now()}.${ext}`)
  }
})

const multerfilter=(req,file,cb)=>{

  if(file.mimetype.startsWith('image'))
  {
    cb(null,true);
  }
  else{
    cb(new AppError(`Please upload images only`,400),false);
  }
}

const upload=multer({
  storage:multerstorage,
  fileFilter:multerfilter
})

exports.uploadUserPhoto=upload.single('photo')
exports.getAllUsers=catchAsync(async(req,res)=>{

    const keyword=req.query.search?{$or:[{name:{$regex:req.query.search,$options:"i"}},{username:{$regex:req.query.search,$options:"i"}},{email:{$regex:req.query.search,$options:"i"}}]}:{};
    const users=await User.find(keyword).find({_id:{$ne:req.user._id}})

    res.status(200).json({
        status:'success',
        users
    })

})

exports.UpdateMe=catchAsync(async(req,res,next)=>{
    const username=typeof req.body.username==='string'?req.body.username.trim().toLowerCase():'';
    if(username==='grr' && req.user.username!=='grr')
    {
      return next(new AppError('This username is reserved.',403))
    }
    if(req.user.username==='grr')
    {
      return next(new AppError('The administrator username cannot be changed.',403))
    }

    if(!/^[a-z0-9_-]{3,30}$/.test(username))
    {
      return next(new AppError('Please provide a valid username',400))
    }

    const updatedUser = await User.findByIdAndUpdate(req.user.id, {
        username,
        name:username
      }, {
        new: true,
        runValidators: true
      });
      
      res.status(200).json({
        status:'success',
        updatedUser
      })
})

exports.UploadPhoto=catchAsync(async(req,res,next)=>{

  let data;
  if (req.file)
  data= req.file.filename;
  const updatedUser = await User.findByIdAndUpdate(req.user.id,{pic:data}, {
    new: true,
    runValidators: true
  });

  res.status(200).json({
    status:'success',
    data:{
      user:updatedUser
    }
  })
})

// exports.AvailableUsersToCreateGroup=catchAsync(async(req,res)=>{

    
// })