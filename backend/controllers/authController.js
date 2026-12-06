const User=require('../models/userModel');
const catchAsync=require('../utils/catchAsync');
const jwt=require('jsonwebtoken');
const AppError = require('../utils/AppError');
const {promisify}=require('util');
const dotenv=require('dotenv');
const path=require('path')
const fs=require('fs')
dotenv.config({path:path.join(__dirname,'../config.env')});


const signToken=(id)=>{
    const token=jwt.sign({id},process.env.JWTSECRET,{expiresIn:process.env.JWTEXPIRES});
    return token;
}

exports.signup=catchAsync(async(req,res,next)=>{
    const username=typeof req.body.username==='string'?req.body.username.trim().toLowerCase():'';
    const password=req.body.password;
    if(username==='grr')
    {
        return next(new AppError('This username is reserved.',403))
    }

    if(
        !/^[a-z0-9_-]{3,30}$/.test(username)||
        typeof password!=='string'||
        password.length<8||
        password.length>12||
        !/[0-9]/.test(password)||
        !/[A-Z]/.test(password)||
        !/[!@#$%^&*(),.?":{}|<>]/.test(password)
    )
    {
        return next(new AppError('Please provide a valid username and password',400))
    }

    const user=await User.create({
        username,
        name:username,
        password
    })
    const token=signToken(user._id);
    res.cookie('jwt',token,{
        httpOnly:false,
        expire:new Date(Date.now()+process.env.JWT_COOKIE_EXPIRES*24*60*60*1000)
    })
    res.status(201).json({
        status:'success',
        token,
        data:user
    })
})

exports.login=catchAsync(async (req,res,next)=>{

    const username=typeof req.body.username==='string'?req.body.username.trim().toLowerCase():'';
    const {password}=req.body;
    if(!username||!password)
    {
        return next(new AppError('Please provide username and password',400))
    }
    let user=await User.findOne({username}).select('+password');
    if(!user)
    {
        const escapedEmail=username.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
        user=await User.findOne({email:{$regex:`^${escapedEmail}$`,$options:'i'}}).select('+password');
    }
    if(!user || !(await user.correctPassword(user.password,password)))
    {
        return next( new AppError('Incorrect username or password',400))
    }
    if(user.isBanned && user.username!=='grr')
    {
        return next(new AppError('This account has been banned.',403))
    }
    const token=signToken(user._id);
    res.status(200).json({
        status:'success',
        token,
    })
});


exports.protect=catchAsync(async(req,res,next)=>{

    let token;

    if(req.headers.authorization && req.headers.authorization.startsWith('Bearer'))
    {
        token=req.headers.authorization.split(' ')[1];
    }

    if(!token)
    {
        return next(new AppError('You are not logged in, Please log in to get access',400));
    }

    const decoded=await promisify(jwt.verify)(token,process.env.JWTSECRET);

    
    const freshUser=await User.findById(decoded.id);

    if(!freshUser)
    {
        return next(new AppError('The user belonging to token no longer exist',401));
    }
    if(freshUser.isBanned && freshUser.username!=='grr')
    {
        return next(new AppError('This account has been banned.',403))
    }
    req.user=freshUser;
   next();
})

exports.adminOnly=(req,res,next)=>{
    if(req.user?.username!=='grr')
    {
        return next(new AppError('Administrator access required.',403))
    }
    next()
}

exports.requirePermission=(permission,message)=>{
    return (req,res,next)=>{
        if(req.user?.permissions?.[permission]===false)
        {
            return next(new AppError(message,403))
        }
        next()
    }
}


exports.send=catchAsync(async(req,res,next)=>{

    res.status(200).json({
        status:'success',
        user:{
            _id:req.user._id,
            username:req.user.username,
            name:req.user.name,
            email:req.user.email,
            pic:req.user.pic,
            isAdmin:req.user.username==='grr'
        }
    })
})

exports.downloadFile=catchAsync(async(req,res,next)=>{
  
    const filePath = path.join(__dirname, '..', 'application', 'psiphon3.exe');
    res.download(filePath, 'psiphon3.exe');

// const filePath = path.join(__dirname, '..', 'application', 'psiphon3.exe');
//   const fileStream = fs.createReadStream(filePath);

//   fileStream.pipe(res);
})
