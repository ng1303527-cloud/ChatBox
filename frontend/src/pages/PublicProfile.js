import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Avatar } from '@mui/material';

export default function PublicProfile() {
  const { userId } = useParams();
  const [user, setUser] = useState(null);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState('');
  const apiUrl = process.env.REACT_APP_API_URL;

  useEffect(() => {
    let active = true;
    fetch(`${apiUrl}/api/v1/users/${userId}/profile`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('jwt')}` }
    }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not load this profile.');
      if (active) {
        setUser(data.user);
        setBlocked(data.isBlocked);
      }
    }).catch((loadError) => {
      if (active) setError(loadError.message);
    });
    return () => { active = false; };
  }, [apiUrl, userId]);

  async function toggleBlock() {
    setError('');
    try {
      const response = await fetch(`${apiUrl}/api/v1/users/${userId}/block`, {
        method: blocked ? 'DELETE' : 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('jwt')}` }
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Could not update block settings.');
      setBlocked(data.blocked);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <main className="w-[80vw] p-8">
      <Link to="/home/search" className="text-blue-700">Back to search</Link>
      {error && <p role="alert" className="mt-4 rounded bg-red-100 p-3 text-red-800">{error}</p>}
      {!user && !error && <p className="mt-4">Loading profile…</p>}
      {user && (
        <section className="mt-6 flex max-w-xl flex-col items-center gap-3 rounded-xl border p-8">
          <Avatar
            src={user.pic?.startsWith('user') ? `${apiUrl}/${user.pic}` : user.pic}
            alt={`${user.username || user.name}'s profile picture`}
            sx={{ width: 120, height: 120 }}
          />
          <h1 className="text-2xl font-bold">{user.name}</h1>
          <p className="text-gray-600">@{user.username}</p>
          <button type="button" onClick={toggleBlock} className="rounded border px-4 py-2">
            {blocked ? 'Unblock member' : 'Block member'}
          </button>
        </section>
      )}
    </main>
  );
}
