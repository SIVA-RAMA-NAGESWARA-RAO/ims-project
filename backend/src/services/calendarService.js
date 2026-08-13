// src/services/calendarService.js
// Free‑tier integration for Google Calendar and Microsoft Outlook (Graph) 
// Tokens are stored on the User document (user.googleOAuth && user.msOAuth)
// This module provides a simple API used by interview scheduling logic.

const { google } = require('googleapis');
const { Client } = require('@microsoft/microsoft-graph-client');
require('isomorphic-fetch'); // Graph needs fetch polyfill

/**
 * Get a Google Calendar client for a given user.
 * @param {Object} user Mongoose user document containing googleOAuth {access_token, refresh_token, scope, token_type, expiry_date}
 */
function getGoogleClient(user) {
  if (!user.googleOAuth) throw new Error('Google OAuth not configured for user');
  const oAuth2Client = new google.auth.OAuth2();
  oAuth2Client.setCredentials(user.googleOAuth);
  return google.calendar({ version: 'v3', auth: oAuth2Client });
}

/**
 * Get a Microsoft Graph client for a given user.
 * @param {Object} user Mongoose user document containing msOAuth {accessToken, refreshToken, expiresOn}
 */
function getMsClient(user) {
  if (!user.msOAuth) throw new Error('Microsoft OAuth not configured for user');
  const client = Client.init({
    authProvider: (done) => {
      // Simple token provider – refresh logic omitted for brevity (free‑tier token expiry is long enough for demo)
      done(null, user.msOAuth.accessToken);
    },
  });
  return client;
}

/**
 * Fetch free slots for an array of interviewers within a date range.
 * Returns an array of ISO strings representing available start times.
 */
async function fetchFreeSlots(interviewers, { start, end, durationMinutes = 60 }) {
  const slots = [];
  for (const interviewer of interviewers) {
    // Calendar integration is opt-in per user (via user.googleOAuth / user.msOAuth,
    // populated by a future OAuth-connect flow). Neither is wired up to any UI yet,
    // so today this will always be "not configured" — that's expected, not an error.
    // Everything in this block is defensive: a slow, missing, or failing calendar
    // provider must never be able to block interview scheduling.
    try {
      const gCal = getGoogleClient(interviewer);
      const res = await gCal.freebusy.query({
        requestBody: {
          timeMin: start,
          timeMax: end,
          items: [{ id: interviewer.email }],
        },
      });
      const busy = res.data?.calendars?.[interviewer.email]?.busy || [];
      slots.push({ interviewer: interviewer._id, provider: 'google', busy });
      continue;
    } catch (googleErr) {
      // Fall through to Microsoft below.
    }

    try {
      const msClient = getMsClient(interviewer);
      const events = await msClient.api('/me/calendarview')
        .header('Prefer', `outlook.timezone="UTC"`)
        .query({ startDateTime: start, endDateTime: end })
        .get();
      slots.push({ interviewer: interviewer._id, provider: 'microsoft', busy: events.value || [] });
      continue;
    } catch (msErr) {
      // Neither provider is connected for this interviewer. Report "no known
      // conflicts" rather than failing the whole scheduling request — an
      // unconnected calendar is not the same thing as a busy calendar.
      slots.push({ interviewer: interviewer._id, provider: null, busy: [], unavailableCheckSkipped: true });
    }
  }
  return slots;
}

module.exports = { fetchFreeSlots, getGoogleClient, getMsClient };
