import React, { useState, useEffect, useRef, useCallback } from "react";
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
  const [sending, setSending] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const dispatch = useDispatch();
  const [Microphone, setMircophone] = useState(false);
  const [openPicker, setOpenPicker] = useState(false);
  const theme = useTheme();
  const emojiPickerRef = useRef(null);
  const noSoundTimeoutRef = useRef(null);
  const typingTimerRef = useRef(null);
  const isTypingRef = useRef(false);
  const isListeningRef = useRef(false);
  const [hasMounted, setHasMounted] = useState(false);

  const { transcript, resetTranscript, browserSupportsSpeechRecognition } = useSpeechRecognition();

  const stopListening = useCallback(() => {
    SpeechRecognition.stopListening();
    setMircophone(false);
    if (isListeningRef.current && hasMounted) offMicSound();
    isListeningRef.current = false;
    if (noSoundTimeoutRef.current) {
      clearTimeout(noSoundTimeoutRef.current);
      noSoundTimeoutRef.current = null;
    }
  }, [hasMounted]);

  const resetNoSoundTimeout = useCallback(() => {
    if (noSoundTimeoutRef.current) clearTimeout(noSoundTimeoutRef.current);
    noSoundTimeoutRef.current = window.setTimeout(stopListening, 5000);
  }, [stopListening]);

  useEffect(() => () => {
    clearTimeout(noSoundTimeoutRef.current);
    clearTimeout(typingTimerRef.current);
    SpeechRecognition.stopListening();
  }, []);

  useEffect(() => {
    setMessage(transcript);
    if (transcript) resetNoSoundTimeout();
  }, [transcript, resetNoSoundTimeout]);

  const messageHandler = (e) => {
    setMessage(e.target.value);
    setSendError("");

    if (!socketConnected || !isSet?._id) return;

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit("typing", isSet._id);
    }
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      socket.emit("stop typing", isSet._id);
      isTypingRef.current = false;
      typingTimerRef.current = null;
    }, 2000);
  };

  useEffect(() => {
    if (isSet === null) {
      setSocketConnected(false);
      return undefined;
    }

    setSocketConnected(false);
    const handleConnected = () => {
      setSocketConnected(true);
    };
    socket.on("connected", handleConnected);
    socket.emit("setup");
    socket.emit("join chat", isSet._id);
    return () => {
      socket.off("connected", handleConnected);
      clearTimeout(typingTimerRef.current);
      typingTimerRef.current = null;
      if (isTypingRef.current) socket.emit("stop typing", isSet._id);
      isTypingRef.current = false;
    };
  }, [isSet]);

  useEffect(() => {
    if (isSet == null) return;

    resetTranscript();
    stopListening();
    setMessage("");
  }, [isSet, resetTranscript, stopListening]);

  const isValidMessage = (message) => {
    return message.trim() !== "";
  };

  const sendMessage = async (event) => {
    if (!isValidMessage(message) || !isSet || sending) return;

    if ((event.type === "keydown" && event.key === "Enter" && !event.shiftKey) || event.type === "click") {
      event.preventDefault();
      const cookie = localStorage.getItem("jwt");
      const bodyData = {
        chatId: isSet._id,
        content: message,
        ...(replyTo?._id ? { replyTo: replyTo._id } : {}),
      };
      setSending(true);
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
        if (AllChats[0]?._id !== isSet._id) {
          dispatch(moveChatToTop(isSet._id));
        }
      } catch (error) {
        setSendError(error.message || "Could not send this message.");
      } finally {
        setSending(false);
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
    if (!browserSupportsSpeechRecognition) {
      setSendError('Speech recognition is not supported by this browser.');
      return;
    }
    try {
      const result = SpeechRecognition.startListening({ continuous: true, language: "en-IN" });
      result?.catch(() => setSendError('Could not start speech recognition.'));
    } catch (error) {
      setSendError(error.message || 'Could not start speech recognition.');
      return;
    }
    isListeningRef.current = true;
    setMircophone(true);
    if (hasMounted) onMicSound();
    resetNoSoundTimeout();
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
    if (emoji) {
      setMessage((current) => current + emoji);
    }
  }

  if (isSet === null) return <></>;

  return (
    <div
      className="relative flex min-h-[72px] flex-wrap items-center gap-2 border-[1px] border-[#f5f5f5] bg-[#FFFFFF] px-3 py-2"
      ref={emojiPickerRef}
    >
      {sendError && <p role="alert" className="order-first w-full rounded bg-red-100 px-2 py-1 text-sm text-red-800">{sendError}</p>}
      {replyTo && (
        <div className="order-first flex w-full items-center gap-2 rounded bg-blue-50 px-2 py-1 text-xs">
          <span>Replying to {replyTo.sender?.username || replyTo.sender?.name || 'message'}</span>
          <button type="button" onClick={onClearReply} aria-label="Cancel reply">×</button>
        </div>
      )}
      {!Microphone && (
        <button
          type="button"
          onClick={startListening}
          disabled={!browserSupportsSpeechRecognition}
          aria-label="Start speech-to-text"
          title={browserSupportsSpeechRecognition ? 'Speech to text' : 'Speech recognition is unavailable'}
          className="rounded-full p-2 hover:bg-gray-100 disabled:opacity-40"
        >
          <MicIcon sx={{ width: 26 }} color="info" />
        </button>
      )}
      {openPicker && (
        <Box style={{ zIndex: 10, left: "47%", position: "fixed", bottom: 81 }}>
          <Picker
            theme={theme.palette.mode}
            data={data}
            onEmojiSelect={(emoji) => handleEmojiClick(emoji.native)}
          />
        </Box>
      )}

      {Microphone && (
        <button
          type="button"
          onClick={stopListening}
          aria-label="Stop speech-to-text"
          className="rounded-full p-2 hover:bg-gray-100"
        >
          <CancelIcon sx={{ width: 22 }} color="info" />
        </button>
      )}
      <VoiceNoteRecorder
        chatId={isSet._id}
        replyTo={replyTo}
        onSent={(voiceMessage) => {
          dispatch(AddMessage(voiceMessage));
          dispatch(updateChatBar(isSet._id, 'Voice note'));
          onClearReply?.();
        }}
      />
      <IconButton
        aria-label="Open emoji picker"
        aria-expanded={openPicker}
        onClick={() => {
          setOpenPicker(!openPicker);
        }}
      >
        <InsertEmoticonIcon />
      </IconButton>
      <textarea
        value={message}
        onKeyDown={sendMessage}
        onChange={messageHandler}
        spellCheck="false"
        data-gramm="false"
        placeholder="Type a message"
        aria-label="Message"
        className="min-w-[120px] min-h-[44px] flex-1 resize-none rounded-3xl bg-gray-100 px-4 py-2 font-Roboto text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-700 max-[640px]:basis-[60%]"
      />
      <button
        type="button"
        onClick={sendMessage}
        disabled={!message.trim() || sending}
        aria-label="Send message"
        title={sending ? 'Sending message' : 'Send message'}
        className="rounded-full p-2 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <SendIcon color="action" sx={{ width: 22 }} />
      </button>
    </div>
  );
}
