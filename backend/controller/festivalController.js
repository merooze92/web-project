
import mongoose from "mongoose";
import Festival from "../models/festival.js";
import Event from "../models/event.js";
import {
  getEventWindowEnd,
  getFestivalEnd,
  getFestivalStart,
  getPakistanDate,
  hasMinutePrecision
} from "../utils/festivalRules.js";
import {
  inTransaction,
  processClockAdvance,
  RegistrationError
} from "../services/registrationService.js";

// Validate festival calendar
const validateFestivalCalendar = async (
  firstDate,
  festivalClock,
  session = null
) => {
  const firstDayStart = getFestivalStart(firstDate);
  const festivalEnd = getFestivalEnd(firstDayStart);
  const eventWindowEnd = getEventWindowEnd(firstDayStart);

  if (festivalClock >= festivalEnd) {
    return "Festival clock must remain within the three festival days.";
  }

  const eventQuery = Event.find();
  if (session) eventQuery.session(session);
  const events = await eventQuery;

  for (const event of events) {
    const opening = new Date(event.openingTime);
    const closing = new Date(event.closingTime);

    if (
      opening < firstDayStart ||
      closing >= eventWindowEnd ||
      closing <= opening
    ) {
      return "Festival dates cannot be changed because an event falls outside the first festival day.";
    }
  }

  return null;
};

// Get festival details
export const getFestival = async (req, res) => {
  try {
    const festival = await Festival.findOne();

    if (!festival) {
      return res.status(404).json({
        message: "Festival has not been configured yet."
      });
    }

    res.status(200).json(festival);

  } catch (error) {
    res.status(500).json({
      message: "Failed to get festival details.",
      error: error.message
    });
  }
};

// Configure festival
export const configureFestival = async (req, res) => {
  try {
    const { title, firstDate, festivalClock } = req.body;

    if (typeof title !== "string" || !title.trim() || !firstDate || !festivalClock) {
      return res.status(400).json({
        message: "Title, first date and festival clock are required."
      });
    }

    const parsedFirstDate = new Date(firstDate);
    const parsedClock = new Date(festivalClock);

    if (
      Number.isNaN(parsedFirstDate.getTime()) ||
      Number.isNaN(parsedClock.getTime())
    ) {
      return res.status(400).json({
        message: "Please provide valid dates."
      });
    }

    if (
      !hasMinutePrecision(parsedFirstDate) ||
      !hasMinutePrecision(parsedClock)
    ) {
      return res.status(400).json({
        message: "Dates and times must use minute precision."
      });
    }

    const updatedFestival = await inTransaction(async (session) => {
      const festival = await Festival.findOne().session(session);
      if (festival?.datesLocked) {
        const existingDate = getPakistanDate(festival.firstDate);
        const requestedDate = getPakistanDate(parsedFirstDate);
        if (existingDate !== requestedDate) {
          throw new RegistrationError(
            400,
            "Festival dates are locked after the first event publication."
          );
        }
      }

      if (festival && parsedClock < festival.festivalClock) {
        throw new RegistrationError(400, "Festival clock cannot move backwards.");
      }
      if (festival && parsedClock > festival.festivalClock) {
        throw new RegistrationError(
          400,
          "Use Advance Clock to move festival time forward."
        );
      }

      const validationError = await validateFestivalCalendar(
        parsedFirstDate,
        parsedClock,
        session
      );
      if (validationError) throw new RegistrationError(400, validationError);

      const update = {
        title: title.trim(),
        firstDate: parsedFirstDate,
        festivalClock: parsedClock,
        isConfigured: true,
        configuredBy: req.user._id
      };
      if (festival) {
        festival.set(update);
        await festival.save({ session });
        return festival;
      }
      const [createdFestival] = await Festival.create([update], { session });
      return createdFestival;
    });

    res.status(200).json({
      message: "Festival configured successfully.",
      festival: updatedFestival
    });

  } catch (error) {
    res.status(error.status || 500).json({
      message: error.message || "Failed to configure festival."
    });
  }
};

// Advance festival clock
export const advanceClock = async (req, res) => {
  try {
    const { newTime } = req.body;

    if (!newTime) {
      return res.status(400).json({
        message: "New festival time is required."
      });
    }

    const parsedTime = new Date(newTime);

    if (Number.isNaN(parsedTime.getTime())) {
      return res.status(400).json({
        message: "Please provide a valid date and time."
      });
    }

    if (!hasMinutePrecision(parsedTime)) {
      return res.status(400).json({
        message: "Festival clock must use minute precision."
      });
    }

    const session = await mongoose.startSession();
    let updatedClock;

    try {
      await session.withTransaction(async () => {
        const festival = await Festival.findOne().session(session);

        if (!festival || !festival.isConfigured) {
          throw new RegistrationError(
            400,
            "Configure the festival before advancing its clock."
          );
        }

        if (parsedTime <= festival.festivalClock) {
          throw new RegistrationError(
            400,
            "New festival time must be later than the current time."
          );
        }

        const festivalEnd = getFestivalEnd(getFestivalStart(festival.firstDate));
        if (parsedTime >= festivalEnd) {
          throw new RegistrationError(
            400,
            "Festival clock cannot go beyond the three festival days."
          );
        }

        await processClockAdvance(festival.festivalClock, parsedTime, session);
        festival.festivalClock = parsedTime;
        await festival.save({ session });
        updatedClock = festival.festivalClock;
      });
    } finally {
      await session.endSession();
    }

    res.status(200).json({
      message: "Festival clock advanced successfully.",
      festivalClock: updatedClock
    });

  } catch (error) {
    res.status(error.status || 500).json({
      message: error.message || "Failed to advance festival clock."
    });
  }
};


