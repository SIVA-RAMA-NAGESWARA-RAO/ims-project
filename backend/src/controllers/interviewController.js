const asyncHandler = require('express-async-handler');
const Interview = require('../models/Interview');
const Application = require('../models/Application');
const User = require('../models/User');
const notify = require('../utils/notify');
const { pushEvent } = require('../utils/analyticsClient');
const { fetchFreeSlots } = require('../services/calendarService');
const { createZoomMeeting } = require('../services/videoService');
const { logAction } = require('../utils/audit');
const { sendInterviewScheduledEmail } = require('../services/emailService');

// @desc Invite candidate to pick an interview slot via Magic Link (Workflow 1)
// @route POST /api/interviews/invite
const inviteCandidateToSchedule = asyncHandler(async (req, res) => {
  const { applicationId, interviewers, durationMinutes = 60, round, mode } = req.body;
  
  const application = await Application.findById(applicationId)
    .populate('candidate', 'name email')
    .populate('job', 'title');
    
  if (!application) {
    res.status(404);
    throw new Error('Application not found');
  }

  // Generate Magic Link for the candidate
  const jwt = require('jsonwebtoken');
  const user = await require('../models/User').findById(application.candidate._id);
  const token = jwt.sign({ id: user._id, tokenVersion: user.tokenVersion }, process.env.JWT_SECRET, { expiresIn: '48h' });
  
  const { sendMagicLinkEmail } = require('../services/emailService');
  await sendMagicLinkEmail(user.email, token);

  // Mark application as "Invited to Interview"
  // NOTE: `status` is constrained by the APPLICATION_STATUS enum (the pipeline
  // vocabulary the whole UI is built around), so the descriptive detail goes in
  // the free-text `note` field rather than being smuggled into `status` itself
  // (a previous version passed a non-enum string here, which failed Mongoose
  // validation on save() and crashed this endpoint every time it was called).
  application.pushStatus('Interview Scheduled', req.user._id, 'Sent magic link for self-scheduling — candidate will select a time.');
  await application.save();

  res.status(200).json({ message: 'Candidate invited successfully. Magic link sent to ' + user.email });
});

// @desc Schedule an interview for an application (Module 5)
// @route POST /api/interviews
const scheduleInterview = asyncHandler(async (req, res) => {
  const { applicationId, round, scheduledAt, durationMinutes = 60, mode, location, meetingLink, interviewers } = req.body;

  // -------------------------------------------------------------------
  // 1️⃣  Load application & basic validation
  // -------------------------------------------------------------------
  const application = await Application.findById(applicationId)
    .populate('candidate', 'name email')
    .populate('job', 'title');
  if (!application) {
    res.status(404);
    throw new Error('Application not found');
  }

  // -------------------------------------------------------------------
  // 2️⃣  Verify interviewers' availability using the free‑tier Calendar service
  // -------------------------------------------------------------------
  if (Array.isArray(interviewers) && interviewers.length) {
    try {
      const end = new Date(new Date(scheduledAt).getTime() + durationMinutes * 60000).toISOString();
      const interviewerUsers = await User.find({ _id: { $in: interviewers } }).select('name email');
      const slots = await fetchFreeSlots(interviewerUsers, { start: scheduledAt, end });
      // Simple check – if any interviewer reports a busy period that overlaps, abort.
      const conflict = slots.find((s) => s.busy && s.busy.length);
      if (conflict) {
        const conflictUser = interviewerUsers.find((u) => u._id.toString() === conflict.interviewer.toString());
        res.status(409);
        throw new Error(`${conflictUser ? conflictUser.name : 'Interviewer'} is not available at the requested time`);
      }
    } catch (availabilityErr) {
      if (res.statusCode === 409) throw availabilityErr; // a real, deliberate conflict — propagate it
      // Any other failure (calendar provider down, network hiccup, etc.) should never
      // block scheduling — we just proceed without a conflict-check result.
      console.warn('[calendar] availability check skipped due to an error:', availabilityErr.message);
    }
  }

  // -------------------------------------------------------------------
  // 3️⃣  Auto‑generate a Zoom meeting link when none is supplied
  // -------------------------------------------------------------------
  let finalMeetingLink = meetingLink;
  if (!finalMeetingLink) {
    try {
      finalMeetingLink = await createZoomMeeting({
        topic: `${application.job.title} – Round ${round || (application.currentRound || 0) + 1}`,
        startTime: scheduledAt,
        duration: durationMinutes,
        hostId: req.user._id,
      });
    } catch (zoomErr) {
      console.error('[Zoom] failed to create meeting:', zoomErr);
      // Continue without a link – the UI can show a fallback message.
    }
  }

  // -------------------------------------------------------------------
  // 4️⃣  Persist the interview record
  // -------------------------------------------------------------------
  const interview = await Interview.create({
    application: applicationId,
    round: round || (application.currentRound || 0) + 1,
    scheduledAt,
    durationMinutes,
    mode,
    location,
    meetingLink: finalMeetingLink,
    interviewers,
    scheduledBy: req.user._id,
  });

  // -------------------------------------------------------------------
  // 5️⃣  Update application state & notify participants
  // -------------------------------------------------------------------
  application.status = 'Interview Scheduled';
  application.currentRound = interview.round;
  application.statusHistory.push({ status: 'Interview Scheduled', changedBy: req.user._id });
  await application.save();

  await notify({
    user: application.candidate._id,
    type: 'interview_reminder',
    title: 'Interview scheduled',
    message: `Your interview (round ${interview.round}) is scheduled for ${new Date(scheduledAt).toISOString()}.`,
    meta: { interviewId: interview._id },
  });
  await sendInterviewScheduledEmail(application.candidate.email, application.job.title, scheduledAt);

  for (const interviewerId of interviewers || []) {
    await notify({
      user: interviewerId,
      type: 'interview_reminder',
      title: 'New interview assigned',
      message: `You have been assigned to an interview on ${new Date(scheduledAt).toISOString()}.`,
      meta: { interviewId: interview._id },
    });
  }

  await logAction({ req, action: 'interview_scheduled', entityType: 'Interview', entityId: interview._id });
  await pushEvent('interview_scheduled', { interviewId: interview._id, applicationId, round: interview.round });

  res.status(201).json(interview);
});

