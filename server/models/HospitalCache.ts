import mongoose, { Schema, type Document } from 'mongoose';

export interface IHospitalCacheDocument extends Document {
  hospitalId: string;
  externalId: string;
  sourceProvider: 'OpenStreetMap' | 'Google Places';
  name: string;
  imageUrl: string | null;
  primarySpecialty: string;
  address: string;
  phone: string | null;
  website: string | null;
  departments: string[];
  facilities: string[];
  rating: number | null;
  reviewCount: number | null;
  emergencyServices: 'available' | 'limited' | 'unverified';
  openingHours: string | null;
  appointmentInfo: string;
  operator: string | null;
  beds: number | null;
  fetchedAt: Date;
}

const HospitalCacheSchema = new Schema<IHospitalCacheDocument>(
  {
    hospitalId: { type: String, required: true, unique: true, index: true },
    externalId: { type: String, required: true },
    sourceProvider: {
      type: String,
      enum: ['OpenStreetMap', 'Google Places'],
      required: true,
    },
    name: { type: String, required: true, trim: true },
    imageUrl: { type: String, default: null },
    primarySpecialty: { type: String, default: 'General Hospital' },
    address: { type: String, required: true },
    phone: { type: String, default: null },
    website: { type: String, default: null },
    departments: { type: [String], default: [] },
    facilities: { type: [String], default: [] },
    rating: { type: Number, default: null },
    reviewCount: { type: Number, default: null },
    emergencyServices: {
      type: String,
      enum: ['available', 'limited', 'unverified'],
      default: 'unverified',
    },
    openingHours: { type: String, default: null },
    appointmentInfo: { type: String, required: true },
    operator: { type: String, default: null },
    beds: { type: Number, default: null },
    fetchedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: false,
  },
);

export const HospitalCacheModel =
  mongoose.models.HospitalCache ||
  mongoose.model<IHospitalCacheDocument>('HospitalCache', HospitalCacheSchema);
