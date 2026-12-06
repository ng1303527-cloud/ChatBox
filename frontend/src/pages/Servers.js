import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouteLoaderData } from 'react-router-dom';
import VoiceNoteRecorder from '../components/ChatComponents/VoiceNoteRecorder';
import VoiceNotePlayer from '../components/ChatComponents/VoiceNotePlayer';
import { socket } from '../socket/socket';

export default function Servers() {
  const currentUser = useRouteLoaderData('authenticated');
  const [servers, setServers] = useState([]);
  const [server, setServer] = useState(null);
  const [channels, setChannels] = useState([]);
  const [channel, setChannel] = useState(null);
  const [messages, setMessages] = useState([]);
  const [members, setMembers] = useState([]);
  const [name, setName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [channelName, setChannelName] = useState('');
  const [roleName, setRoleName] = useState('');
  const [message, setMessage] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [unread, setUnread] = useState(() => JSON.parse(localStorage.getItem('serverChannelUnread') || '{}'));
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [mobilePane, setMobilePane] = useState('servers');
  const serverRequestRef = useRef(null);
  const channelRequestRef = useRef(null);
  const messageListRef = useRef(null);
  const shouldAutoScrollRef = useRef(true);

  useEffect(() => () => {
    serverRequestRef.current?.abort();
    channelRequestRef.current?.abort();
  }, []);

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(`${process.env.REACT_APP_API_URL}/api/v1${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${localStorage.getItem('jwt')}`,
        ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...options.headers
      }
    });
    const data = await response.json();
    if (!response.ok || data.status !== 'success') {
      throw new Error(data.message || 'The server request failed.');
    }
    return data;
  }, []);

  const refreshServers = useCallback(async () => {
    try {
      const data = await request('/servers');
      setServers(data.servers);
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [request]);

  useEffect(() => { refreshServers(); }, [refreshServers]);

  const openServer = useCallback(async (serverId) => {
    serverRequestRef.current?.abort();
    channelRequestRef.current?.abort();
    const controller = new AbortController();
    serverRequestRef.current = controller;
    setError('');
    setChannel(null);
    localStorage.removeItem('activeServerChannel');
    setMessages([]);
    setChannels([]);
    setMembers([]);
    try {
      const data = await request(`/servers/${serverId}/channels`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setServer(data.server);
      setChannels(data.channels);
      setMobilePane('channels');
      if (data.server.canManageMembers) {
        const memberData = await request(`/servers/${serverId}/members`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        setMembers(memberData.members);
      } else {
        setMembers(data.server.members.map((member) => member.user).filter(Boolean));
      }
    } catch (requestError) {
      if (requestError.name !== 'AbortError') setError(requestError.message);
    }
  }, [request]);

  const openChannel = useCallback(async (selectedChannel) => {
    channelRequestRef.current?.abort();
    const controller = new AbortController();
    channelRequestRef.current = controller;
    setError('');
    setChannel(selectedChannel);
    shouldAutoScrollRef.current = true;
    setMobilePane('chat');
    localStorage.setItem('activeServerChannel', selectedChannel._id);
    setReplyTo(null);
    setUnread((current) => {
      const next = { ...current, [selectedChannel._id]: 0 };
      return next;
    });
    const persistedUnread = JSON.parse(localStorage.getItem('serverChannelUnread') || '{}');
    delete persistedUnread[selectedChannel._id];
    localStorage.setItem('serverChannelUnread', JSON.stringify(persistedUnread));
    window.dispatchEvent(new Event('server-channel-unread-change'));
    try {
      const data = await request(`/servers/channels/${selectedChannel._id}/messages`, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setMessages(data.message);
      socket.emit('join channel', selectedChannel._id);
    } catch (requestError) {
      if (requestError.name === 'AbortError') return;
      setMessages([]);
      setError(requestError.message);
    }
  }, [request]);

  const backToChannels = useCallback(() => {
    setMobilePane('channels');
    localStorage.removeItem('activeServerChannel');
    window.dispatchEvent(new Event('server-channel-unread-change'));
  }, []);

  useEffect(() => {
    const onMessage = (incoming) => {
      const channelId = incoming.channel?._id || incoming.channel;
      if (channelId === channel?._id && mobilePane === 'chat') {
        setMessages((current) => current.some((item) => item._id === incoming._id)
          ? current
          : [...current, incoming]);
      } else if (channelId) {
        setUnread((current) => ({ ...current, [channelId]: (current[channelId] || 0) + 1 }));
      }
    };
    const onMessageUpdated = ({ messageId, ...changes }) => {
      setMessages((current) => current.map((item) => item._id === messageId ? { ...item, ...changes } : item));
    };
    socket.on('channel message received', onMessage);
    socket.on('channel message updated', onMessageUpdated);
    return () => {
      socket.off('channel message received', onMessage);
      socket.off('channel message updated', onMessageUpdated);
    };
  }, [channel?._id, mobilePane]);

  useEffect(() => () => localStorage.removeItem('activeServerChannel'), []);

  useEffect(() => {
    if (!shouldAutoScrollRef.current) return undefined;
    const frame = window.requestAnimationFrame(() => {
      if (messageListRef.current) messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [messages]);

  async function createServer(event) {
    event.preventDefault();
    setError('');
    try {
      const data = await request('/servers', { method: 'POST', body: JSON.stringify({ name }) });
      setName('');
      await refreshServers();
      await openServer(data.server._id);
      setNotice('Server created. Share its invite code with members.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function joinServer(event) {
    event.preventDefault();
    setError('');
    try {
      const data = await request('/servers/join', { method: 'POST', body: JSON.stringify({ inviteCode }) });
      setInviteCode('');
      await refreshServers();
      await openServer(data.server._id);
      setNotice(`Joined ${data.server.name}.`);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function createChannel(event) {
    event.preventDefault();
    if (!server) return;
    try {
      const data = await request(`/servers/${server._id}/channels`, {
        method: 'POST', body: JSON.stringify({ name: channelName })
      });
      setChannelName('');
      await openServer(server._id);
      await openChannel(data.channel);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function createRole(event) {
    event.preventDefault();
    if (!server) return;
    try {
      const data = await request(`/servers/${server._id}/roles`, {
        method: 'POST',
        body: JSON.stringify({ name: roleName })
      });
      setServer((current) => ({ ...current, roles: data.roles }));
      setRoleName('');
      setNotice('Role created.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function assignRole(userId, role) {
    try {
      await request(`/servers/${server._id}/members/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role })
      });
      await openServer(server._id);
      setNotice('Member role updated.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function setPermission(role, key, value) {
    try {
      const data = await request(`/servers/${server._id}/channels/${channel._id}/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({ role, [key]: value })
      });
      setChannels((current) => current.map((item) => item._id === channel._id ? data.channel : item));
      setChannel(data.channel);
      setNotice(`Updated ${role} channel permissions.`);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function sendMessage(event) {
    event.preventDefault();
    if (!message.trim() || !channel) return;
    try {
      const data = await request(`/servers/channels/${channel._id}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          content: message.trim(),
          ...(replyTo?._id ? { replyTo: replyTo._id } : {})
        })
      });
      setMessages((current) => current.some((item) => item._id === data.data._id) ? current : [...current, data.data]);
      setMessage('');
      setReplyTo(null);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function deleteMessage(messageId) {
    try {
      const data = await request(`/message/${messageId}`, { method: 'DELETE' });
      setMessages((current) => current.map((item) => item._id === messageId ? data.message : item));
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function reportMessage(messageId) {
    const reason = window.prompt('Why are you reporting this message?');
    if (!reason?.trim()) return;
    try {
      await request(`/message/${messageId}/report`, { method: 'POST', body: JSON.stringify({ reason }) });
      setNotice('Report sent to the moderators.');
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <main className="grid h-[100dvh] min-w-0 grid-cols-[14rem_15rem_minmax(0,1fr)] max-[1250px]:w-[82vw] w-[80vw] max-[1024px]:w-[92vw] max-[640px]:grid-cols-1 max-[640px]:grid-rows-[minmax(0,1fr)]">
      <aside className={`w-56 shrink-0 overflow-y-auto border-r p-3 max-[640px]:w-full ${mobilePane === 'servers' ? '' : 'max-[640px]:hidden'}`}>
        <h1 className="mb-3 text-xl font-bold">Servers</h1>
        <form onSubmit={createServer} className="mb-3 flex gap-1">
          <label className="sr-only" htmlFor="new-server-name">New server name</label>
          <input id="new-server-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="New server" maxLength="60" className="min-w-0 flex-1 rounded border p-2" />
          <button type="submit" className="rounded bg-blue-700 px-2 text-white">Create</button>
        </form>
        <form onSubmit={joinServer} className="mb-4 flex flex-col gap-1">
          <label className="sr-only" htmlFor="server-invite-code">Invite code</label>
          <input id="server-invite-code" value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} placeholder="Invite code" className="rounded border p-2" />
          <button type="submit" className="rounded border px-2 py-1">Join private server</button>
        </form>
        <div className="space-y-1">
          {servers.map((item) => (
            <button type="button" key={item._id} onClick={() => openServer(item._id)} className={`block w-full rounded px-3 py-2 text-left ${server?._id === item._id ? 'bg-blue-100' : 'hover:bg-gray-100'}`}>
              {item.name}
            </button>
          ))}
          {servers.length === 0 && <p className="text-sm text-gray-500">Join or create a server to get started.</p>}
        </div>
      </aside>

      {server ? (
        <aside className={`w-60 shrink-0 overflow-y-auto border-r p-3 max-[640px]:w-full ${mobilePane === 'channels' ? '' : 'max-[640px]:hidden'}`}>
          <button type="button" onClick={() => setMobilePane('servers')} className="mb-2 hidden rounded border px-3 py-1 text-sm max-[640px]:inline-flex">Back to servers</button>
          <h2 className="mb-1 font-bold">{server.name}</h2>
          {server.inviteCode && (
            <div className="mb-3 break-all rounded bg-gray-100 p-2 text-xs">
              Invite code: <strong>{server.inviteCode}</strong>
            </div>
          )}
          <h3 className="mb-2 text-sm font-semibold">Channels</h3>
          {channels.map((item) => (
            <button key={item._id} type="button" onClick={() => openChannel(item)} className={`mb-1 flex w-full justify-between rounded px-2 py-2 text-left ${channel?._id === item._id ? 'bg-blue-100' : 'hover:bg-gray-100'}`}>
              <span># {item.name}</span>
              {unread[item._id] > 0 && <span className="rounded-full bg-blue-700 px-2 text-white">{unread[item._id]}</span>}
            </button>
          ))}
          {server.canManageChannels && (
            <>
              <form onSubmit={createChannel} className="mt-2 flex gap-1">
                <label className="sr-only" htmlFor="new-channel-name">New channel name</label>
                <input id="new-channel-name" value={channelName} onChange={(event) => setChannelName(event.target.value)} placeholder="New channel" className="min-w-0 flex-1 rounded border p-2 text-sm" />
                <button type="submit" className="rounded border px-2">+</button>
              </form>
              <form onSubmit={createRole} className="mt-4 flex flex-col gap-1">
                <label className="text-sm font-semibold" htmlFor="server-role-name">Create role</label>
                <input id="server-role-name" value={roleName} onChange={(event) => setRoleName(event.target.value)} placeholder="Role name" className="rounded border p-2 text-sm" />
                <button type="submit" className="rounded border px-2 py-1 text-sm">Add role</button>
              </form>
            </>
          )}
          {channel && server.canManageChannels && (
            <section className="mt-4 border-t pt-3">
              <h3 className="mb-2 text-sm font-semibold">Channel permissions</h3>
              {server.roles.filter((role) => role.name !== 'owner').map((role) => {
                const override = channel.overrides.find((item) => item.role === role.name);
                return (
                  <div key={role.name} className="mb-3 rounded bg-gray-50 p-2 text-xs">
                    <strong>{role.name}</strong>
                    {['canRead', 'canSend'].map((key) => (
                      <label key={key} className="mt-1 flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={override?.[key] !== false}
                          onChange={(event) => setPermission(role.name, key, event.target.checked)}
                        />
                        {key === 'canRead' ? 'Can read' : 'Can send'}
                      </label>
                    ))}
                  </div>
                );
              })}
            </section>
          )}
          {server.canManageMembers && (
            <section className="mt-4 border-t pt-3">
              <h3 className="mb-2 text-sm font-semibold">Member roles</h3>
              {members.map((member) => {
                const entry = server.members.find((item) => (item.user?._id || item.user) === member._id);
                return (
                  <label key={member._id} className="mb-2 block text-xs">
                    {member.username || member.name}
                    <select className="mt-1 w-full rounded border p-1" value={entry?.role || 'member'} onChange={(event) => assignRole(member._id, event.target.value)}>
                      {server.roles.filter((role) => role.name !== 'owner').map((role) => <option key={role.name} value={role.name}>{role.name}</option>)}
                    </select>
                  </label>
                );
              })}
            </section>
          )}
        </aside>
      ) : <div className="flex flex-1 items-center justify-center p-8 text-gray-500">Select a server or create one.</div>}

      <section className={`flex min-w-0 flex-col max-[640px]:min-h-0 ${mobilePane === 'chat' ? '' : 'max-[640px]:hidden'}`}>
        {error && <p role="alert" className="m-2 rounded bg-red-100 p-2 text-red-800">{error}</p>}
        {notice && <p role="status" className="m-2 rounded bg-green-100 p-2 text-green-800">{notice}</p>}
        {channel ? (
          <>
            <header className="flex items-center gap-3 border-b p-3 font-semibold">
              <button type="button" onClick={backToChannels} className="hidden rounded border px-3 py-1 text-sm max-[640px]:inline-flex">Back</button>
              <span># {channel.name}</span>
            </header>
            <div
              ref={messageListRef}
              onScroll={(event) => {
                const element = event.currentTarget;
                shouldAutoScrollRef.current = element.scrollHeight - element.scrollTop - element.clientHeight < 120;
              }}
              className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4"
            >
              {messages.map((item) => (
                <article key={item._id} className="rounded border p-3">
                  <div className="mb-1 flex justify-between text-sm">
                    <strong>{item.sender?.username || item.sender?.name}</strong>
                    <time className="text-xs text-gray-500">{new Date(item.createdAt).toLocaleString()}</time>
                  </div>
                  {item.replyTo && <p className="mb-1 border-l-2 pl-2 text-xs text-gray-500">Reply to {item.replyTo.sender?.username || item.replyTo.sender?.name}: {item.replyTo.content || 'Voice note'}</p>}
                  {item.isDeleted ? <p className="italic text-gray-500">Message deleted</p> : (
                    <>
                      {item.content && <p className="whitespace-pre-wrap">{item.content}</p>}
                      {item.audio && <VoiceNotePlayer audioId={item.audio._id || item.audio} />}
                      <div className="mt-2 flex gap-3 text-xs">
                        <button type="button" onClick={() => setReplyTo(item)}>Reply</button>
                        {item.sender?._id === currentUser?._id
                          ? <button type="button" onClick={() => deleteMessage(item._id)}>Delete</button>
                          : <button type="button" onClick={() => reportMessage(item._id)}>Report</button>}
                      </div>
                    </>
                  )}
                </article>
              ))}
              {messages.length === 0 && <p className="text-gray-500">No messages in this channel yet.</p>}
            </div>
            <form onSubmit={sendMessage} className="flex flex-wrap items-center gap-2 border-t p-3">
              {replyTo && <div className="w-full text-xs">Replying to {replyTo.sender?.username || replyTo.sender?.name} <button type="button" onClick={() => setReplyTo(null)}>Cancel</button></div>}
              <input value={message} onChange={(event) => setMessage(event.target.value)} placeholder={`Message #${channel.name}`} className="min-w-0 flex-1 rounded border p-2" />
              <button type="submit" className="rounded bg-blue-700 px-4 py-2 text-white">Send</button>
              <VoiceNoteRecorder
                channelId={channel._id}
                replyTo={replyTo}
                onSent={(item) => {
                  setMessages((current) => [...current, item]);
                  setReplyTo(null);
                }}
              />
            </form>
          </>
        ) : server ? <div className="flex flex-1 items-center justify-center text-gray-500">Choose a channel to view its messages.</div> : null}
      </section>
    </main>
  );
}
