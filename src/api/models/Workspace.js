import mongoose from "mongoose";

const workspaceMemberSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    role: {
      type: String,
      enum: ["OWNER", "ADMIN", "SCOUT", "VIEWER", "MEDIA"],
      default: "SCOUT",
    },

    status: {
      type: String,
      enum: ["ACTIVE", "INVITED", "SUSPENDED"],
      default: "ACTIVE",
    },

    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    _id: false,
  },
);

const workspaceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    plan: {
      type: String,
      enum: ["FREE", "SCOUT", "PRO", "TEAM", "ENTERPRISE"],
      default: "FREE",
    },

    workspaceType: {
      type: String,
      enum: ["SCOUT", "TEAM", "PLAYER", "FAMILY", "MEDIA", "FAN"],
      default: "SCOUT",
    },

    members: {
      type: [workspaceMemberSchema],
      default: [],
    },

    branding: {
      logoUrl: {
        type: String,
        default: "",
      },

      primaryColor: {
        type: String,
        default: "#5cc489",
      },

      tagline: {
        type: String,
        default: "Global Hockey Intelligence Platform",
      },
    },

    settings: {
      allowSharedWatchlists: {
        type: Boolean,
        default: true,
      },

      allowCardExports: {
        type: Boolean,
        default: true,
      },

      allowMediaUploads: {
        type: Boolean,
        default: false,
      },
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

const Workspace = mongoose.model("Workspace", workspaceSchema);

export default Workspace;