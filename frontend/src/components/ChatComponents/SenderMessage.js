import React from "react";
import VoiceNotePlayer from "./VoiceNotePlayer";

function SenderMessage({ id, time, content, audioId, replyTo, isDeleted, message, onReply, onDelete }) {
  const messageTime = new Date(time);

  return (
    <div className="max-w-[60%] ml-auto h-auto">
      <div className="flex flex-row relative justify-end my-1 max-w-[100%] h-auto">
        <div className="bg-[#014DFE] min-w-[50px] max-w-[100%] rounded-tl-lg font-Roboto rounded-bl-xl rounded-br-lg rouned-bl-lg text-white box-border px-2 pe-5 py-2 flex flex-col flex-wrap items-end max-[900px]:text-sm mr-2 flex justify-around"> 
          {replyTo && <p className="w-full border-l-2 border-white/60 pl-2 text-xs opacity-80">Reply to {replyTo.sender?.username || replyTo.sender?.name}: {replyTo.content || 'Voice note'}</p>}
          {audioId && !isDeleted ? <VoiceNotePlayer audioId={audioId._id || audioId} /> : null}
          {content && <p className="w-[100%] text-left text-wrap mr-5 mb-2" style={{wordWrap:"break-word"}}>{content}</p>}
          {isDeleted && <p className="w-[100%] text-left italic opacity-75">Message deleted</p>}
          <p className="absolute bottom-[3px] right-4 text-[9px] pl-2 flex items-end font-normal">{`${String(messageTime.getHours()%12 || 12).padStart(2,'0')}:${String(messageTime.getMinutes()).padStart(2,'0')} ${messageTime.getHours()>=12?'pm':'am'}`}</p>
        </div>
      </div>
      {!isDeleted && (
        <div className="flex justify-end gap-3 pr-3 text-xs">
          <button type="button" onClick={() => onReply?.(message)}>Reply</button>
          <button type="button" onClick={() => onDelete?.(id)}>Delete</button>
        </div>
      )}
    </div>
  );
}

export default React.memo(SenderMessage);
