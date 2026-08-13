// src/services/videoService.js
// Wrapper for the Zoom API. Generates a meeting link for a scheduled interview.
//
// Uses Server-to-Server OAuth — Zoom's current supported method for
// server-side/machine-to-machine API access. (Zoom fully retired JWT App
// authentication in September 2023; a JWT-signed token is no longer
// accepted by the API at all, regardless of how valid the credentials
// look, so that approach cannot work anymore.) Create a Server-to-Server
// OAuth app in the Zoom Marketplace and set ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID,
// and ZOOM_CLIENT_SECRET — these are a different credential type than the
// old JWT app's API Key/Secret.

const fetch = require('node-fetch');

let cachedToken = null; // { value, expiresAt }

async function getZoomAccessToken() {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 30000) {
    return cachedToken.value;
  }

  const { ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET } = process.env;
  const basicAuth = Buffer.from(`${ZOOM_CLIENT_ID}:${ZOOM_CLIENT_SECRET}`).toString('base64');

  const response = await fetch(
    `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${ZOOM_ACCOUNT_ID}`,
    {
      method: 'POST',
      headers: { Authorization: `Basic ${basicAuth}` },
      timeout: 8000,
    }
  );

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Zoom OAuth token error: ${response.status} ${err}`);
  }

  const data = await response.json();
  cachedToken = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return cachedToken.value;
}

/**
 * Create a Zoom meeting for the given interview.
 * @param {Object} interview { topic, startTime (ISO string), duration (minutes), hostId }
 * @returns {Promise<string>} meeting join URL
 */
async function createZoomMeeting(interview) {
  if (!process.env.ZOOM_ACCOUNT_ID || !process.env.ZOOM_CLIENT_ID || !process.env.ZOOM_CLIENT_SECRET) {
    throw new Error('Zoom is not configured (missing ZOOM_ACCOUNT_ID / ZOOM_CLIENT_ID / ZOOM_CLIENT_SECRET)');
  }

  const token = await getZoomAccessToken();
  const response = await fetch('https://api.zoom.us/v2/users/me/meetings', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    timeout: 8000,
    body: JSON.stringify({
      topic: interview.topic || 'Interview',
      type: 2, // scheduled meeting
      start_time: interview.startTime,
      duration: interview.duration || 60,
      settings: {
        host_video: true,
        participant_video: true,
        waiting_room: true,
        join_before_host: false,
      },
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Zoom API error: ${response.status} ${err}`);
  }

  const data = await response.json();
  return data.join_url; // e.g. https://zoom.us/j/123456789?pwd=...
}

module.exports = { createZoomMeeting };
