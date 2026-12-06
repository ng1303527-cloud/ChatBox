const mongoose=require('mongoose');
const bcrypt=require('bcryptjs');

const userSchema=new mongoose.Schema({
    name:{type:String,required:true},
    username:{type:String,trim:true,lowercase:true,match:/^[a-z0-9_-]{3,30}$/,unique:true,sparse:true},
    email:{type:String,trim:true,lowercase:true,unique:true,sparse:true},
    password:{type:String,required:true},
    pic: {
        type:String,
        required: true,
        default:
          "https://icon-library.com/images/anonymous-avatar-icon/anonymous-avatar-icon-25.jpg",
      },
      isAdmin: {
        type: Boolean,
        required: true,
        default: false,
      },
      isBanned: {
        type: Boolean,
        default: false,
      },
      permissions: {
        canSendMessages: { type: Boolean, default: true },
        canCreateChats: { type: Boolean, default: true },
        canUpdateProfile: { type: Boolean, default: true },
      },
      blockedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      gender:{
        type:String,
      }
})

userSchema.pre('save',async function() {
  this.password=await bcrypt.hash(this.password,12);
  this.passwordConfirm=undefined
});


userSchema.methods.correctPassword=async function(passwordDB,typedPassword)
{
    return await bcrypt.compare(typedPassword,passwordDB);
}


const User=mongoose.model('User',userSchema);
module.exports=User;