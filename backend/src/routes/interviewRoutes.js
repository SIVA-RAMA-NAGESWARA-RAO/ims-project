const express = require('express');
const {
  inviteCandidateToSchedule,
  scheduleInterview,
  rescheduleInterview,
  cancelInterview,
  completeInterview,
  listInterviews,
} = require('../controllers/interviewController');
const { protect } = require('../middleware/auth');
const { allow } = require('../middleware/roleCheck');
const { verifyOwnership } = require('../middleware/verifyOwnership');

const router = express.Router();

const { check, validationResult } = require('express-validator');

// Validation middleware for scheduleInterview
const validateSchedule = [
  check('applicationId').isMongoId().withMessage('Invalid applicationId'),
  check('scheduledAt').isISO8601().withMessage('scheduledAt must be a valid ISO date'),
  check('durationMinutes').optional().isInt({ min: 15 }).withMessage('durationMinutes must be at least 15'),
  check('interviewers').isArray({ min: 1 }).withMessage('interviewers must be a non‑empty array'),
  // Additional optional fields can be validated as needed
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    next();
  },
];

router.post('/invite', protect, allow('hr', 'admin'), inviteCandidateToSchedule);
router.post('/', protect, allow('hr', 'admin'), validateSchedule, scheduleInterview);
router.get('/', protect, listInterviews);
router.patch('/:id/reschedule', protect, allow('hr', 'admin'), rescheduleInterview);
router.patch('/:id/cancel', protect, allow('hr', 'admin'), cancelInterview);
// IDOR: interviewers can only complete interviews they're assigned to.
router.patch('/:id/complete', protect, verifyOwnership('Interview', 'interviewers', { isArray: true }), completeInterview);

module.exports = router;
