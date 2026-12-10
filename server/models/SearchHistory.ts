import mongoose, { Schema, type Document } from 'mongoose';

export interface ISearchHistoryDocument extends Document {
  userId: string;
  concernSummary: string;
  medicalSpecialty: string;
  hospitalDepartment: string;
  locationLabel: string;
  radiusKm: number;
  resultCount: number;
  createdAt: Date;
}

/**
 * Privacy-conscious search history schema:
 * Stores only high-level location label and specialty summary (never precise GPS coordinates).
 */
const SearchHistorySchema = new Schema<ISearchHistoryDocument>(
  {
    userId: { type: String, required: true, index: true },
    concernSummary: { type: String, required: true, maxlength: 300 },
    medicalSpecialty: { type: String, required: true, maxlength: 120 },
    hospitalDepartment: { type: String, required: true, maxlength: 120 },
    locationLabel: { type: String, required: true, maxlength: 200 },
    radiusKm: { type: Number, required: true, default: 15 },
    resultCount: { type: Number, required: true, default: 0 },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

export const SearchHistoryModel =
  mongoose.models.SearchHistory ||
  mongoose.model<ISearchHistoryDocument>('SearchHistory', SearchHistorySchema);
