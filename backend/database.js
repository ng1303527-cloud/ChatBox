function getDatabaseUri() {
  const uri = process.env.DB?.trim();

  if (!uri) {
    throw new Error('DB must contain the complete MongoDB connection URI.');
  }

  if (!/^mongodb(?:\+srv)?:\/\//.test(uri)) {
    throw new Error('DB must start with mongodb:// or mongodb+srv://.');
  }

  if (/<(?:db_password|password)>/i.test(uri)) {
    throw new Error('Replace the password placeholder in DB with the database user password.');
  }

  return uri;
}

module.exports = getDatabaseUri;
