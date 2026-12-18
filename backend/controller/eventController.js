
import Event from "../models/event.js";
import Festival from "../models/festival.js";
import Registration from "../models/Registration.js";
import User from "../models/users.js";
import { inTransaction } from "../services/registrationService.js";
import {
  getEventState,
  hasMinutePrecision,
  validateEventDates
} from "../utils/festivalRules.js";
import {
  compareEventCodesDescending,
  hasWorkshopOverlapViolation
} from "../utils/eventRules.js";
import { escapeRegex } from "../utils/search.js";

const getRegistrationStats = async (eventIds) => {
  const counts = await Registration.aggregate([
    {
      $match: {
        event: { $in: eventIds },
        status: { $in: ["confirmed", "waiting"] }
      }
    },
    {
      $group: {
        _id: { event: "$event", status: "$status" },
        count: { $sum: 1 }
      }
    }
  ]);
  const byEvent = new Map();

  for (const item of counts) {
    const eventId = String(item._id.event);
    const stats = byEvent.get(eventId) || { occupancy: 0, queueSize: 0 };
    if (item._id.status === "confirmed") stats.occupancy = item.count;
    if (item._id.status === "waiting") stats.queueSize = item.count;
    byEvent.set(eventId, stats);
  }

  return byEvent;
};

// Check workshop overlap limit
const validateWorkshopLimit = async (
  organizerId,
  openingTime,
  closingTime,
  excludeEventId = null,
  session = null
) => {
  const filter = {
    organizer: organizerId,
    format: "Workshop",
    isPublished: true
  };

  if (excludeEventId) {
    filter._id = { $ne: excludeEventId };
  }

  const workshopQuery = Event.find(filter);
  if (session) workshopQuery.session(session);
  const workshops = await workshopQuery;

  const windows = [
    { start: openingTime, end: closingTime },
    ...workshops.map((event) => ({
      start: event.openingTime,
      end: event.closingTime
    }))
  ];

  return hasWorkshopOverlapViolation(windows)
    ? "An organizer can have only two overlapping published workshops."
    : null;
};

const eventOperationError = (status, message) =>
  Object.assign(new Error(message), { status });

// Create event
export const createEvent = async (req, res) => {
  try {
    const {
      eventCode,
      title,
      description,
      format,
      capacity,
      fee,
      openingTime,
      closingTime
    } = req.body;

    if (
      !eventCode ||
      !title?.trim() ||
      !description?.trim() ||
      !format ||
      capacity === undefined ||
      fee === undefined ||
      !openingTime ||
      !closingTime
    ) {
      return res.status(400).json({
        message: "All event fields are required."
      });
    }

    const code = eventCode.trim().toUpperCase();

    if (!/^[A-Z0-9]+$/.test(code)) {
      return res.status(400).json({
        message: "Event code must contain only English letters and numbers."
      });
    }

    if (!["Workshop", "Competition"].includes(format)) {
      return res.status(400).json({
        message: "Invalid event format."
      });
    }

    if (
      !Number.isInteger(Number(capacity)) ||
      Number(capacity) < 1 ||
      Number(capacity) > 22
    ) {
      return res.status(400).json({
        message: "Capacity must be a whole number from 1 to 22."
      });
    }

    if (
      !Number.isInteger(Number(fee)) ||
      Number(fee) < 0 ||
      Number(fee) > 5000
    ) {
      return res.status(400).json({
        message: "Fee must be a whole number from PKR 0 to 5000."
      });
    }

    const festival = await Festival.findOne();

    if (!festival || !festival.isConfigured) {
      return res.status(400).json({
        message: "Festival must be configured first."
      });
    }

    const dateError = validateEventDates(
      openingTime,
      closingTime,
      festival.firstDate
    );

    if (dateError) {
      return res.status(400).json({ message: dateError });
    }

    if (
      !hasMinutePrecision(new Date(openingTime)) ||
      !hasMinutePrecision(new Date(closingTime))
    ) {
      return res.status(400).json({
        message: "Event times must use minute precision."
      });
    }

    const event = await Event.create({
      eventCode: code,
      title: title.trim(),
      description: description.trim(),
      format,
      capacity,
      fee,
      openingTime,
      closingTime,
      organizer: req.user._id,
      isPublished: false
    });

    res.status(201).json({
      message: "Event created successfully.",
      event
    });
  } catch (error) {
    const duplicateCode = error.code === 11000;
    res.status(duplicateCode ? 409 : 400).json({
      message: duplicateCode
        ? "Event code already exists."
        : error.message || "Failed to create event."
    });
  }
};

