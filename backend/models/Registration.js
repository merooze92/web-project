import mongoose from "mongoose";

const registrationSchema = new mongoose.Schema(
  {
    participant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true
    },
    registrationType: {
      type: String,
      enum: ["Workshop", "Competition"],
      required: true
    },
    teamName: {
      type: String,
      trim: true
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team"
    },
    captain: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    },
    members: [{
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
      },
      division: {
        type: String,
        enum: ["A", "B", "C"],
        required: true
      }
    }],
    divisionAtSubmission: {
      type: String,
      enum: ["A", "B", "C"],
      required: true
    },
    divisionRank: {
      type: Number,
      enum: [0, 1, 2],
      required: true
    },
    status: {
      type: String,
      enum: ["confirmed", "waiting", "withdrawn", "expired", "legacy"],
      required: true,
      default: "confirmed"
    },
    submittedAt: {
      type: Date,
      required: true,
      default: Date.now
    },
    confirmedAt: {
      type: Date,
      default: null
    },
    withdrawalReason: {
      type: String,
      trim: true,
      default: ""
    }
  },
  { timestamps: true }
);

registrationSchema.index(
  { event: 1, "members.user": 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ["confirmed", "waiting"] }
    }
  }
);
registrationSchema.index(
  { event: 1, status: 1, submittedAt: 1, _id: 1 }
);
registrationSchema.index(
  { participant: 1, submittedAt: -1 }
);

const Registration = mongoose.model(
  "Registration",
  registrationSchema
);

export default Registration;