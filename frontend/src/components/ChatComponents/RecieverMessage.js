import React from "react";
import { Avatar } from "@mui/material";
import Tooltip from "@mui/material/Tooltip";
import VoiceNotePlayer from "./VoiceNotePlayer";
import { Link } from "react-router-dom";

function RecieverMessage({
  img,
  content,
  message,
  isSameSender,
  name,
  isGroupChat,
  time,
  senderId,
  audioId,
  replyTo,
  isDeleted,
  onReply,
  onReport,
}) {

  const messageTime = new Date(time);
  const showAvatar = isGroupChat && !isSameSender;

  return (
    <div className="max-w-[60%]">
      <div className="flex flex-row justify-start my-1">
        {showAvatar && (
          <Link to={`/home/profile/${senderId}`} aria-label={`View ${name}'s profile`}>
          <Tooltip title={name} arrow placement="top-start">
            <Avatar
              referrerPolicy="no-referrer"
              alt={`${name}'s profile picture`}
              src={
                img.startsWith("user")
                  ? `${process.env.REACT_APP_API_URL}/${img}`
                  : img
              }
            ></Avatar>
          </Tooltip>
          </Link>
        )}
        <div className="bg-[#FFFFFF] max-w-[100%] relative rounded-tr-lg ml-[1%] font-Roboto rounded-br-lg rounded-bl-lg box-border px-2 pt-2 pb-2 flex flex-col items-end max-[900px]:text-sm flex justify-between">
          {replyTo && <p className="w-full border-l-2 border-blue-500 pl-2 text-xs text-gray-600">Reply to {replyTo.sender?.username || replyTo.sender?.name}: {replyTo.content || 'Voice note'}</p>}
          {audioId && !isDeleted ? <VoiceNotePlayer audioId={audioId._id || audioId} /> : null}
          {content && <p className="w-[100%] min-w-[50px] pe-5 pb-2" style={{wordWrap:"break-word"}}>{content}</p>}
          {isDeleted && <p className="w-[100%] min-w-[50px] italic text-gray-500">Message deleted</p>}
          <p className="absolute bottom-[3px] right-2 text-[9px] pl-2 flex items-end font-medium">{`${String(messageTime.getHours() % 12 || 12).padStart(2, '0')}:${String(messageTime.getMinutes()).padStart(2, '0')} ${messageTime.getHours() >= 12 ? 'pm' : 'am'}`}</p>
        </div>
      </div>
      {!isDeleted && (
        <div className="ml-12 flex gap-3 text-xs text-gray-600">
          <button type="button" onClick={() => onReply?.(message)}>Reply</button>
          <button type="button" onClick={() => onReport?.(message._id)}>Report</button>
        </div>
      )}
    </div>
  );
}

export default React.memo(RecieverMessage);
