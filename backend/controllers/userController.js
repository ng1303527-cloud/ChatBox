const User=require('../models/userModel');
const catchAsync=require('../utils/catchAsync');
const AppError = require('../utils/AppError');
const Chat=require('../models/chatModel');
const multer=require('multer');
const mongoose=require('mongoose');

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

    const search=typeof req.query.search==='string'?req.query.search.trim():'';
    const escapedSearch=search.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const keyword=escapedSearch?{$or:[{name:{$regex:escapedSearch,$options:"i"}},{username:{$regex:escapedSearch,$options:"i"}}]}:{};
    const users=await User.find({
      ...keyword,
      _id:{$nin:[req.user._id,...(req.user.blockedUsers||[])]},
      blockedUsers:{$ne:req.user._id}
    }).select('name username pic')

    res.status(200).json({
        status:'success',
        users
    })
})

exports.getPublicProfile=catchAsync(async(req,res,next)=>{
  const user=await User.findById(req.params.userId).select('name username pic');
  if(!user) return next(new AppError('Member not found.',404));
  const isBlocked=(req.user.blockedUsers||[]).some((id)=>id.equals(user._id));
  res.status(200).json({status:'success',user,isBlocked});
});

exports.updateBlock=catchAsync(async(req,res,next)=>{
  const {userId}=req.params;
  if(!mongoose.Types.ObjectId.isValid(userId)||String(req.user._id)===userId){
    return next(new AppError('Choose a valid member to block or unblock.',400));
  }
  const target=await User.findById(userId).select('_id');
  if(!target) return next(new AppError('Member not found.',404));
  const blocked=req.method==='POST';
  await User.updateOne(
    {_id:req.user._id},
    blocked?{$addToSet:{blockedUsers:userId}}:{$pull:{blockedUsers:userId}}
  );
  const io=req.app.get('io');
  if(blocked) {
    const chats=await Chat.find({
      isGroupChat:false,
      users:{$all:[req.user._id,userId]}
    }).select('_id');
    for(const chat of chats) {
      io?.in(String(req.user._id)).socketsLeave(String(chat._id));
      io?.in(userId).socketsLeave(String(chat._id));
    }
  }
  res.status(200).json({status:'success',blocked});
});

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