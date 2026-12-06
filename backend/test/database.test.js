const assert = require('node:assert/strict');
const { afterEach, test } = require('node:test');
const getDatabaseUri = require('../database');

const originalDb = process.env.DB;

afterEach(() => {
  if (originalDb === undefined) {
    delete process.env.DB;
  } else {
    process.env.DB = originalDb;
  }
});

test('accepts a complete MongoDB Atlas URI', () => {
  process.env.DB = 'mongodb+srv://user:pass@cluster.example.mongodb.net/';
  assert.equal(getDatabaseUri(), process.env.DB);
});

test('trims whitespace around the URI', () => {
  process.env.DB = '  mongodb://localhost:27017/chatbox  ';
  assert.equal(getDatabaseUri(), 'mongodb://localhost:27017/chatbox');
});

test('rejects a missing URI', () => {
  delete process.env.DB;
  assert.throws(() => getDatabaseUri(), /complete MongoDB connection URI/);
});

test('rejects an invalid scheme', () => {
  process.env.DB = 'cluster.example.mongodb.net';
  assert.throws(() => getDatabaseUri(), /must start with mongodb/);
});

test('rejects an unreplaced Atlas password placeholder', () => {
  process.env.DB = 'mongodb+srv://user:<db_password>@cluster.example.mongodb.net/';
  assert.throws(() => getDatabaseUri(), /Replace the password placeholder/);
});
