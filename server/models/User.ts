import mongoose, { Schema, type Document } from 'mongoose';

export interface IUserDocument extends Document {
  fullName: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  saveSearchHistory: boolean;
  createdAt: Date;
}

const UserSchema = new Schema<IUserDocument>(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    passwordSalt: {
      type: String,
      required: true,
    },
    saveSearchHistory: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
  },
);

export const UserModel =
  mongoose.models.User || mongoose.model<IUserDocument>('User', UserSchema);
