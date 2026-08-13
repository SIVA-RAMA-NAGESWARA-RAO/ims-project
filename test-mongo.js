// Quick standalone connectivity check for your MongoDB connection string —
// useful when troubleshooting "backend won't start" before digging further.
// Reads MONGO_URI from backend/.env (never hardcode a connection string
// with credentials directly in a script — a previous version of this file
// did exactly that, which is why you should rotate that database password
// if you haven't already; see README.md).
//
// Usage: node test-mongo.js   (run from the repo root)
require('dotenv').config({ path: './backend/.env' });
const mongoose = require('mongoose');

const uri = process.env.MONGO_URI;
if (!uri) {
  console.error('MONGO_URI is not set. Copy backend/.env.example to backend/.env and fill it in first.');
  process.exit(1);
}

mongoose
  .connect(uri, { serverSelectionTimeoutMS: 5000 })
  .then(() => {
    console.log('Connected successfully!');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Connection error:', err.message);
    process.exit(1);
  });
