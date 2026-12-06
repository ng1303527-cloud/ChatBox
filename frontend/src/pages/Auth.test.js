import { action as loginAction } from './Login';
import { action as signupAction } from './Signup';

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
  localStorage.clear();
});

function createRequestData(values) {
  const formData = new FormData();
  Object.entries(values).forEach(([key, value]) => formData.set(key, value));
  return { method: 'POST', formData: async () => formData };
}

test('login submits only username and password', async () => {
  process.env.REACT_APP_API_URL = 'https://api.example.test';
  global.fetch = jest.fn().mockResolvedValue({
    json: async () => ({ status: 'success', token: 'login-token' }),
  });

  await loginAction({
    request: createRequestData({ username: 'jane_doe', password: 'Password1!' }),
  });

  expect(global.fetch).toHaveBeenCalledWith(
    'https://api.example.test/api/v1/users/login',
    expect.objectContaining({
      body: JSON.stringify({ username: 'jane_doe', password: 'Password1!' }),
    })
  );
});

test('signup submits only username and password', async () => {
  process.env.REACT_APP_API_URL = 'https://api.example.test';
  global.fetch = jest.fn().mockResolvedValue({
    json: async () => ({ status: 'success', token: 'signup-token' }),
  });

  await signupAction({
    request: createRequestData({ username: 'jane_doe', password: 'Password1!' }),
  });

  expect(global.fetch).toHaveBeenCalledWith(
    'https://api.example.test/api/v1/users/signup',
    expect.objectContaining({
      body: JSON.stringify({ username: 'jane_doe', password: 'Password1!' }),
    })
  );
});

test.each([
  ['login', loginAction],
  ['signup', signupAction],
])('%s reports a missing backend API without making a request', async (_, action) => {
  delete process.env.REACT_APP_API_URL;
  global.fetch = jest.fn();

  const result = await action({
    request: createRequestData({ username: 'jane_doe', password: 'Password1!' }),
  });

  expect(result).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();
});

test.each([
  ['login', loginAction],
  ['signup', signupAction],
])('%s stops loading and reports an unreachable backend', async (_, action) => {
  process.env.REACT_APP_API_URL = 'https://api.example.test';
  global.fetch = jest.fn().mockRejectedValue(new Error('Network unavailable'));

  const result = await action({
    request: createRequestData({ username: 'jane_doe', password: 'Password1!' }),
  });

  expect(result).toBeNull();
  expect(global.fetch).toHaveBeenCalled();
});
