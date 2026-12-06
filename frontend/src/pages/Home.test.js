import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from './Home';

jest.mock('../components/HomeComponents/NavBar', () => () => 'Navigation');
jest.mock('../components/HomeComponents/Description', () => () => 'Public landing');
jest.mock('./Service', () => () => 'Service information');
jest.mock('./LoadingPage', () => () => 'Loading...');

const originalApiUrl = process.env.REACT_APP_API_URL;
const originalFetch = global.fetch;

afterEach(() => {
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
