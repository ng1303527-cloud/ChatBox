import React, { useState, useEffect, useRef } from "react";
import { useSelector, useDispatch } from "react-redux";
import SpeechRecognition, { useSpeechRecognition } from "react-speech-recognition";
import { socket } from "../../socket/socket";
import MicIcon from "@mui/icons-material/Mic";
import SendIcon from "@mui/icons-material/Send";
import { AddMessage, moveChatToTop, updateChatBar } from "../../services/Actions/Chat/action";
import CancelIcon from "@mui/icons-material/Cancel";
import data from "@emoji-mart/data";
import Picker from "@emoji-mart/react";
import { Box, IconButton } from "@mui/material";
import useTheme from "@mui/system/useTheme";
import InsertEmoticonIcon from "@mui/icons-material/InsertEmoticon";
import onMicSoundFile from "../../assets/sounds/onMic.mp3";
import offMicSoundFile from "../../assets/sounds/offMic.mp3";
import VoiceNoteRecorder from "./VoiceNoteRecorder";

export default function Type({ replyTo, onClearReply }) {
  const isSet = useSelector((state) => state.chat.activeChat);
  const AllChats = useSelector((state) => state.chat.AllChats);
  const [message, setMessage] = useState("");
  const [sendError, setSendError] = useState("");
  const [socketConnected, setSocketConnected] = useState(false);
  const dispatch = useDispatch();
  const [typing, setTyping] = useState(false);
  const [Microphone, setMircophone] = useState(false);
  const inputRef = useRef(null);
  const [openPicker, setOpenPicker] = useState(false);
  const theme = useTheme();
  const emojiPickerRef = useRef(null);
  const [noSoundTimeout, setNoSoundTimeout] = useState(false);
  const [hasMounted, setHasMounted] = useState(false);

  const {
    transcript,
    resetTranscript,
    browserSupportsSpeechRecognition,
  } = useSpeechRecognition();

  useEffect(() => {
    setMessage(transcript);
    resetNoSoundTimeout();
  }, [transcript]);

  const resetNoSoundTimeout = () => {
    if (noSoundTimeout) {
      clearTimeout(noSoundTimeout);
    }
    setNoSoundTimeout(setTimeout(stopListening, 5000));
  };

  const messageHandler = (e) => {
    setMessage(e.target.value);
    setSendError("");

    if (!socketConnected) return;

    if (!typing) {
      setTyping(true);
      socket.emit("typing", isSet._id);
    }

    let lastTypingTime = new Date().getTime();
    var timerLength = 3000;
    setTimeout(() => {
      var timeNow = new Date().getTime();
      var timeDiff = timeNow - lastTypingTime;
      if (timeDiff >= timerLength && typing) {
        socket.emit("stop typing", isSet._id);
        setTyping(false);
      }
      socket.emit("stop typing", isSet._id);
    }, timerLength);
  };

  useEffect(() => {
    if (isSet === null) return;

    const handleConnected = () => {
      setSocketConnected(true);
    };
    socket.on("connected", handleConnected);
    socket.emit("setup");
    socket.emit("join chat", isSet._id);
    return () => socket.off("connected", handleConnected);
  }, [isSet]);

  useEffect(() => {
    if (isSet == null) return;

    resetTranscript();
    SpeechRecognition.stopListening();
    setMircophone(false);
    setMessage("");
  }, [isSet]);

  const isValidMessage = (message) => {
    return message.trim() !== "";
  };

  const sendMessage = async (event) => {
    if (!isValidMessage(message)) return;

    if (event.key === "Enter" || event.type === "click") {
      event.preventDefault();
      const cookie = localStorage.getItem("jwt");
      const bodyData = {
        chatId: isSet._id,
        content: message,
        ...(replyTo?._id ? { replyTo: replyTo._id } : {}),
      };
      try {
        const response = await fetch(
          `${process.env.REACT_APP_API_URL}/api/v1/message`,
          {
            method: "post",
            headers: {
              "Content-type": "application/json",
              Authorization: `Bearer ${cookie}`,
            },
            body: JSON.stringify(bodyData),
          }
        );
        const data = await response.json();
        if (!response.ok || data.status !== "success") {
          setSendError(data.message || "Could not send this message.");
          return;
        }
        setMessage("");
        resetTranscript();
        dispatch(AddMessage(data.data));
        onClearReply?.();
        dispatch(updateChatBar(isSet._id, data.data.content));
        if (AllChats[0]._id !== isSet._id) {
          dispatch(moveChatToTop(isSet._id));
        }
      } catch (error) {
        setSendError(error.message || "Could not send this message.");
      }
    }
  };

  const onMicSound = () => {
    const audio = new Audio(onMicSoundFile);
    audio.play();
  };

  const offMicSound = () => {
    const audio = new Audio(offMicSoundFile);
    audio.play();
  };

  const startListening = () => {
    SpeechRecognition.startListening({ continuous: true, language: "en-IN" });
    setMircophone(true);
    if (hasMounted) onMicSound();
    resetNoSoundTimeout();
  };

  const stopListening = () => {
    SpeechRecognition.stopListening();
    setMircophone(false);
    if (hasMounted) offMicSound();
    if (noSoundTimeout) {
      clearTimeout(noSoundTimeout);
      setNoSoundTimeout(null);
    }
  };

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        emojiPickerRef.current &&
        !emojiPickerRef.current.contains(event.target)
      ) {
        setOpenPicker(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    setHasMounted(true);
  }, []);

  function handleEmojiClick(emoji) {
    const input = inputRef.current;
    if (emoji) {
      setMessage(message + emoji);
    }
  }

  if (isSet === null) return <></>;

  return (
    <div
      className="border-[1px] border-[#f5f5f5] bg-[#FFFFFF] h-[12%] flex flex-row justify-center items-center relative"
      ref={emojiPickerRef}
    >
      {!Microphone && (
        <div onClick={startListening}>
          <MicIcon
            sx={{ width: 38, cursor: "pointer" }}
            style={{
              position: "absolute",
              top: "50%",
              left: "7%",
              translate: "-4% -50%",
            }}
            color="info"
          ></MicIcon>
        </div>
      )}
      <Box
        style={{
          zIndex: 10,
          left: "47%",
          position: "fixed",
          display: openPicker ? "inline" : "none",
          bottom: 81,
        }}
      >
        <Picker
          theme={theme.palette.mode}
          data={data}
          onEmojiSelect={(emoji) => {
            handleEmojiClick(emoji.native);
          }}
        />
      </Box>

      {Microphone && (
        <div onClick={stopListening}>
          <CancelIcon
            sx={{ width: 22, cursor: "pointer" }}
            style={{
              position: "absolute",
              top: "50%",
              left: "7.6%",
              translate: "-4% -50%",
            }}
            color="info"
          ></CancelIcon>
        </div>
      )}
      {sendError && <p role="alert" className="absolute -top-8 left-4 rounded bg-red-100 px-2 py-1 text-sm text-red-800">{sendError}</p>}
      {replyTo && (
        <div className="absolute -top-9 left-4 flex items-center gap-2 rounded bg-blue-50 px-2 py-1 text-xs">
          <span>Replying to {replyTo.sender?.username || replyTo.sender?.name || 'message'}</span>
          <button type="button" onClick={onClearReply} aria-label="Cancel reply">×</button>
        </div>
      )}
      <div className="absolute left-[13%] z-10">
        <VoiceNoteRecorder
          chatId={isSet._id}
          replyTo={replyTo}
          onSent={(voiceMessage) => {
            dispatch(AddMessage(voiceMessage));
            dispatch(updateChatBar(isSet._id, 'Voice note'));
            onClearReply?.();
          }}
        />
      </div>
      <IconButton
        onClick={() => {
          setOpenPicker(!openPicker);
        }}
      >
        <InsertEmoticonIcon />
      </IconButton>
      <div
        onClick={sendMessage}
        style={{
          position: "absolute",
          top: "50%",
          left: "95%",
          translate: "-95% -50%",
          cursor: "pointer",
        }}
      >
        <SendIcon color="action" sx={{ width: 22 }}></SendIcon>
      </div>
      <textarea
  ref={inputRef}
  value={message}
  onKeyDown={sendMessage}
  onChange={messageHandler}
  spellCheck="false"
  data-gramm="false"
  type="text"
  placeholder="Type a message"
  className="bg-gray-100 resize-none font-Roboto box-border max-[1024px]:px-8 px-[6%] flex text-md max-[900px]:text-sm w-[95%] py-[1%] outline-none h-[70%] rounded-3xl"
></textarea>
    </div>
  );
}
