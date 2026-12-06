import React, { useCallback, useEffect, useState } from 'react';
import { useRouteLoaderData } from 'react-router-dom';

const permissionLabels = {
  canSendMessages: 'Send messages',
  canCreateChats: 'Create chats',
  canUpdateProfile: 'Update profile'
};

export default function AdminPanel() {
  const sessionUser = useRouteLoaderData('authenticated');
  const [users, setUsers] = useState([]);
  const [chats, setChats] = useState([]);
  const [reports, setReports] = useState([]);
  const [memberSearch, setMemberSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const request = useCallback(async (path, options = {}) => {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(`${process.env.REACT_APP_API_URL}/api/v1/admin${path}`, {
        ...options,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('jwt')}`,
          ...options.headers
        }
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        throw new Error(data.message || 'The moderation request failed.');
      }
      return data;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }, []);

  useEffect(() => {
    if (sessionUser?.username !== 'grr') {
      setLoading(false);
      return;
    }

    let active = true;
    Promise.all([request('/users'), request('/chats'), request('/reports')])
      .then(([userData, chatData, reportData]) => {
        if (active) {
          setUsers(userData.users);
          setChats(chatData.chats);
          setReports(reportData.reports);
          setError('');
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [request, sessionUser?.username]);

  async function updateUser(userId, changes) {
    setError('');
    setNotice('');
    try {
      const { user } = await request(`/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify(changes)
      });
      setUsers((current) => current.map((item) => item._id === userId ? user : item));
      setNotice(`Updated restrictions for ${user.username}.`);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function updateChatMember(chatId, userId, changes) {
    setError('');
    setNotice('');
    try {
      const { chat } = await request(`/chats/${chatId}/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify(changes)
      });
      setChats((current) => current.map((item) => item._id === chatId ? chat : item));
      setNotice('Chat-specific restrictions updated.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function updateReport(reportId, status) {
    setError('');
    try {
      const { report } = await request(`/reports/${reportId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });
      setReports((current) => current.map((item) => item._id === reportId ? report : item));
      setNotice(`Report marked ${status}.`);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  const filteredUsers = users.filter((user) =>
    `${user.username || ''} ${user.name || ''}`.toLowerCase().includes(memberSearch.toLowerCase())
  );

  if (sessionUser?.username !== 'grr') {
    return <main className="w-[80vw] p-8"><h1 className="text-2xl font-bold">Admin access required</h1></main>;
  }

  if (loading) {
    return <main className="w-[80vw] p-8" aria-busy="true">Loading moderation tools…</main>;
  }

  return (
    <main className="w-[80vw] overflow-y-auto p-6">
      <h1 className="mb-2 text-3xl font-bold">Admin panel</h1>
      <p className="mb-6 text-gray-600">Manage app-wide account access and chat-specific restrictions.</p>
      {error && <p role="alert" className="mb-4 rounded bg-red-100 p-3 text-red-800">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded bg-green-100 p-3 text-green-800">{notice}</p>}

      <section className="mb-10">
        <h2 className="mb-3 text-xl font-semibold">Members</h2>
        <label className="mb-4 block">
          <span className="sr-only">Search members</span>
          <input
            type="search"
            value={memberSearch}
            onChange={(event) => setMemberSearch(event.target.value)}
            placeholder="Search members by username or name"
            className="w-full rounded border p-2"
          />
        </label>
        <div className="space-y-3">
          {filteredUsers.map((user) => (
            <article key={user._id} className="rounded border border-gray-200 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong>{user.username}</strong>
                  {user.name && user.name !== user.username && <span className="ml-2 text-gray-600">{user.name}</span>}
                </div>
                <button
                  type="button"
                  className="rounded bg-red-700 px-3 py-1 text-white"
                  onClick={() => updateUser(user._id, { isBanned: !user.isBanned })}
                >
                  {user.isBanned ? 'Unban account' : 'Ban account'}
                </button>
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {Object.entries(permissionLabels).map(([permission, label]) => (
                  <label key={permission} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={user.permissions?.[permission] !== false}
                      onChange={(event) => updateUser(user._id, {
                        permissions: { [permission]: event.target.checked }
                      })}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </article>
          ))}
          {filteredUsers.length === 0 && <p>No matching members found.</p>}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="mb-3 text-xl font-semibold">Message reports</h2>
        <div className="space-y-3">
          {reports.map((report) => (
            <article key={report._id} className="rounded border border-gray-200 p-4">
              <p><strong>From:</strong> {report.reporter?.username || 'Unknown'}</p>
              <p><strong>Reason:</strong> {report.reason}</p>
              <p><strong>Message:</strong> {report.message?.isDeleted ? 'Message deleted' : report.message?.content || 'Voice note / unavailable'}</p>
              <p><strong>Author:</strong> {report.message?.sender?.username || 'Unknown'}</p>
              <div className="mt-2 flex items-center gap-3">
                <span>Status: {report.status}</span>
                {report.status === 'open' && (
                  <>
                    <button type="button" className="rounded bg-blue-700 px-3 py-1 text-white" onClick={() => updateReport(report._id, 'reviewed')}>Mark reviewed</button>
                    <button type="button" className="rounded border px-3 py-1" onClick={() => updateReport(report._id, 'dismissed')}>Dismiss</button>
                  </>
                )}
              </div>
            </article>
          ))}
          {reports.length === 0 && <p>No reports.</p>}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Chat restrictions</h2>
        <div className="space-y-4">
          {chats.map((chat) => (
            <article key={chat._id} className="rounded border border-gray-200 p-4">
              <h3 className="mb-3 font-semibold">{chat.chatName || 'Direct chat'}</h3>
              <div className="space-y-3">
                {chat.users.map((user) => {
                  const banned = (chat.bannedUsers || []).some((id) => String(id) === user._id);
                  const muted = (chat.mutedUsers || []).some((id) => String(id) === user._id);
                  return (
                    <div key={user._id} className="flex flex-wrap items-center justify-between gap-2">
                      <span>{user.username || user.name}</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="rounded border border-red-700 px-3 py-1 text-red-700"
                          onClick={() => updateChatMember(chat._id, user._id, { banned: !banned })}
                        >
                          {banned ? 'Restore chat access' : 'Ban from chat'}
                        </button>
                        <button
                          type="button"
                          className="rounded border border-blue-700 px-3 py-1 text-blue-700"
                          onClick={() => updateChatMember(chat._id, user._id, { muted: !muted })}
                        >
                          {muted ? 'Unmute' : 'Mute'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
          ))}
          {chats.length === 0 && <p>No chats found.</p>}
        </div>
      </section>
    </main>
  );
}
