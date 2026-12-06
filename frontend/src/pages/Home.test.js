import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from './Home';

jest.mock('../components/HomeComponents/NavBar', () => () => 'Navigation');
jest.mock('../components/HomeComponents/Description', () => () => 'Public landing');
jest.mock('./Service', () => () => 'Service information');
jest.mock('./LoadingPage', () => () => 'Loading...');

const originalApiUrl = process.env.REACT_APP_API_URL;
const originalFetch = global.fetch;

afterEach(() => {
  localStorage.clear();

  if (originalApiUrl === undefined) {
    delete process.env.REACT_APP_API_URL;
  } else {
    process.env.REACT_APP_API_URL = originalApiUrl;
  }

  if (originalFetch === undefined) {
    delete global.fetch;
  } else {
    global.fetch = originalFetch;
  }
});

test('shows the public homepage instead of loading forever when the API is not configured', async () => {
  delete process.env.REACT_APP_API_URL;
  global.fetch = jest.fn();

  render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>
  );

  expect(await screen.findByRole('alert')).toHaveTextContent(/backend API is not configured/i);
  expect(document.body).toHaveTextContent('Public landing');
  expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('shows the public homepage immediately while the API check is pending', () => {
  localStorage.setItem('jwt', 'existing-token');
  process.env.REACT_APP_API_URL = 'https://api.example.test';
  global.fetch = jest.fn(() => new Promise(() => {}));

  render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>
  );

  expect(screen.getByText(/Public landing/i)).toBeInTheDocument();
  expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
});

test('does not make a session request for a visitor without a saved token', () => {
  localStorage.removeItem('jwt');
  process.env.REACT_APP_API_URL = 'https://api.example.test';
  global.fetch = jest.fn();

  render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>
  );

  expect(document.body).toHaveTextContent('Public landing');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(global.fetch).not.toHaveBeenCalled();
});

test('clears an invalid saved token without showing a backend outage message', async () => {
  localStorage.setItem('jwt', 'expired-token');
  process.env.REACT_APP_API_URL = 'https://api.example.test';
  global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 400 });

  render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>
  );

  await waitFor(() => expect(localStorage.getItem('jwt')).toBeNull());
  expect(screen.getByText(/Public landing/i)).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
