const express = require('express');
const { proposeAction, executeAction, chatWithAgent } = require('../controllers/agentController');
const { protect } = require('../middleware/auth');
const { allow } = require('../middleware/roleCheck');

const router = express.Router();

// ─── AI Super-Agent — Automate EVERYTHING via natural language ───────────────
// Only HR and Admin can use the AI agent.
router.post('/propose', protect, allow('hr', 'admin'), proposeAction);
router.post('/execute', protect, allow('hr', 'admin'), executeAction);

// ─── Conversational Chat — General Q&A with multi-turn context ──────────────
router.post('/chat', protect, allow('hr', 'admin'), chatWithAgent);

module.exports = router;
