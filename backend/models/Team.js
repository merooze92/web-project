import mongoose from "mongoose";

const teamSchema = new mongoose.Schema(
  {
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    captain: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    members: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }],
    locked: {
      type: Boolean,
      default: false
    }
  },
  { timestamps: true }
);

teamSchema.index({ event: 1, members: 1 }, { unique: true });

const Team = mongoose.model("Team", teamSchema);

export default Team;
