# AI Hospital Recommendation System (CareRoute)

A full-stack healthcare portal built with React, React Router, Node.js, Express, MongoDB (Mongoose), and the Google Gemini API. Users describe their symptoms or health concerns, select any preferred location (manually, via autocomplete, or via optional one-time browser geolocation), receive non-diagnostic AI specialty and department guidance, and browse ranked nearby hospitals retrieved from real hospital directories.

## Key Features

- **Protected Authentication Flow**: Opens on the Sign In screen, supports account creation with full validation, show/hide password toggles, forgot-password flow, and Logout via React Router `ProtectedRoute`.
- **Server-Side Gemini AI Analysis**: Identifies a concise health concern summary, recommended medical specialty, hospital department, relevant facilities, and urgency level without making medical diagnoses or inventing hospital names.
- **Instant Emergency Warning**: Immediately alerts users to contact emergency services if red-flag symptoms (severe chest pain, difficulty breathing, stroke signs, uncontrolled bleeding) are entered.
- **Flexible Location Selection (No Map)**: Supports autocomplete search, structured manual entry (Country, State, City, Area, optional PIN code), and optional consent-based "Use My Current Location".
- **Real Nearby Hospital Retrieval**: Queries verified nearby hospitals via OpenStreetMap (Nominatim & Overpass API) out of the box, with automatic support for Google Places API (New) when `GOOGLE_PLACES_API_KEY` is configured.
- **Dedicated Hospital Details View**: Displays complete plain-text address, contact number, departments, facilities, emergency status, appointment info, and distance without a map.

## Local Setup & Installation

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your keys:
   ```bash
   cp .env.example .env
   ```
   - `GEMINI_API_KEY` *(Required for AI specialty analysis)*: Your Google Gemini API key from Google AI Studio. Kept strictly on the backend server.
   - `MONGODB_URI` *(Optional)*: Your MongoDB Atlas or local MongoDB connection string (e.g., `mongodb://127.0.0.1:27017/ai_hospital_recommender`). When left blank, the server runs with an in-memory prototype store and includes a demo test account (`demo@careroute.health` / `CareRoute2026`).
   - `GOOGLE_PLACES_API_KEY` *(Optional)*: A Google Cloud API key with **Places API (New)** enabled. When omitted, the backend automatically uses OpenStreetMap Overpass & Nominatim to retrieve real nearby hospitals without requiring an additional key.

3. **Run the development server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

4. **Build for production**
   ```bash
   npm run build
   npm start
   ```

5. **Run unit tests**
   ```bash
   npx --yes tsx --test src/utils/triage.test.ts
   ```
