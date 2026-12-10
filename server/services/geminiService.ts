import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { HealthAnalysisResult, UrgencyLevel } from '../../src/types/healthcare';
import { detectEmergencySymptoms } from '../../src/utils/triage';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Please add it in Settings > Secrets or your local .env file.',
    );
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const VALID_URGENCY: UrgencyLevel[] = ['routine', 'prompt', 'urgent', 'emergency'];

export async function analyzeHealthConcern(
  healthQuery: string,
): Promise<HealthAnalysisResult> {
  const emergencyCheck = detectEmergencySymptoms(healthQuery);
  const ai = getGeminiClient();

  const systemInstruction = [
    'You are a clinical intake triage assistant for a hospital recommendation portal.',
    'Analyze the user description of symptoms, disease, or health concern and map it to the most appropriate medical specialty and hospital department.',
    'STRICT RULES:',
    '1. NEVER claim to provide a confirmed medical diagnosis or prescribe treatments/medications.',
    '2. NEVER generate, mention, or invent hospital names, clinic names, doctor names, addresses, or phone numbers.',
    '3. Keep concernSummary concise (1-2 clear sentences summarizing what the user reported).',
    '4. Use standard medical specialty names (e.g., Orthopedics, Cardiology, Dermatology, Neurology, Pulmonology, Gastroenterology, Ophthalmology, ENT / Otolaryngology, Gynecology & Obstetrics, Urology, Pediatrics, Internal Medicine, General Surgery, Oncology, Psychiatry).',
    '5. Set urgencyLevel to "emergency" if symptoms suggest immediate life-threatening risk (severe chest pain, breathing distress, stroke signs, uncontrolled bleeding, unconsciousness, anaphylaxis), "urgent" for same-day evaluation, "prompt" for appointment within 1-3 days, or "routine" for standard outpatient consultation.',
    '6. List 2 to 4 relevant hospital facilities/capabilities to look for (e.g., "Diagnostic Imaging (X-Ray / MRI)", "Cardiac Care Unit", "24/7 Emergency Department", "Outpatient Consultation").',
  ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Patient health concern description:\n"""${healthQuery.trim()}"""`,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          concernSummary: {
            type: Type.STRING,
            description: 'Short 1-2 sentence neutral summary of the described health concern.',
          },
          medicalSpecialty: {
            type: Type.STRING,
            description: 'Primary medical specialty best suited to evaluate this concern.',
          },
          hospitalDepartment: {
            type: Type.STRING,
            description: 'Corresponding hospital department name.',
          },
          secondarySpecialties: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Up to 2 secondary or related medical specialties.',
          },
          urgencyLevel: {
            type: Type.STRING,
            description: 'One of: routine, prompt, urgent, emergency.',
          },
          urgencyGuidance: {
            type: Type.STRING,
            description: 'Brief non-diagnostic guidance on how soon to seek medical evaluation.',
          },
          recommendedFacilities: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Relevant hospital facilities or clinical capabilities to prioritize.',
          },
        },
        required: [
          'concernSummary',
          'medicalSpecialty',
          'hospitalDepartment',
          'secondarySpecialties',
          'urgencyLevel',
          'urgencyGuidance',
          'recommendedFacilities',
        ],
      },
    },
  });

  const rawText = response.text?.trim();
  if (!rawText) {
    throw new Error('The AI analysis service returned an empty response. Please try again.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new Error('Unable to parse AI health analysis response. Please try again.');
  }

  const parsedUrgency = String(parsed.urgencyLevel || 'routine').toLowerCase() as UrgencyLevel;
  let urgencyLevel: UrgencyLevel = VALID_URGENCY.includes(parsedUrgency)
    ? parsedUrgency
    : 'routine';

  if (emergencyCheck.isEmergency) {
    urgencyLevel = 'emergency';
  }

  const secondarySpecialties = Array.isArray(parsed.secondarySpecialties)
    ? parsed.secondarySpecialties
        .map((item) => String(item).trim())
        .filter(Boolean)
        .slice(0, 3)
    : [];

  const recommendedFacilities = Array.isArray(parsed.recommendedFacilities)
    ? parsed.recommendedFacilities
        .map((item) => String(item).trim())
        .filter(Boolean)
        .slice(0, 5)
    : [];

  return {
    concernSummary: String(parsed.concernSummary || 'Health concern submitted for specialty routing.').trim(),
    medicalSpecialty: String(parsed.medicalSpecialty || 'General Medicine').trim(),
    hospitalDepartment: String(parsed.hospitalDepartment || 'Department of General Medicine').trim(),
    secondarySpecialties,
    urgencyLevel,
    urgencyGuidance: emergencyCheck.isEmergency
      ? emergencyCheck.guidance
      : String(
          parsed.urgencyGuidance ||
            'Schedule an evaluation with a licensed physician in the recommended department.',
        ).trim(),
    recommendedFacilities,
    disclaimer:
      'This summary is generated to help identify a relevant medical specialty and hospital department. It is not a medical diagnosis and does not replace consultation with a licensed healthcare professional.',
    isEmergency: emergencyCheck.isEmergency || urgencyLevel === 'emergency',
  };
}
