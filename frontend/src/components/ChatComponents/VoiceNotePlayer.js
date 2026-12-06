import React, { useEffect, useState } from 'react';

export default function VoiceNotePlayer({ audioId }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!audioId) return undefined;
    const controller = new AbortController();
    let objectUrl;

    fetch(`${process.env.REACT_APP_API_URL}/api/v1/message/audio/${audioId}`, {
      signal: controller.signal,
      headers: { Authorization: `Bearer ${localStorage.getItem('jwt')}` }
    }).then(async (response) => {
      if (!response.ok) throw new Error('Voice note could not be loaded.');
      const audioBlob = await response.blob();
      objectUrl = URL.createObjectURL(audioBlob);
      setUrl(objectUrl);
    }).catch((loadError) => {
      if (loadError.name !== 'AbortError') setError(loadError.message);
    });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [audioId]);

  if (error) return <p role="alert" className="text-xs">{error}</p>;
  if (!url) return <span className="text-xs">Loading voice note…</span>;
  return <audio controls preload="none" src={url} aria-label="Voice note" className="max-w-full" />;
}
