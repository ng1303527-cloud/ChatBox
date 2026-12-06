const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
const getDatabaseUri = require('../database');

dotenv.config({ path: path.join(__dirname, '../config.env') });

async function migrate() {
  await mongoose.connect(getDatabaseUri(), {
    dbName: 'chatbox',
    authSource: 'admin',
    useUnifiedTopology: true
  });

  const db = mongoose.connection.db;
  const usersCollectionExists = await db.listCollections({ name: 'users' }, { nameOnly: true }).hasNext();
  if (!usersCollectionExists) {
    await db.createCollection('users');
  }

  const users = db.collection('users');
  const indexes = await users.indexes();
  const emailIndex = indexes.find((index) => index.key.email === 1);

  if (emailIndex && (!emailIndex.unique || !emailIndex.sparse)) {
    await users.dropIndex(emailIndex.name);
  }

  if (!emailIndex || !emailIndex.sparse || !emailIndex.unique) {
    await users.createIndex({ email: 1 }, { name: 'email_1', unique: true, sparse: true });
  }

  await users.createIndex({ username: 1 }, { name: 'username_1', unique: true, sparse: true });
}

migrate()
  .catch((error) => {
    console.error('Username authentication migration failed:', error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
