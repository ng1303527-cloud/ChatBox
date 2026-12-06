import React, { useEffect, useRef, useState } from "react";
import RecieverMessage from "./RecieverMessage";
import SenderMessage from "./SenderMessage";
import { useSelector } from "react-redux";
import Advertisement from "./Advertisement";
import CircularLoading from "./CircularLoading";
import { isSender } from "../../helper/Reusable";
import { socket } from "../../socket/socket";
import { InitializeChatMessages } from "../../services/Actions/Chat/action";
import { useDispatch } from "react-redux";
import { AddMessage } from "../../services/Actions/Chat/action";
import EmptyMessages from "./EmptyMessages";
import { format, isToday, isYesterday } from "date-fns";

export default function ChatMessages({ onReply }) {
  const isSet = useSelector((state) => state.chat.activeChat);
  const [isLoading, setIsLoading] = useState(false);
  const data = useSelector((state) => state.chat.activeChatMessages);
  const div = useRef(null);
  const dispatch = useDispatch();
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const messageFn = (newMessageRecieved) => {
      if (isSet !== null && isSet._id === newMessageRecieved.chat._id) {
        dispatch(AddMessage(newMessageRecieved));
      }
    };

    socket.on("message recieved", messageFn);
    const updateMessage = ({ messageId, ...changes }) => {
      dispatch(InitializeChatMessages(
        data.map((item) => item._id === messageId ? { ...item, ...changes } : item)
      ));
    };
    socket.on("message updated", updateMessage);
    return () => {
      socket.off("message recieved", messageFn);
      socket.off("message updated", updateMessage);
    };
  }, [isSet, dispatch, data]);

  useEffect(() => {
    if (isSet === null) return;

    const getData = async () => {
      setIsLoading(true);
      const cookie = localStorage.getItem("jwt");
      const response = await fetch(
        `${process.env.REACT_APP_API_URL}/api/v1/message/${isSet._id}`,
        {
          headers: {
            "Content-type": "application/json",
            Authorization: `Bearer ${cookie}`,
          },
        }
      );
      try {
        const data = await response.json();
        if (response.ok && data.status === "success") {
          dispatch(InitializeChatMessages(data.message));
        } else {
          setActionError(data.message || "Could not load messages.");
        }
      } catch (error) {
        setActionError(error.message || "Could not load messages.");
      } finally {
        setIsLoading(false);
      }
    };
    getData();
  }, [isSet, dispatch]);

  useEffect(() => {
    if (data.length === 0) return;

    let timer;

    if (div.current) {
      timer = setTimeout(() => {
        div.current.scrollTop = div.current.scrollHeight;
      }, 0);
    }

    return () => {
      clearTimeout(timer);
    };
  }, [data]);
  
  if (isSet === null) return <Advertisement></Advertisement>;
  
  const formatDateHeader = (date) => {
    const messageDate = new Date(date);
    if (isToday(messageDate)) {
      return "Today";
    } else if (isYesterday(messageDate)) {
      return "Yesterday";
    } else {
      return format(messageDate, "d MMMM yyyy");
    }
  };

  const isMessageNewDay = (current, previous) =>
    !previous ||
  formatDateHeader(current.createdAt) !==
  formatDateHeader(previous.createdAt);

  

  return (
    <div
      ref={div}
      className="w-[100%] h-[88%] px-[3%] overflow-y-scroll no-scrollbar py-[2%] box-border relative flex flex-col"
    >
      {actionError && <p role="alert" className="rounded bg-red-100 p-2 text-red-800">{actionError}</p>}
      {isLoading && <CircularLoading></CircularLoading>}
      {!isLoading && data.length === 0 && <EmptyMessages></EmptyMessages>}
      {!isLoading && data.length > 0 && (
        <>
          {data.map((val, index) => {
            const showDateHeader = isMessageNewDay(val, data[index - 1]);
            return (
              <div key={index}>
                {showDateHeader && (
                  <div className="flex justify-center">
                    <div className=" rounded-md px-2.5 py-1.5 my-4 bg-slate-200 text-slate-600 font-normal text-sm">
                      {formatDateHeader(val.createdAt)}
                    </div>
                  </div>
                )}
                {isSender(val.sender._id) ? (
                  <SenderMessage
                    time={val.createdAt}
                    content={val.content}
                    audioId={val.audio}
                    replyTo={val.replyTo}
                    isDeleted={val.isDeleted}
                    id={val._id}
                    onReply={() => onReply?.(val)}
                    onDelete={async () => {
                      try {
                        const response = await fetch(`${process.env.REACT_APP_API_URL}/api/v1/message/${val._id}`, {
                          method: 'DELETE',
                          headers: { Authorization: `Bearer ${localStorage.getItem('jwt')}` }
                        });
                        const result = await response.json();
                        if (!response.ok) throw new Error(result.message || 'Could not delete message.');
                        dispatch(InitializeChatMessages(data.map((item) => item._id === val._id ? result.message : item)));
                      } catch (error) {
                        setActionError(error.message);
                      }
                    }}
                    key={index}
                  ></SenderMessage>
                ) : (
                  <RecieverMessage
                    isGroupChat={isSet.isGroupChat}
                    name={val.sender.name}
                    img={val.sender.pic}
                    messages={data}
                    index={index}
                    content={val.content}
                    time={val.createdAt}
                    senderId={val.sender._id}
                    audioId={val.audio}
                    replyTo={val.replyTo}
                    isDeleted={val.isDeleted}
                    onReply={() => onReply?.(val)}
                    onReport={async () => {
                      const reason = window.prompt('Why are you reporting this message?');
                      if (!reason?.trim()) return;
                      try {
                        const response = await fetch(`${process.env.REACT_APP_API_URL}/api/v1/message/${val._id}/report`, {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${localStorage.getItem('jwt')}`
                          },
                          body: JSON.stringify({ reason })
                        });
                        const result = await response.json();
                        if (!response.ok) throw new Error(result.message || 'Could not report message.');
                        setActionError('Report sent to the moderators.');
                      } catch (error) {
                        setActionError(error.message);
                      }
                    }}
                    key={index}
                  ></RecieverMessage>
                )}
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