// Get events with search, filters, sorting and pagination
export const getEvents = async (req, res) => {
  try {
    const festival = await Festival.findOne();

    if (!festival || !festival.isConfigured) {
      return res.status(400).json({
        message: "Festival is not configured."
      });
    }

    const {
      search = "",
      format,
      state,
      sortBy,
      order = "asc",
      page = 1
    } = req.query;

    const pageNumber = Number(page);

    if (!Number.isInteger(pageNumber) || pageNumber < 1) {
      return res.status(400).json({
        message: "Invalid page number."
      });
    }

    if (
      format &&
      !["Workshop", "Competition"].includes(format)
    ) {
      return res.status(400).json({
        message: "Invalid event format."
      });
    }

    if (
      state &&
      !["Open", "Closed", "Upcoming"].includes(state)
    ) {
      return res.status(400).json({
        message: "Invalid event state."
      });
    }

    if (
      sortBy &&
      !["fee", "closingTime"].includes(sortBy)
    ) {
      return res.status(400).json({
        message: "Invalid sorting option."
      });
    }

    if (!["asc", "desc"].includes(order)) {
      return res.status(400).json({
        message: "Invalid sorting order."
      });
    }

    const filter = { isPublished: true };

    if (format) filter.format = format;

    const events = await Event.find(filter)
      .populate("organizer", "name");
    const registrationStats = await getRegistrationStats(
      events.map((event) => event._id)
    );

    let result = events.map((event) => ({
      ...event.toObject(),
      state: getEventState(event, festival.festivalClock),
      ...(registrationStats.get(String(event._id)) || {
        occupancy: 0,
        queueSize: 0
      })
    }));

    const searchText = search.trim().toLowerCase();

    if (searchText) {
      result = result.filter((event) =>
        event.title.toLowerCase().includes(searchText)
      );
    }

    if (state) {
      result = result.filter((event) => event.state === state);
    }

    if (!sortBy) {
      const stateOrder = {
        Open: 1,
        Closed: 2,
        Upcoming: 3
      };

      result.sort((a, b) => {
        if (stateOrder[a.state] !== stateOrder[b.state]) {
          return stateOrder[a.state] - stateOrder[b.state];
        }

        const difference =
          new Date(a.closingTime) - new Date(b.closingTime);

        return difference || compareEventCodesDescending(a.eventCode, b.eventCode);
      });
    } else {
      result.sort((a, b) => {
        const difference =
          sortBy === "fee"
            ? a.fee - b.fee
            : new Date(a.closingTime) - new Date(b.closingTime);

        if (difference !== 0) {
          return order === "asc" ? difference : -difference;
        }

        return compareEventCodesDescending(a.eventCode, b.eventCode);
      });
    }

    const totalResults = result.length;
    const totalPages = Math.ceil(totalResults / 6);
    const startIndex = (pageNumber - 1) * 6;

    res.status(200).json({
      totalResults,
      currentPage: pageNumber,
      totalPages,
      events: result.slice(startIndex, startIndex + 6)
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to get events.",
      error: error.message
    });
  }
};

// Get event by code
export const getEventByCode = async (req, res) => {
  try {
    const festival = await Festival.findOne();

    if (!festival || !festival.isConfigured) {
      return res.status(400).json({
        message: "Festival is not configured."
      });
    }

    const event = await Event.findOne({
      eventCode: req.params.code.toUpperCase(),
      isPublished: true
    }).populate("organizer", "name");

    if (!event) {
      return res.status(404).json({
        message: "Event not found."
      });
    }

    const registrationStats = await getRegistrationStats([event._id]);
    const stats = registrationStats.get(String(event._id)) || {
      occupancy: 0,
      queueSize: 0
    };

    res.status(200).json({
      event,
      state: getEventState(event, festival.festivalClock),
      ...stats,
      vacancies: Math.max(0, event.capacity - stats.occupancy)
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to get event details.",
      error: error.message
    });
  }
};

