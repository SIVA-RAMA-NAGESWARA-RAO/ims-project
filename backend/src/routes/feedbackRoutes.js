const express = require('express');
const {
  submitFeedback,
  getFeedbackForInterview,
  getFeedbackForApplication,
} = require('../controllers/feedbackController');
const { protect } = require('../middleware/auth');
const { allow } = require('../middleware/roleCheck');
const { validate } = require('../middleware/validate');
const { submitFeedbackRules } = require('../validators/feedbackValidators');

const router = express.Router();

router.post('/', protect, allow('interviewer', 'admin'), submitFeedbackRules, validate, submitFeedback);
router.get('/interview/:interviewId', protect, allow('hr', 'admin', 'interviewer'), getFeedbackForInterview);
router.get('/application/:applicationId', protect, allow('hr', 'admin'), getFeedbackForApplication);

module.exports = router;
