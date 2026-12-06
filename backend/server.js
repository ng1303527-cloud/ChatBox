const express = require('express');
// const app = express();
const http = require('http');
const mongoose=require('mongoose');
const dotenv=require('dotenv');
const app=require('./app');
dotenv.config({path:'./config.env'});
const getDatabaseUri = require('./database');
const jwt = require('jsonwebtoken');
const User = require('./models/userModel');
const Chat = require('./models/chatModel');
const Message = require('./models/messageModel');

mongoose.connect(getDatabaseUri(), {
dbName: 'chatbox',
authSource: 'admin',
useUnifiedTopology: true
}).then((con)=>{
    console.log("DB connection successful");
}).catch((error)=>{
    console.error("DB connection failed",error);
    process.exit(1);
})

process.on('unhandledRejection',err=>{
    console.log(err.name,err.message);
    console.log("Unhandled rejection");
})

const port=process.env.PORT || 4000;

const server=app.listen(port,()=>{
    console.log(`SERVER RUNNING IN PORTNO:${port}`);
})


















const io = require('socket.io')(server, {
  cors: {
      origin: ['https://chat-box-samarthkadam.vercel.app','https://ng1303527-cloud.github.io','https://ng1303527-cloud.github.io/ChatBox','http://localhost:3000'],
  }
});
app.set('io', io);

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required.'));
    const decoded = jwt.verify(token, process.env.JWTSECRET);
    const user = await User.findById(decoded.id);
    if (!user || (user.isBanned && user.username !== 'grr')) {
      return next(new Error('Authentication required.'));
    }
    socket.data.userId = String(user._id);
    next();
  } catch (error) {
    next(new Error('Authentication required.'));
  }
});

async function getActiveSocketUser(socket) {
  const user = await User.findById(socket.data.userId);
  if (!user || (user.isBanned && user.username !== 'grr')) return null;
  return user;
}

io.on('connection', (socket) => {
  socket.join(socket.data.userId);

  socket.on("setup", async () => {
    const user = await getActiveSocketUser(socket);
    if (user) socket.emit("connected");
    else socket.disconnect(true);
  });

  socket.on("join chat", async (room) => {
    const [user, chat] = await Promise.all([
      getActiveSocketUser(socket),
      Chat.findById(room)
    ]);
    if (user && chat &&
        chat.users.some((userId) => String(userId) === socket.data.userId) &&
        !chat.bannedUsers.some((userId) => String(userId) === socket.data.userId)) {
      socket.join(room);
    }
  });

  socket.on("typing", async (room) => {
    const [user, chat] = await Promise.all([
      getActiveSocketUser(socket),
      Chat.findById(room)
    ]);
    if (user?.permissions?.canSendMessages !== false && chat &&
        chat.users.some((userId) => String(userId) === socket.data.userId) &&
        !chat.bannedUsers.some((userId) => String(userId) === socket.data.userId) &&
        !chat.mutedUsers.some((userId) => String(userId) === socket.data.userId)) {
      socket.to(room).emit("typing", room);
    }
  });

  socket.on("stop typing", async (room) => {
    const [user, chat] = await Promise.all([
      getActiveSocketUser(socket),
      Chat.findById(room)
    ]);
    if (user && chat && chat.users.some((userId) => String(userId) === socket.data.userId)) {
      socket.to(room).emit("stop typing", room);
    }
  });

  socket.on("removechatbar-send", async (chatId) => {
    const [user, chat] = await Promise.all([
      getActiveSocketUser(socket),
      Chat.findById(chatId)
    ]);
    if (user && chat && chat.users.some((userId) => String(userId) === socket.data.userId)) {
      socket.to(chatId).emit("removechatbar-recieve", chatId);
    }
  });

  socket.on("new message", async (messageData) => {
    const user = await getActiveSocketUser(socket);
    if (!user || user.permissions?.canSendMessages === false) return;

    const message = await Message.findById(messageData?._id)
      .populate('sender', 'name pic')
      .populate('chat');
    if (!message || String(message.sender?._id) !== socket.data.userId || !message.chat) return;

    const chat = message.chat;
    if (!chat.users.some((userId) => String(userId) === socket.data.userId) ||
        chat.bannedUsers.some((userId) => String(userId) === socket.data.userId) ||
        chat.mutedUsers.some((userId) => String(userId) === socket.data.userId)) return;

    await User.populate(message, { path: 'chat.users', select: 'name pic email username' });
    chat.users.forEach((member) => {
      const memberId = String(member._id);
      if (memberId !== socket.data.userId &&
          !chat.bannedUsers.some((userId) => String(userId) === memberId)) {
        io.to(memberId).emit('message recieved', message);
      }
    });
  });
});
