import React, { useEffect, useState } from "react";
import { Avatar } from "@mui/material";
import MoreHorizOutlinedIcon from "@mui/icons-material/MoreHorizOutlined";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import { useSelector } from "react-redux";
import { getSender } from "../../helper/Reusable";
import { socket } from "../../socket/socket";
import groupLogo from '../../assets/images/group.png'
import { Link } from 'react-router-dom'

export default function ChatTitle({ openChatModel, onBackToChats }) {
  const data = useSelector((state) => state.chat.activeChat);
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    if (data === null) return;


    const setTypeHandler=(room)=>{
      setIsTyping(data._id===room)
    }
  
    const unsetTypeHandler=(room)=>{
      setIsTyping(false);
    }
  

    socket.on("typing", setTypeHandler);
    socket.on("stop typing",unsetTypeHandler);

    return ()=>{
      socket.off("typing",setTypeHandler);
      socket.off("stop typing",unsetTypeHandler);
    }

  }, [data]);

  if (data === null) return <></>;

  const isGroupChat = data.isGroupChat;
  let user;
  if (isGroupChat) {
    user = { name: data.chatName };
  } else {
    user = getSender(data.users);
  }

  return (
    <div className="flex flex-row items-center px-[5%] box-border justify-between w-[100%]">
      <div className="flex min-w-0 flex-row items-center">
        <button type="button" onClick={onBackToChats} aria-label="Back to chats" className="mr-2 hidden rounded-full p-2 hover:bg-gray-100 max-[640px]:inline-flex">
          <ArrowBackRoundedIcon fontSize="small" />
        </button>
        {isGroupChat ? (
          <Avatar
            referrerPolicy="no-referrer"
            alt="Group-pic"
            sx={{ width: 48, height: 48 }}
            src={groupLogo}
          />
        ) : (
          <Link to={`/home/profile/${user._id}`} aria-label={`View ${user.name}'s profile`}>
            <Avatar
              referrerPolicy="no-referrer"
              alt={`${user.name}'s profile picture`}
              sx={{ width: 48, height: 48 }}
              src={user.pic?.startsWith('user') ? `${process.env.REACT_APP_API_URL}/${user.pic}` : user.pic}
            />
          </Link>
        )}
        <div className="flex flex-col ml-3">
          <div className="max-w-[45vw] truncate text-xl font-Roboto font-semibold">{user.name}</div>
          {isTyping && (
            <div className="text-xs font-normal  text-[#30C730]">
              {data.isGroupChat ? "Someone" : user.name} is typing...
            </div>
          )}
        </div>
      </div>
      <button type="button" onClick={openChatModel} aria-label="Chat details" className="rounded-full p-2 hover:bg-gray-100">
        <MoreHorizOutlinedIcon
          color="action"
        />
      </button>
    </div>
  );
}
