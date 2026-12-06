const mongoose=require('mongoose');

const messageSchema=new mongoose.Schema({
    sender:{type:mongoose.Schema.Types.ObjectId,ref:'User'},
    content:{
        type:String,
        trim:true
    },
    chat:{type:mongoose.Schema.Types.ObjectId,ref:'Chat'},
    channel:{type:mongoose.Schema.Types.ObjectId,ref:'Channel'},
    replyTo:{type:mongoose.Schema.Types.ObjectId,ref:'Message'},
    audio:{type:mongoose.Schema.Types.ObjectId,ref:'AudioAsset'},
    isDeleted:{type:Boolean,default:false},
    readBy:[{type:mongoose.Schema.Types.ObjectId,ref:'User'}]
},{timestamps:true})

const Message=new mongoose.model('Message',messageSchema)

module.exports=Message;