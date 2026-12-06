import React, { useEffect, useRef, useState } from 'react';

export default function VoiceNoteRecorder({ chatId, channelId, replyTo, onSent }) {
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => {
    recorderRef.current?.stream?.getTracks().forEach((track) => track.stop());
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  async function startRecording() {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('Audio recording is not supported by this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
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
        setRecording(false);
        const audio = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (!audio.size) return setError('No audio was recorded.');
        const formData = new FormData();
        formData.append('audio', audio, `voice-note.${audio.type.includes('ogg') ? 'ogg' : 'webm'}`);
        if (chatId) formData.append('chatId', chatId);
        if (channelId) formData.append('channelId', channelId);
        if (replyTo?._id) formData.append('replyTo', replyTo._id);
        setUploading(true);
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
          onSent?.(data.data);
        } catch (uploadError) {
          setError(uploadError.message || 'Could not send this voice note.');
        } finally {
          setUploading(false);
        }
      };
      recorder.start();
      setRecording(true);
    } catch (recordingError) {
      setError(recordingError.name === 'NotAllowedError'
        ? 'Allow microphone access to record a voice note.'
        : 'Could not start audio recording.');
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  }

  return (
    <div className="flex items-center gap-2">
      {recording ? (
        <button type="button" onClick={stopRecording} className="rounded bg-red-700 px-3 py-2 text-sm text-white">
          Stop recording
        </button>
      ) : (
        <button type="button" disabled={uploading} onClick={startRecording} className="rounded border px-3 py-2 text-sm disabled:opacity-50">
          {uploading ? 'Sending voice note…' : 'Voice note'}
        </button>
      )}
      {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
    </div>
  );
}
