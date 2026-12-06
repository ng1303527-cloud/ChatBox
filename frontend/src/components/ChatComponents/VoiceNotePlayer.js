import React, { useEffect, useRef, useState } from 'react';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';

export default function VoiceNotePlayer({ audioId }) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const controllerRef = useRef(null);
  const urlRef = useRef('');

  useEffect(() => {
    setUrl('');
    setLoading(false);
    setError('');
    return () => {
      controllerRef.current?.abort();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = '';
    };
  }, [audioId]);

  async function loadVoiceNote() {
    if (!audioId || loading || url) return;
    setLoading(true);
    setError('');
    const controller = new AbortController();
    controllerRef.current = controller;

    try {
      const response = await fetch(`${process.env.REACT_APP_API_URL}/api/v1/message/audio/${audioId}`, {
        signal: controller.signal,
        headers: { Authorization: `Bearer ${localStorage.getItem('jwt')}` }
      });
      if (!response.ok) throw new Error('Voice note could not be loaded.');
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      const objectUrl = URL.createObjectURL(blob);
      urlRef.current = objectUrl;
      setUrl(objectUrl);
    } catch (loadError) {
      if (loadError.name !== 'AbortError') setError(loadError.message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  if (url) {
    return <audio controls preload="none" src={url} aria-label="Voice note" className="max-w-full" />;
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={loadVoiceNote}
        disabled={loading}
        className="rounded-full border border-current/20 px-3 py-1 text-sm font-medium hover:bg-black/5 disabled:opacity-60"
        aria-label={loading ? 'Loading voice note' : 'Load voice note'}
      >
        {loading ? 'Loading audio…' : <span className="flex items-center gap-1"><PlayArrowRoundedIcon fontSize="small" />Play voice note</span>}
      </button>
      {error && <span role="alert" className="text-xs">{error}</span>}
    </div>
  );
}
