import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import RecieverMessage from "./RecieverMessage";
import SenderMessage from "./SenderMessage";
import { useSelector } from "react-redux";
import Advertisement from "./Advertisement";
import CircularLoading from "./CircularLoading";
import { isSender } from "../../helper/Reusable";
import { socket } from "../../socket/socket";
import { InitializeChatMessages, UpdateChatMessage } from "../../services/Actions/Chat/action";
import { useDispatch } from "react-redux";
import { AddMessage } from "../../services/Actions/Chat/action";
import EmptyMessages from "./EmptyMessages";
import { format, isToday, isYesterday } from "date-fns";

function formatDateHeader(date) {
  const messageDate = new Date(date);
  if (isToday(messageDate)) return "Today";
  if (isYesterday(messageDate)) return "Yesterday";
  return format(messageDate, "d MMMM yyyy");
}

export default function ChatMessages({ onReply }) {
  const isSet = useSelector((state) => state.chat.activeChat);
  const userInfo = useSelector((state) => state.user.userInfo);
  const currentUserId = userInfo?._id || JSON.parse(localStorage.getItem('info') || 'null')?._id;
  const [isLoading, setIsLoading] = useState(false);
  const data = useSelector((state) => state.chat.activeChatMessages);
  const div = useRef(null);
  const shouldAutoScroll = useRef(true);
  const dispatch = useDispatch();
  const [actionError, setActionError] = useState('');
  const deleteMessage = useCallback(async (messageId) => {
    try {
      const response = await fetch(`${process.env.REACT_APP_API_URL}/api/v1/message/${messageId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('jwt')}` }
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Could not delete message.');
      dispatch(UpdateChatMessage(messageId, {
        content: result.message.content,
        audio: result.message.audio,
        isDeleted: result.message.isDeleted
      }));
    } catch (error) {
      setActionError(error.message);
    }
  }, [dispatch]);

  const reportMessage = useCallback(async (messageId) => {
    const reason = window.prompt('Why are you reporting this message?');
    if (!reason?.trim()) return;
    try {
      const response = await fetch(`${process.env.REACT_APP_API_URL}/api/v1/message/${messageId}/report`, {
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
  }, []);

  useEffect(() => {
    const messageFn = (newMessageRecieved) => {
      if (isSet !== null && isSet._id === newMessageRecieved.chat._id) {
        dispatch(AddMessage(newMessageRecieved));
      }
    };

    socket.on("message recieved", messageFn);
    const updateMessage = ({ messageId, ...changes }) => {
      dispatch(UpdateChatMessage(messageId, changes));
    };
    socket.on("message updated", updateMessage);
    return () => {
      socket.off("message recieved", messageFn);
      socket.off("message updated", updateMessage);
    };
  }, [isSet, dispatch]);

  useEffect(() => {
    if (isSet === null) return;

    const controller = new AbortController();
    const getData = async () => {
      shouldAutoScroll.current = true;
      setIsLoading(true);
      setActionError('');
      const cookie = localStorage.getItem("jwt");
      try {
        dispatch(InitializeChatMessages([]));
        const response = await fetch(`${process.env.REACT_APP_API_URL}/api/v1/message/${isSet._id}`, {
          signal: controller.signal,
          headers: {
            "Content-type": "application/json",
            Authorization: `Bearer ${cookie}`,
          },
        });
        const data = await response.json();
        if (response.ok && data.status === "success") {
          if (!controller.signal.aborted) dispatch(InitializeChatMessages(data.message));
        } else {
          if (!controller.signal.aborted) setActionError(data.message || "Could not load messages.");
        }
      } catch (error) {
        if (error.name !== 'AbortError') setActionError(error.message || "Could not load messages.");
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };
    getData();
    return () => controller.abort();
  }, [isSet, dispatch]);

  useEffect(() => {
    if (!data.length || !shouldAutoScroll.current) return undefined;
    const frame = window.requestAnimationFrame(() => {
      if (div.current) div.current.scrollTop = div.current.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [data]);

  const messagesWithDates = useMemo(() => {
    let previousDate = '';
    return data.map((message) => {
      const dateHeader = formatDateHeader(message.createdAt);
      const showDateHeader = dateHeader !== previousDate;
      previousDate = dateHeader;
      return { message, dateHeader: showDateHeader ? dateHeader : null };
    });
  }, [data]);

  if (isSet === null) return <Advertisement></Advertisement>;

  return (
    <div
      ref={div}
      onScroll={(event) => {
        const element = event.currentTarget;
        shouldAutoScroll.current = element.scrollHeight - element.scrollTop - element.clientHeight < 120;
      }}
      className="w-full min-h-0 flex-1 overflow-y-auto px-[3%] py-[2%] no-scrollbar box-border relative flex flex-col"
    >
      {actionError && <p role="alert" className="rounded bg-red-100 p-2 text-red-800">{actionError}</p>}
      {isLoading && <CircularLoading></CircularLoading>}
      {!isLoading && data.length === 0 && <EmptyMessages></EmptyMessages>}
      {!isLoading && data.length > 0 && (
        <>
          {messagesWithDates.map(({ message: val, dateHeader }, index) => {
            return (
              <div key={val._id}>
                {dateHeader && (
                  <div className="flex justify-center">
                    <div className=" rounded-md px-2.5 py-1.5 my-4 bg-slate-200 text-slate-600 font-normal text-sm">
                      {dateHeader}
                    </div>
                  </div>
                )}
                {isSender(val.sender._id, currentUserId) ? (
                  <SenderMessage
                    time={val.createdAt}
                    content={val.content}
                    audioId={val.audio}
                    replyTo={val.replyTo}
                    isDeleted={val.isDeleted}
                    id={val._id}
                    message={val}
                    onReply={onReply}
                    onDelete={deleteMessage}
                    key={index}
                  ></SenderMessage>
                ) : (
                  <RecieverMessage
                    isGroupChat={isSet.isGroupChat}
                    name={val.sender.name}
                    img={val.sender.pic}
                    isSameSender={index > 0 && data[index - 1].sender?._id === val.sender?._id}
                    content={val.content}
                    time={val.createdAt}
                    senderId={val.sender._id}
                    audioId={val.audio}
                    replyTo={val.replyTo}
                    isDeleted={val.isDeleted}
                    message={val}
                    onReply={onReply}
                    onReport={reportMessage}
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
