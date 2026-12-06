const Chat=require('../models/chatModel')
const catchAsync=require('../utils/catchAsync');
const AppError = require('../utils/AppError');
const User = require('../models/userModel');


exports.acessChat=catchAsync(async(req,res,next)=>{

    const {userId}=req.body;
     const objectId=req.user._id;
     const stringId = objectId.toString();
    req.user._id=stringId;



    if(!userId)
    {
        return next(new AppError("Something went wrong",400))
    }

    const otherUser=await User.findById(userId).select('blockedUsers');
    if(!otherUser) return next(new AppError('Member not found.',404));
    if((req.user.blockedUsers||[]).some((blockedId)=>blockedId.equals(userId)) ||
       (otherUser.blockedUsers||[]).some((blockedId)=>blockedId.equals(req.user._id))) {
        return next(new AppError('This direct chat is unavailable because one member has blocked the other.',403))
    }

    var isChat=await Chat.find({isGroupChat:false,$and:[
        {
            users:{$elemMatch:{$eq:req.user._id}},
        },{
            users:{$elemMatch:{$eq:userId}}
        }
    ]}).populate('users','name username pic').populate('latestMessage');

    isChat=await User.populate(isChat,{
        path:'latestMessage.sender',
        select:'name username pic'
    })

    if(isChat.length>0)
    {
        if(isChat[0].bannedUsers.some((bannedUser)=>bannedUser.equals(req.user._id)))
        {
            return next(new AppError('You are banned from this chat.',403))
        }
        res.send(isChat[0]);
    }
    else{
        if(req.user.permissions?.canCreateChats===false)
        {
            return next(new AppError('Your account is restricted from creating chats.',403))
        }
        var chatData={
            chatName:"sender",
            isGroupChat:false,
            users:[req.user._id,userId]
        }

        try{
            const createdChat=await Chat.create(chatData);
            const FullChat=await Chat.findOne({_id:createdChat._id}).populate("users","name username pic")
            res.status(200).json(FullChat);
        }catch(err)
        {
            next(new AppError("Something went wrong",400))
        }

    }

})


exports.fetchChats=catchAsync(async(req,res)=>{
    const data=await Chat.find({
        users:{$elemMatch:{$eq:req.user._id}},
        bannedUsers:{$ne:req.user._id}
    }).populate('users','name username pic blockedUsers')
      .populate('groupAdmin','name username pic')
      .populate('latestMessage')
      .sort({updatedAt:-1});

    const ownId=String(req.user._id);
    const blockedIds=new Set((req.user.blockedUsers||[]).map(String));
    const visibleChats=data.filter((chat)=>chat.isGroupChat||!chat.users.some((member)=>{
        const memberId=String(member._id);
        return memberId!==ownId&&(blockedIds.has(memberId)||(member.blockedUsers||[]).some((id)=>String(id)===ownId));
    }));
    visibleChats.forEach((chat)=>{
        chat.users.forEach((member)=>{member.blockedUsers=undefined;});
    });
    const populatedChats=await User.populate(visibleChats,{
        path:'latestMessage.sender',
        select:'name username pic'
    });
    res.status(200).json({status:'success',data:populatedChats});
})

exports.createGroupChat=catchAsync(async(req,res,next)=>{

    if(req.user.permissions?.canCreateChats===false)
    {
        return next(new AppError('Your account is restricted from creating chats.',403))
    }

    if(!req.body.users||!req.body.name){
        return next(new AppError('Please Fill all the fields',400));
    }
    var users=JSON.parse(req.body.users);
    if(users.length<2)
    {
        return next(new AppError("Group should require atleast 3 users",400))
    }
    users.push(req.user);

    try{
        const groupChat=await Chat.create({
            chatName:req.body.name,
            users:users,
            isGroupChat:true,
            groupAdmin:req.user
        })

        const fgroupChat=await Chat.findOne({_id:groupChat._id}).populate('users','name username pic').populate('groupAdmin','name username pic');
        
        res.status(200).json({
            status:'success',
            fgroupChat
        })


    }catch(error)
    {
        next(new AppError(error,400));
    }

})


exports.renameGroup=catchAsync(async(req,res,next)=>{

    const {chatId,chatName}=req.body;
    const updatedChat=await Chat.findByIdAndUpdate(chatId,{
        chatName
    },
    {
        new:true
    }).populate('users','name username pic').populate('groupAdmin','name username pic');

    if(!updatedChat)
    return next(new AppError("Something went wrong",400));

    res.status(200).json({
        status:'success',
        updatedChat
    })

})

exports.AddPersonGroup=catchAsync(async(req,res,next)=>{

    const {chatId,userId}=req.body;
    const added=await Chat.findByIdAndUpdate(chatId,{
        $push:{users:userId},
    },{
        new:true
    }).populate('users','name username pic').populate('groupAdmin','name username pic');

    if(!added)
    return next(new AppError("User not added",400));

    res.status(200).json({
        status:'success',
        added
    })
})


exports.RemovePersonGroup=catchAsync(async(req,res,next)=>{

    const {chatId,userId}=req.body;
    const removed= await Chat.findByIdAndUpdate(chatId,{
        $pull:{users:userId},
    },{
        new:true
    }).populate('users','name username pic').populate('groupAdmin','name username pic');

    if(!removed)
    return next(new AppError("User not added",400));

    res.status(200).json({
        status:'success',
        removed
    })
})

exports.DeleteChat=catchAsync(async(req,res,next)=>{
    const {chatId}=req.body;
    const user=await Chat.findByIdAndDelete(chatId)

    res.status(204).json({
        status:'success',
        user
    })
})