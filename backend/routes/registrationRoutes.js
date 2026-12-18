import express from "express";

import {
  registerForEvent,
  getMyRegistrations,
  getEventRegistrationStatus,
  createCompetitionTeam,
  getMyTeams,
  inviteMember,
  acceptInvitation,
  declineInvitation,
  revokeTeamInvitation,
  getMyInvitations,
  teamMembershipAction,
  withdrawRegistration,
  inspectOrganizerEvent,
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead
} from "../controller/registrationControllerV2.js";

import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

const router = express.Router();

// Register for an event
router.post(
  "/",
  authMiddleware,
  roleMiddleware("participant"),
  registerForEvent
);

// Get my registrations
router.get(
  "/my-registrations",
  authMiddleware,
  roleMiddleware("participant"),
  getMyRegistrations
);

router.get(
  "/events/:eventId/status",
  authMiddleware,
  roleMiddleware("participant"),
  getEventRegistrationStatus
);

router.post(
  "/teams",
  authMiddleware,
  roleMiddleware("participant"),
  createCompetitionTeam
);

router.get(
  "/teams",
  authMiddleware,
  roleMiddleware("participant"),
  getMyTeams
);

router.post(
  "/teams/:teamId/invitations",
  authMiddleware,
  roleMiddleware("participant"),
  inviteMember
);

router.put(
  "/invitations/:invitationId/accept",
  authMiddleware,
  roleMiddleware("participant"),
  acceptInvitation
);

router.put(
  "/invitations/:invitationId/decline",
  authMiddleware,
  roleMiddleware("participant"),
  declineInvitation
);

router.put(
  "/invitations/:invitationId/revoke",
  authMiddleware,
  roleMiddleware("participant"),
  revokeTeamInvitation
);

router.get(
  "/invitations",
  authMiddleware,
  roleMiddleware("participant"),
  getMyInvitations
);

router.put(
  "/teams/:teamId/:action",
  authMiddleware,
  roleMiddleware("participant"),
  teamMembershipAction
);

router.put(
  "/:entryId/withdraw",
  authMiddleware,
  roleMiddleware("participant", "organizer", "admin"),
  withdrawRegistration
);

router.get(
  "/organizer/events/:eventId/claims",
  authMiddleware,
  roleMiddleware("organizer", "admin"),
  inspectOrganizerEvent
);

router.get(
  "/notifications",
  authMiddleware,
  roleMiddleware("participant"),
  getNotifications
);

router.put(
  "/notifications/read-all",
  authMiddleware,
  roleMiddleware("participant"),
  markAllNotificationsRead
);

router.put(
  "/notifications/:notificationId/read",
  authMiddleware,
  roleMiddleware("participant"),
  markNotificationRead
);

export default router;