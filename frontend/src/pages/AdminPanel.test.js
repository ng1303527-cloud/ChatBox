import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import AdminPanel from './AdminPanel';

const originalFetch = global.fetch;
const originalApiUrl = process.env.REACT_APP_API_URL;

afterEach(() => {
  if (originalFetch === undefined) delete global.fetch;
  else global.fetch = originalFetch;
  if (originalApiUrl === undefined) delete process.env.REACT_APP_API_URL;
  else process.env.REACT_APP_API_URL = originalApiUrl;
  localStorage.clear();
});

function renderAdminPanel(username = 'grr') {
  const router = createMemoryRouter([
    {
      id: 'authenticated',
      loader: () => ({ username }),
      children: [{ path: '/admin', element: <AdminPanel /> }]
    }
  ], { initialEntries: ['/admin'] });

  return render(<RouterProvider router={router} />);
}

test('shows moderation controls only to the configured admin account', async () => {
  process.env.REACT_APP_API_URL = 'https://api.example.test';
  localStorage.setItem('jwt', 'admin-token');
  global.fetch = jest.fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ status: 'success', users: [] })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ status: 'success', chats: [] })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ status: 'success', reports: [] })
    });

  renderAdminPanel();

  expect(await screen.findByRole('heading', { name: 'Admin panel' })).toBeInTheDocument();
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(3));
  expect(global.fetch).toHaveBeenCalledWith(
    'https://api.example.test/api/v1/admin/users',
    expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer admin-token' })
    })
  );
});

test('does not request moderation data for another account', async () => {
  global.fetch = jest.fn();
  renderAdminPanel('member');

  expect(await screen.findByRole('heading', { name: 'Admin access required' })).toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('renders a backend error instead of silently failing to load moderation tools', async () => {
  process.env.REACT_APP_API_URL = 'https://api.example.test';
  global.fetch = jest.fn().mockRejectedValue(new Error('API unavailable'));

  renderAdminPanel();

  expect(await screen.findByRole('alert')).toHaveTextContent('API unavailable');
});

test('bans a member through the global moderation action', async () => {
  process.env.REACT_APP_API_URL = 'https://api.example.test';
  localStorage.setItem('jwt', 'admin-token');
  const member = {
    _id: 'member-id',
    username: 'member',
    permissions: { canSendMessages: true, canCreateChats: true, canUpdateProfile: true },
    isBanned: false
  };
  global.fetch = jest.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ status: 'success', users: [member] }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ status: 'success', chats: [] }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ status: 'success', reports: [] }) })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ status: 'success', user: { ...member, isBanned: true } })
    });

  renderAdminPanel();

  fireEvent.click(await screen.findByRole('button', { name: 'Ban account' }));
  expect(await screen.findByRole('button', { name: 'Unban account' })).toBeInTheDocument();
  expect(global.fetch).toHaveBeenLastCalledWith(
    'https://api.example.test/api/v1/admin/users/member-id',
    expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ isBanned: true }) })
  );
});
