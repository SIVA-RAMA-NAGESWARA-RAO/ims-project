const express = require('express');
const { createOffer, respondToOffer, initiateOnboarding, listOffers } = require('../controllers/offerController');
const { protect } = require('../middleware/auth');
const { allow } = require('../middleware/roleCheck');

const router = express.Router();

router.post('/', protect, allow('hr', 'admin'), createOffer);
router.get('/', protect, allow('candidate', 'hr', 'admin'), listOffers);
router.patch('/:id/respond', protect, allow('candidate'), respondToOffer);
router.patch('/:id/onboard', protect, allow('hr', 'admin'), initiateOnboarding);

module.exports = router;