// Get organizer's events
export const getMyEvents = async (req, res) => {
  try {
    const festival = await Festival.findOne();

    if (!festival || !festival.isConfigured) {
      return res.status(400).json({
        message: "Festival is not configured."
      });
    }

    const filter = {
      organizer: req.user._id
    };

    if (req.query.search?.trim()) {
      const search = escapeRegex(req.query.search.trim());
      filter.$or = [
        { title: { $regex: search, $options: "i" } },
        { eventCode: { $regex: search, $options: "i" } }
      ];
    }

    const events = await Event.find(filter);

    const result = events.map((event) => ({
      ...event.toObject(),
      state: event.isPublished
        ? getEventState(event, festival.festivalClock)
        : "Draft"
    }));

    res.status(200).json({
      count: result.length,
      events: result
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to get your events.",
      error: error.message
    });
  }
};

// Get all events for the administrator, including drafts
export const getAllEventsForAdmin = async (req, res) => {
  try {
    const festival = await Festival.findOne();

    const events = await Event.find()
      .populate("organizer", "name email");

    const result = events.map((event) => ({
      ...event.toObject(),
      state: event.isPublished && festival?.isConfigured
        ? getEventState(event, festival.festivalClock)
        : "Draft"
    }));

    res.status(200).json({
      count: result.length,
      events: result
    });
  } catch (error) {
    res.status(500).json({
      message: "Failed to get all events.",
      error: error.message
    });
  }
};

// Update event
export const updateEvent = async (req, res) => {
  try {
    const event = await inTransaction(async (session) => {
      const currentEvent = await Event.findById(req.params.id).session(session);
      if (!currentEvent) throw eventOperationError(404, "Event not found.");
      if (
        req.user.role !== "admin" &&
        currentEvent.organizer.toString() !== req.user._id.toString()
      ) {
        throw eventOperationError(403, "You can only edit your own events.");
      }

      const festival = await Festival.findOne().session(session);
      if (!festival || !festival.isConfigured) {
        throw eventOperationError(400, "Festival is not configured.");
      }

      const allowedFields =
        currentEvent.isPublished &&
        festival.festivalClock >= currentEvent.openingTime
          ? ["title", "description"]
          : [
              "title",
              "description",
              "format",
              "capacity",
              "fee",
              "openingTime",
              "closingTime"
            ];
      const disallowedFields = Object.keys(req.body).filter(
        (field) => !allowedFields.includes(field)
      );
      if (disallowedFields.length > 0) {
        throw eventOperationError(
          400,
          disallowedFields.includes("eventCode")
            ? "Event code cannot be changed."
            : `These event fields cannot be changed: ${disallowedFields.join(", ")}.`
        );
      }

      const updatedValues = {};
      allowedFields.forEach((field) => {
        if (req.body[field] !== undefined) updatedValues[field] = req.body[field];
      });

      const openingTime = updatedValues.openingTime || currentEvent.openingTime;
      const closingTime = updatedValues.closingTime || currentEvent.closingTime;
      const dateError = validateEventDates(
        openingTime,
        closingTime,
        festival.firstDate
      );
      if (dateError) throw eventOperationError(400, dateError);

      if (
        !hasMinutePrecision(new Date(openingTime)) ||
        !hasMinutePrecision(new Date(closingTime))
      ) {
        throw eventOperationError(400, "Event times must use minute precision.");
      }
      if (
        updatedValues.format &&
        !["Workshop", "Competition"].includes(updatedValues.format)
      ) {
        throw eventOperationError(400, "Invalid event format.");
      }
      if (
        updatedValues.capacity !== undefined &&
        (!Number.isInteger(Number(updatedValues.capacity)) ||
          Number(updatedValues.capacity) < 1 ||
          Number(updatedValues.capacity) > 22)
      ) {
        throw eventOperationError(400, "Capacity must be a whole number from 1 to 22.");
      }
      if (
        updatedValues.fee !== undefined &&
        (!Number.isInteger(Number(updatedValues.fee)) ||
          Number(updatedValues.fee) < 0 ||
          Number(updatedValues.fee) > 5000)
      ) {
        throw eventOperationError(400, "Fee must be a whole number from PKR 0 to 5000.");
      }

      const candidateFormat = updatedValues.format || currentEvent.format;
      if (
        currentEvent.isPublished &&
        (currentEvent.format === "Workshop" || candidateFormat === "Workshop")
      ) {
        await User.updateOne(
          { _id: currentEvent.organizer },
          { $inc: { publicationRevision: 1 } },
          { session }
        );
        if (candidateFormat === "Workshop") {
          const overlapError = await validateWorkshopLimit(
            currentEvent.organizer,
            openingTime,
            closingTime,
            currentEvent._id,
            session
          );
          if (overlapError) throw eventOperationError(400, overlapError);
        }
      }

      Object.assign(currentEvent, updatedValues);
      await currentEvent.save({ session });
      return currentEvent;
    });

    res.status(200).json({
      message: "Event updated successfully.",
      event
    });
  } catch (error) {
    res.status(error.status || 400).json({
      message: error.message || "Failed to update event."
    });
  }
};

