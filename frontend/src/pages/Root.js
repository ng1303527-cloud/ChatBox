import React from 'react'
import logo from '../assets/images/send-mail.png'
import Title from '../components/ChatComponents/Title'
import Menu from '../components/RootComponents/Menu'
import { Outlet, redirect, useLocation } from 'react-router-dom';
import UserCard from '../components/RootComponents/UserCard';
import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { setUser } from '../services/Actions/User/actions';
import { useLoaderData } from 'react-router-dom';
import { connectSocket, socket } from '../socket/socket';
import { ActiveChatNotify, addIncomingUserChatBar, moveChatToTop, updateChatBar } from '../services/Actions/Chat/action';


export default function Root() {
 const dispatch=useDispatch();
  const data=useLoaderData()
  const location=useLocation();
  const chats=useSelector((state)=>state.chat.AllChats);
  const activeChat=useSelector((state)=>state.chat.activeChat);
  const messageContextRef=useRef({chats,activeChat,path:location.pathname});
  messageContextRef.current={chats,activeChat,path:location.pathname};
  const [serverUnread,setServerUnread]=useState(()=>{
    const unread=JSON.parse(localStorage.getItem('serverChannelUnread') || '{}');
    return Object.values(unread).reduce((sum,count)=>sum+count,0);
  });

  useEffect(()=>{
    dispatch(setUser(data));
    connectSocket();
  },[dispatch,data])

   useEffect(()=>{
     const handleDirectMessage=(message)=>{
       const chatId=message.chat?._id;
       if(!chatId) return;
       const {chats: currentChats,activeChat: currentActiveChat,path}=messageContextRef.current;
       const chatExists=currentChats.some((chat)=>chat._id===chatId);
       if(!chatExists) {
         dispatch(addIncomingUserChatBar({
           ...message.chat,
           latestMessage: { content: message.content || (message.audio ? 'Voice note' : '') },
             updatedAt: message.createdAt,
           notify: true
         }));
       } else if(path.endsWith('/message') && currentActiveChat?._id===chatId) {
         dispatch(updateChatBar(chatId,message.content || (message.audio ? 'Voice note' : '')));
         return;
       } else {
         dispatch(ActiveChatNotify(chatId));
         dispatch(moveChatToTop(chatId));
       }
       dispatch(updateChatBar(chatId,message.content || (message.audio ? 'Voice note' : '')));
     };

     const handleChannelMessage=(message)=>{
       const channelId=message.channel?._id || message.channel;
       const activeChannel=localStorage.getItem('activeServerChannel');
       if(channelId && channelId!==activeChannel) {
         const unread=JSON.parse(localStorage.getItem('serverChannelUnread') || '{}');
         unread[channelId]=(unread[channelId] || 0)+1;
         localStorage.setItem('serverChannelUnread',JSON.stringify(unread));
         setServerUnread(Object.values(unread).reduce((sum,count)=>sum+count,0));
       }
     };

     const refreshServerUnread=()=>{
       const unread=JSON.parse(localStorage.getItem('serverChannelUnread') || '{}');
       setServerUnread(Object.values(unread).reduce((sum,count)=>sum+count,0));
     };

     socket.on('message recieved',handleDirectMessage);
     socket.on('channel message received',handleChannelMessage);
     window.addEventListener('server-channel-unread-change',refreshServerUnread);
     return ()=>{
       socket.off('message recieved',handleDirectMessage);
       socket.off('channel message received',handleChannelMessage);
       window.removeEventListener('server-channel-unread-change',refreshServerUnread);
     };
   },[dispatch]);


//   useEffect(()=>{
    
//     const checkIfTokenExpired=async()=>{
//       const cookie=localStorage.getItem('jwt');
//       const response=await fetch(`http://127.0.0.1:4000/api/v1/users/protect`,{
//       method:'post',
//       headers:{
//         'Content-type':'application/json',
//         'Authorization':`Bearer ${cookie}`
//       }
//     })
  
//     const data=await response.json();
//     if(data.status==='success')
//     {
//       dispatch(setUser(data.user));
//     }
//     else{
//       navigate('/');
//     }
//   }
//     checkIfTokenExpired()
//   },[dispatch,navigate])

  return (
    <div className='h-[100vh] flex flex-row'>
    <div className='h-[100vh] max-[1250px]:w-[18vw] max-[1024px]:w-[8vw] w-[20vw] grid grid-rows-[1fr,6fr,0.8fr]'>
    <div className=" flex  flex-row  items-center border-[1px] border-[#f5f5f5]">
      <div className='flex flex-row ml-[15%]  items-center'>
     <img alt='logo' className="h-8 mr-1 max-[1250px]:h-7" src={logo}></img> <Title black={true} title='ChatBox'></Title>
      </div>
    </div>
    <div className='border-[1px] border-[#f5f5f5]'><Menu isAdmin={data.username==='grr'} serverUnread={serverUnread}></Menu></div>
    <div className='border-[1px] border-[#f5f5f5] flex item-center'>
      <UserCard></UserCard>
    </div>
    </div>
    <Outlet></Outlet>
    </div>
  )
}

export  async function loader({request})
{
    const cookie=localStorage.getItem('jwt');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const response=await fetch(`${process.env.REACT_APP_API_URL}/api/v1/users/protect`,{
        method:'post',
        signal: controller.signal,
        headers:{
          'Content-type':'application/json',
          'Authorization':`Bearer ${cookie}`
        }
      });

      const data=await response.json();

      if(data.status!=='success') {
        localStorage.removeItem('jwt');
        localStorage.removeItem('info');
        return redirect('/');
      }

      localStorage.setItem('info',JSON.stringify(data.user));
      return data.user;
    } catch (error) {
      console.error('Unable to verify the login session.', error);
      return redirect('/');
    } finally {
      clearTimeout(timeoutId);
    }
  }