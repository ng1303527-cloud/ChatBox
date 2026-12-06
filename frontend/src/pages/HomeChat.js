import React from "react";
import TopBar from "../components/ChatComponents/TopBar";
import ChatBar from "../components/ChatComponents/ChatBar";
import ChatTitle from "../components/ChatComponents/ChatTitle";
import ChatMessages from "../components/ChatComponents/ChatMessages";
import Type from "../components/ChatComponents/Type";
import { useSelector } from "react-redux";
import { useDispatch } from "react-redux";
import { useCallback, useEffect, useRef, useState } from "react";
import { InitializeChat } from "../services/Actions/Chat/action";
import BasicModal from "../components/ChatComponents/BasicModel";
import { SetActiveChat } from "../services/Actions/Chat/action";
import ChatDetails from "../components/ChatComponents/ChatDetails";
import Loading from "./util/Loading";
import { socket } from "../socket/socket";
import NoChats from "./util/NoChats";
import { removeChat } from "../services/Actions/Chat/action";
import { NullifyActiveChat } from "../services/Actions/Chat/action";
import { InActivateNotify } from "../services/Actions/Chat/action";
export default function HomeChat() {
  const state = useSelector((state) => state.chat.AllChats);
  const activeChat = useSelector((state) => state.chat.activeChat);
  const userInfo = useSelector((state) => state.user.userInfo);
  const currentUserId = userInfo?._id || JSON.parse(localStorage.getItem('info') || 'null')?._id;
  const dispatch = useDispatch();
  const alreadyHasChatsRef = useRef(state.length > 0);
  const [chatModel, setChatModel] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isEmpty,setIsEmpty]=useState(false)
  const [loadError,setLoadError]=useState('');
  const [open, setOpen] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const activeChatId = activeChat?._id;
  const [mobilePane,setMobilePane]=useState(activeChatId ? 'chat' : 'list');
  const handleOpen = useCallback(() => setOpen(true), []);
  const handleClose = useCallback(() => {
    setOpen(false);
  }, []);


  useEffect(()=>{
   const chatfn=(chatid)=>{
      dispatch(removeChat(chatid));
      dispatch(NullifyActiveChat());
    }

    socket.on('removechatbar-recieve',chatfn)
    return ()=>{
      socket.off('removechatbar-recieve',chatfn);
    }
  },[dispatch])

  useEffect(() => {
    if (alreadyHasChatsRef.current) {
      setIsEmpty(false);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;
    let timedOut = false;
    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 15000);
    const getAllChats = async () => {
      setIsLoading(true);
      setLoadError('');
      const cookie = localStorage.getItem("jwt");

      try {
        const response = await fetch(`${process.env.REACT_APP_API_URL}/api/v1/chat`, {
          signal: controller.signal,
          headers: {
            "Content-type": "application/json",
            Authorization: `Bearer ${cookie}`,
          },
        });
        const data = await response.json();
        if (!response.ok || data.status !== 'success') {
          throw new Error(data.message || 'Unable to load chats.');
        }
        if (!active) return;
        alreadyHasChatsRef.current = true;
        setIsEmpty(data.data.length === 0);
        dispatch(InitializeChat(data.data));
      } catch (error) {
        if (active && error.name === 'AbortError' && timedOut) {
          setLoadError('Loading chats timed out. Please try again.');
        } else if (error.name !== 'AbortError' && active) {
          setLoadError(error.message || 'Unable to load chats.');
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (active) setIsLoading(false);
      }
    };

    getAllChats();
    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [dispatch]);

  const selectChat = useCallback((data) => {
    dispatch(InActivateNotify(data._id));
    dispatch(SetActiveChat(data));
    setMobilePane('chat');
  }, [dispatch]);

  useEffect(() => {
    setMobilePane(activeChatId ? 'chat' : 'list');
  }, [activeChatId]);

  const createGroupChat = useCallback(() => {
    handleOpen();
  }, [handleOpen]);

  const openChatDetails = useCallback(() => {
    setChatModel(true);
  }, []);
  const closeChatDetails = useCallback(() => {
    setChatModel(false);
  }, []);

  return (
    <div className="grid h-[100vh] max-[1250px]:w-[82vw] max-[1024px]:w-[92vw] max-[1250px]:grid-cols-[4.5fr,7fr] max-[900px]:grid-cols-[5.5fr,7fr] w-[80vw] relative grid-rows-[1fr,7fr] grid-cols-[3.5fr,7fr] max-[640px]:grid-cols-1 max-[640px]:grid-rows-[auto,minmax(0,1fr)]">
      <BasicModal handleClose={handleClose} open={open}></BasicModal>
      <ChatDetails
        closeChat={closeChatDetails}
        chatModel={chatModel}
      ></ChatDetails>
      <div className={mobilePane === 'chat' ? 'max-[640px]:hidden' : ''}>
        <TopBar createGroup={createGroupChat}></TopBar>
      </div>
      <div className={`flex flex-row items-center border-[1px] border-[#f5f5f5] ${mobilePane === 'list' ? 'max-[640px]:hidden' : ''}`}>
        <ChatTitle openChatModel={openChatDetails} onBackToChats={() => setMobilePane('list')}></ChatTitle>
      </div>
        <div className={`border-[1px] overflow-y-auto no-scrollbar border-[#f5f5f5] ${mobilePane === 'chat' ? 'max-[640px]:hidden' : ''}`}>
          {isLoading&&<Loading></Loading>}
          {loadError && <p role="alert" className="m-3 rounded bg-red-100 p-2 text-sm text-red-800">{loadError}</p>}
          {!isLoading &&
            state&&
            state.map((data) => (
              <ChatBar key={data._id} select={selectChat} data={data} isActive={activeChat?._id === data._id} currentUserId={currentUserId}></ChatBar>
            ))}
            {isEmpty===true&&state.length === 0 && <NoChats></NoChats>}
        </div>
      <div className={`bg-[#F6F8FC] flex flex-col relative overflow-hidden ${mobilePane === 'list' ? 'max-[640px]:hidden' : ''}`}>
        <ChatMessages onReply={setReplyTo}></ChatMessages>
        <Type replyTo={replyTo} onClearReply={() => setReplyTo(null)}></Type>
      </div>
    </div>
  );
}