// Publish event
export const publishEvent = async (req, res) => {
  try {
    const event = await inTransaction(async (session) => {
      const currentEvent = await Event.findById(req.params.id).session(session);
      if (!currentEvent) throw eventOperationError(404, "Event not found.");
      if (
        req.user.role !== "admin" &&
        currentEvent.organizer.toString() !== req.user._id.toString()
      ) {
        throw eventOperationError(403, "You can only publish your own events.");
      }

      const festival = await Festival.findOne().session(session);
      if (!festival || !festival.isConfigured) {
        throw eventOperationError(400, "Festival is not configured.");
      }
      if (currentEvent.isPublished) {
        throw eventOperationError(400, "Event is already published.");
      }
      if (festival.festivalClock >= currentEvent.openingTime) {
        throw eventOperationError(400, "Event cannot be published after opening time.");
      }

      const dateError = validateEventDates(
        currentEvent.openingTime,
        currentEvent.closingTime,
        festival.firstDate
      );
      if (dateError) throw eventOperationError(400, dateError);
      if (
        !hasMinutePrecision(new Date(currentEvent.openingTime)) ||
        !hasMinutePrecision(new Date(currentEvent.closingTime))
      ) {
        throw eventOperationError(400, "Event times must use minute precision.");
      }

      if (currentEvent.format === "Workshop") {
        await User.updateOne(
          { _id: currentEvent.organizer },
          { $inc: { publicationRevision: 1 } },
          { session }
        );
        const overlapError = await validateWorkshopLimit(
          currentEvent.organizer,
          currentEvent.openingTime,
          currentEvent.closingTime,
          null,
          session
        );
        if (overlapError) throw eventOperationError(400, overlapError);
      }

      currentEvent.isPublished = true;
      await currentEvent.save({ session });

      if (!festival.datesLocked) {
        festival.datesLocked = true;
        await festival.save({ session });
      }
      return currentEvent;
    });

    res.status(200).json({
      message: "Event published successfully.",
      event
    });
  } catch (error) {
    res.status(error.status || 400).json({
      message: error.message || "Failed to publish event."
    });
  }
};

// Unpublish event
export const unpublishEvent = async (req, res) => {
  try {
    const event = await inTransaction(async (session) => {
      const currentEvent = await Event.findById(req.params.id).session(session);
      if (!currentEvent) throw eventOperationError(404, "Event not found.");
      if (
        req.user.role !== "admin" &&
        currentEvent.organizer.toString() !== req.user._id.toString()
      ) {
        throw eventOperationError(403, "You can only unpublish your own events.");
      }

      const festival = await Festival.findOne().session(session);
      if (!festival || !festival.isConfigured) {
        throw eventOperationError(400, "Festival is not configured.");
      }
      if (!currentEvent.isPublished) {
        throw eventOperationError(400, "Event is already unpublished.");
      }
      if (festival.festivalClock >= currentEvent.openingTime) {
        throw eventOperationError(400, "Event cannot be unpublished after opening time.");
      }

      if (currentEvent.format === "Workshop") {
        await User.updateOne(
          { _id: currentEvent.organizer },
          { $inc: { publicationRevision: 1 } },
          { session }
        );
      }
      currentEvent.isPublished = false;
      await currentEvent.save({ session });
      return currentEvent;
    });

    res.status(200).json({
      message: "Event unpublished successfully.",
      event
    });
  } catch (error) {
    res.status(error.status || 400).json({
      message: error.message || "Failed to unpublish event."
    });
  }
};