// @desc Reschedule an interview (Module 5)
// @route PATCH /api/interviews/:id/reschedule
const rescheduleInterview = asyncHandler(async (req, res) => {
  const { scheduledAt } = req.body;
  const interview = await Interview.findById(req.params.id).populate({
    path: 'application',
    populate: [{ path: 'candidate', select: 'email' }, { path: 'job', select: 'title' }],
  });
  if (!interview) {
    res.status(404);
    throw new Error('Interview not found');
  }

  interview.rescheduledFrom = interview.scheduledAt;
  interview.scheduledAt = scheduledAt;
  interview.status = 'rescheduled';
  await interview.save();

  if (interview.application?.candidate?.email) {
    await sendInterviewScheduledEmail(interview.application.candidate.email, interview.application.job.title, scheduledAt, true);
  }

  await logAction({ req, action: 'interview_rescheduled', entityType: 'Interview', entityId: interview._id });
  await pushEvent('interview_rescheduled', { interviewId: interview._id, scheduledAt });

  res.json(interview);
});

// @desc Cancel an interview slot
// @route PATCH /api/interviews/:id/cancel
const cancelInterview = asyncHandler(async (req, res) => {
  const interview = await Interview.findByIdAndUpdate(req.params.id, { status: 'cancelled' }, { new: true });
  if (!interview) {
    res.status(404);
    throw new Error('Interview not found');
  }
  res.json(interview);
});

// @desc Mark an interview as completed
// @route PATCH /api/interviews/:id/complete
const completeInterview = asyncHandler(async (req, res) => {
  const interview = await Interview.findByIdAndUpdate(req.params.id, { status: 'completed' }, { new: true });
  if (!interview) {
    res.status(404);
    throw new Error('Interview not found');
  }
  res.json(interview);
});

// @desc List interviews — candidate sees their own, interviewer sees assigned, HR sees all/filtered (Module 5 & 6)
// @route GET /api/interviews
const listInterviews = asyncHandler(async (req, res) => {
  const { applicationId } = req.query;
  const filter = {};
  if (applicationId) filter.application = applicationId;

  if (req.user.role === 'interviewer') {
    filter.interviewers = req.user._id;
  }

  let query = Interview.find(filter)
    .populate('interviewers', 'name email')
    .populate({
      path: 'application',
      populate: [{ path: 'candidate', select: 'name email' }, { path: 'job', select: 'title' }],
    })
    .sort({ scheduledAt: 1 });

  const interviews = await query;

  // Candidates may only see interviews tied to their own applications.
  const visible =
    req.user.role === 'candidate'
      ? interviews.filter((iv) => iv.application?.candidate?._id?.toString() === req.user._id.toString())
      : interviews;

  res.json(visible);
});

module.exports = {
  inviteCandidateToSchedule,
  scheduleInterview,
  rescheduleInterview,
  cancelInterview,
  completeInterview,
  listInterviews,
};
