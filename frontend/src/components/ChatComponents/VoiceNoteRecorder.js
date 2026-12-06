import React, { useEffect, useRef, useState } from 'react';
import MicRoundedIcon from '@mui/icons-material/MicRounded';

function formatDuration(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function VoiceNoteRecorder({ chatId, channelId, replyTo, onSent }) {
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const recordingRef = useRef(false);
  const discardRef = useRef(false);
  const mountedRef = useRef(false);
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      discardRef.current = true;
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!recording) return undefined;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setDuration(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  async function startRecording() {
    if (recordingRef.current || uploading) return;
    setError('');
    setDuration(0);
    discardRef.current = false;

    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('Audio recording is not supported by this browser.');
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']
        .find((type) => MediaRecorder.isTypeSupported?.(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recordingRef.current = false;
        if (mountedRef.current) setRecording(false);
        if (discardRef.current || !chunksRef.current.length) {
          chunksRef.current = [];
          if (!discardRef.current && mountedRef.current) setError('No audio was recorded.');
          return;
        }

        const audio = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];
        const formData = new FormData();
        formData.append('audio', audio, `voice-note.${audio.type.includes('ogg') ? 'ogg' : 'webm'}`);
        if (chatId) formData.append('chatId', chatId);
        if (channelId) formData.append('channelId', channelId);
        if (replyTo?._id) formData.append('replyTo', replyTo._id);
        if (mountedRef.current) setUploading(true);

        try {
          const response = await fetch(`${process.env.REACT_APP_API_URL}/api/v1/message/audio`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${localStorage.getItem('jwt')}` },
            body: formData
          });
          const data = await response.json();
          if (!response.ok || data.status !== 'success') {
            throw new Error(data.message || 'Could not send this voice note.');
          }
          if (mountedRef.current) onSent?.(data.data);
        } catch (uploadError) {
          if (mountedRef.current) setError(uploadError.message || 'Could not send this voice note.');
        } finally {
          if (mountedRef.current) setUploading(false);
        }
      };
      recorder.start(1000);
      recordingRef.current = true;
      setRecording(true);
    } catch (recordingError) {
      stream?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      recordingRef.current = false;
      setError(recordingError.name === 'NotAllowedError'
        ? 'Allow microphone access to record a voice note.'
        : 'Could not start audio recording.');
    }
  }

  function finishRecording(discard = false) {
    discardRef.current = discard;
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  }

  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      {recording ? (
        <div className="flex items-center gap-2">
          <span role="status" aria-live="polite" className="flex items-center gap-1 text-xs tabular-nums text-red-700">
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-600" aria-hidden="true" />
            Recording {formatDuration(duration)}
          </span>
          <button type="button" onClick={() => finishRecording()} className="rounded-full bg-red-700 px-3 py-2 text-sm text-white">
            Stop &amp; send
          </button>
          <button type="button" onClick={() => finishRecording(true)} className="rounded-full border px-3 py-2 text-sm">
            Discard
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={startRecording}
          className="rounded-full border border-blue-700 px-3 py-2 text-sm font-medium text-blue-700 transition hover:bg-blue-50 disabled:cursor-wait disabled:opacity-60"
          aria-label={uploading ? 'Sending voice note' : 'Record a voice note'}
        >
          {uploading ? 'Sending…' : <span className="flex items-center gap-1"><MicRoundedIcon fontSize="small" />Voice note</span>}
        </button>
      )}
      {error && <span role="alert" className="max-w-56 text-xs text-red-700">{error}</span>}
    </div>
  );
}
