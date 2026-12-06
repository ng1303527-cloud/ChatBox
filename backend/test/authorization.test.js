const assert = require('node:assert/strict');
const { test } = require('node:test');
const authController = require('../controllers/authController');
const userController = require('../controllers/userController');
const AppError = require('../utils/AppError');
const errorController = require('../utils/errorController');

function invoke(middleware, req) {
  let error;
  middleware(req, {}, (nextError) => {
    error = nextError;
  });
  return error;
}

test('only username grr passes admin authorization', () => {
  assert.equal(invoke(authController.adminOnly, { user: { username: 'grr' } }), undefined);
  assert.equal(invoke(authController.adminOnly, { user: { username: 'member' } }).statusCode, 403);
  assert.equal(invoke(authController.adminOnly, { user: { username: 'GRR' } }).statusCode, 403);
});

test('restricted permissions block the corresponding protected action', () => {
  const check = authController.requirePermission(
    'canSendMessages',
    'Messaging is restricted.'
  );
  assert.equal(invoke(check, { user: { permissions: { canSendMessages: true } } }), undefined);
  assert.equal(invoke(check, { user: { permissions: { canSendMessages: false } } }).statusCode, 403);
});

test('permission middleware allows older accounts without explicit restrictions', () => {
  const check = authController.requirePermission('canCreateChats', 'Chat creation is restricted.');
  assert.equal(invoke(check, { user: {} }), undefined);
});

test('signup cannot register the reserved administrator username', async () => {
  const error = await new Promise((resolve) => {
    authController.signup({
      body: { username: 'GRR', password: 'Password1!' }
    }, {}, resolve);
  });
  assert.equal(error.statusCode, 403);
});

test('profile updates cannot claim the reserved administrator username', async () => {
  const error = await new Promise((resolve) => {
    userController.UpdateMe({
      body: { username: 'GRR' },
      user: { username: 'member' }
    }, {}, resolve);
  });
  assert.equal(error.statusCode, 403);
});

test('API error handler preserves moderation authorization status and message', () => {
  let statusCode;
  let body;
  const response = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(value) {
      body = value;
    }
  };
  errorController(new AppError('Administrator access required.', 403), {}, response, () => {});
  assert.equal(statusCode, 403);
  assert.equal(body.message, 'Administrator access required.');
});
