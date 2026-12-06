const catchAsync = require("../utils/catchAsync");
const AppError = require('../utils/AppError');
const Message=require('../models/messageModel')
const User=require('../models/userModel')
const Chat=require('../models/chatModel');


exports.sendMessage=catchAsync(async(req,res,next)=>{

    const {content,chatId}=req.body;

    if(!content||!chatId)
    {
        return next(new AppError("Invalid data passed into request",400))
    }

    if(req.user.permissions?.canSendMessages===false)
    {
        return next(new AppError('Your account is restricted from sending messages.',403))
    }

    const chat=await Chat.findById(chatId);
    if(!chat || !chat.users.some((userId)=>userId.equals(req.user._id)))
    {
        return next(new AppError('You are not a member of this chat.',403))
    }
    if(chat.bannedUsers.some((userId)=>userId.equals(req.user._id)))
    {
        return next(new AppError('You are banned from this chat.',403))
    }
    if(chat.mutedUsers.some((userId)=>userId.equals(req.user._id)))
    {
        return next(new AppError('You are restricted from sending messages in this chat.',403))
    }

    let newMessage={
        sender:req.user._id,
        content:content,
        chat:chatId
    };

    let message=await Message.create(newMessage);
    message=await message.populate("sender","name pic")
    message=await message.populate("chat")
    message=await User.populate(message,{
        path:'chat.users',
        select:'name pic email'
    })

    await Chat.findByIdAndUpdate(req.body.chatId,{latestMessage:message})
    res.status(200).json({
        status:'success',
        data:message
    })

})

exports.getAllMessages=catchAsync(async(req,res,next)=>{

    const chat=await Chat.findById(req.params.chatId);
    if(!chat || !chat.users.some((userId)=>userId.equals(req.user._id)) ||
       chat.bannedUsers.some((userId)=>userId.equals(req.user._id)))
    {
        return next(new AppError('You do not have access to this chat.',403))
    }

    const message=await Message.find({chat:req.params.chatId}).populate('sender',"name pic email");

    if(!message)
    {
        next(new AppError('Something went wrong while fetching messages',400))
    }
    
    res.status(200).json({
        status:'success',
        message:message
    })

})