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

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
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

      heroImageUrl: {
        type: String,
        default: "",
      },

      primaryColor: {
        type: String,
        default: "#5cc489",
      },

      secondaryColor: {
        type: String,
        default: "#101827",
      },

      tagline: {
        type: String,
        default: "Global Hockey Intelligence Platform",
      },

      website: {
        type: String,
        default: "",
        trim: true,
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

      allowProspectEnrichment: {
        type: Boolean,
        default: true,
      },

      allowAIReports: {
        type: Boolean,
        default: false,
      },

      allowExports: {
        type: Boolean,
        default: true,
      },

      allowAPI: {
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

export default function getWorkspaceModel(connection) {
  return (
    connection.models.Workspace ||
    connection.model("Workspace", workspaceSchema)
  );
}