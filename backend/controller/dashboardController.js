import User from "../models/users.js";
import Event from "../models/event.js";
import Festival from "../models/festival.js";

// Participant Dashboard
export const getParticipantDashboard = async (req, res) => {
  try {
    const festival = await Festival.findOne();

    if (!festival || !festival.isConfigured) {
      return res.status(400).json({
        message: "Festival is not configured."
      });
    }

    const events = await Event.find({
      isPublished: true
    })
      .populate("organizer", "name")
      .sort({ closingTime: 1 });

    const openEvents = events.filter(
      (event) =>
        festival.festivalClock >= event.openingTime &&
        festival.festivalClock < event.closingTime
    );

    const participant = await User.findById(req.user._id)
      .select("-password");

    res.status(200).json({
      participant,
      festivalClock: festival.festivalClock,
      openEvents
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to load participant dashboard.",
      error: error.message
    });
  }
};

// Organizer Dashboard
export const getOrganizerDashboard = async (req, res) => {
  try {
    const festival = await Festival.findOne();

    if (!festival || !festival.isConfigured) {
      return res.status(400).json({
        message: "Festival is not configured."
      });
    }

    const events = await Event.find({
      organizer: req.user._id
    });

    const counts = {
      total: events.length,
      drafts: 0,
      upcoming: 0,
      open: 0,
      closed: 0
    };

    events.forEach((event) => {
      if (!event.isPublished) {
        counts.drafts++;
      } else if (festival.festivalClock < event.openingTime) {
        counts.upcoming++;
      } else if (festival.festivalClock < event.closingTime) {
        counts.open++;
      } else {
        counts.closed++;
      }
    });

    res.status(200).json({
      organizer: {
        name: req.user.name,
        email: req.user.email
      },
      festivalClock: festival.festivalClock,
      counts
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to load organizer dashboard.",
      error: error.message
    });
  }
};

// Admin Dashboard
export const getAdminDashboard = async (req, res) => {
  try {
    const festival = await Festival.findOne();

    const users = await User.find().select("-password");

    const events = await Event.find();

    const userCounts = {
      participants: 0,
      organizers: 0,
      admins: 0,
      judges: 0,
      total: users.length
    };

    users.forEach((user) => {
      if (user.role === "participant") userCounts.participants++;
      if (user.role === "organizer") userCounts.organizers++;
      if (user.role === "admin") userCounts.admins++;
      if (user.role === "judge") userCounts.judges++;
    });

    const eventCounts = {
      published: 0,
      drafts: 0,
      upcoming: 0,
      open: 0,
      closed: 0
    };

    events.forEach((event) => {
      if (!event.isPublished) {
        eventCounts.drafts++;
        return;
      }

      eventCounts.published++;

      if (!festival?.isConfigured) return;

      if (festival.festivalClock < event.openingTime) {
        eventCounts.upcoming++;
      } else if (festival.festivalClock < event.closingTime) {
        eventCounts.open++;
      } else {
        eventCounts.closed++;
      }
    });

    res.status(200).json({
      festival,
      userCounts,
      eventCounts
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to load admin dashboard.",
      error: error.message
    });
  }
};