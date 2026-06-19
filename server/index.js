import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import Anthropic from '@anthropic-ai/sdk';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import fs from 'fs';

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;

app.use(cors());
app.use(express.json());

// Load facilities dataset
const facilitiesPath = `${__dirname}/../data/facilities.json`;
let facilities = [];

try {
  facilities = JSON.parse(fs.readFileSync(facilitiesPath, 'utf-8'));
} catch (e) {
  console.error('Failed to load facilities.json:', e.message);
}

// Risk scoring rules
const riskScores = {
  heavy_bleeding: 50,
  severe_abdominal_pain: 45,
  convulsions: 60,
  baby_not_moving: 45,
  premature_labor: 40,
  water_broke: 20,
  high_fever: 25,
  frequent_contractions: 30
};

// Symptom to facility requirements
const symptomRequirements = {
  heavy_bleeding: ['has_blood_bank', 'has_maternity_theatre'],
  convulsions: ['has_maternity_theatre'],
  baby_not_moving: ['has_maternity_theatre'],
  premature_labor: ['has_nicu', 'has_maternity_theatre'],
  water_broke: ['has_maternity_theatre'],
  severe_abdominal_pain: ['has_maternity_theatre'],
  high_fever: ['has_maternity_theatre'],
  frequent_contractions: ['has_maternity_theatre']
};

const capabilityLabels = {
  has_blood_bank: 'Blood Bank',
  has_maternity_theatre: 'Maternity Theatre',
  has_nicu: 'NICU'
};

const symptomTerms = {
  heavy_bleeding: [
    'heavy bleeding', 'bleeding', 'blood', 'damu', 'natokwa damu', 'kutokwa damu',
    'bleed', 'spotting a lot'
  ],
  severe_abdominal_pain: [
    'severe pain', 'abdominal pain', 'stomach pain', 'maumivu', 'tumbo', 'uchungu mkali',
    'pain is too much'
  ],
  convulsions: [
    'convulsion', 'convulsions', 'fit', 'fits', 'seizure', 'seizures', 'degedege',
    'kifafa', 'shaking'
  ],
  baby_not_moving: [
    'baby not moving', 'not moving', 'stopped moving', 'movement', 'mtoto hasongi',
    'mtoto hajacheza', 'hajamove', 'baby hajamove'
  ],
  premature_labor: [
    'premature', 'early labor', 'preterm', 'before time', 'seven months', 'eight months',
    'mapema', 'uchungu mapema'
  ],
  water_broke: [
    'water broke', 'waters broke', 'maji imevunjika', 'maji yametoka', 'maji yangu',
    'fluid leaking', 'leaking water'
  ],
  high_fever: [
    'fever', 'high fever', 'homa', 'homa kali', 'hot body', 'temperature'
  ],
  frequent_contractions: [
    'contractions', 'frequent contractions', 'labor pains', 'uchungu', 'cramps',
    'tightening'
  ]
};

function unique(items) {
  return [...new Set(items.filter(Boolean))];
}

function fallbackExtractSymptoms(transcript = '') {
  const text = transcript.toLowerCase();
  const symptoms = [];
  const keyTerms = [];

  Object.entries(symptomTerms).forEach(([symptom, terms]) => {
    const match = terms.find(term => text.includes(term));
    if (match) {
      symptoms.push(symptom);
      keyTerms.push(match);
    }
  });

  if (/help me|nisaidie|saidieni|emergency|haraka|panic/.test(text)) {
    keyTerms.push('panic mode');
    if (!symptoms.includes('heavy_bleeding')) symptoms.push('heavy_bleeding');
  }

  const risk = calculateRiskDetails(symptoms);

  return {
    symptoms: unique(symptoms),
    risk_level: risk.level,
    gestational_stage_weeks: extractGestationalWeeks(text),
    key_terms_detected: unique(keyTerms)
  };
}

function extractGestationalWeeks(text) {
  const weekMatch = text.match(/(\d{1,2})\s*(weeks|wks|wiki)/);
  if (weekMatch) return Number(weekMatch[1]);

  const monthMatch = text.match(/(\d{1,2})\s*(months|month|miezi|mwezi)/);
  if (monthMatch) return Math.min(Number(monthMatch[1]) * 4, 42);

  return null;
}

function calculateRiskDetails(symptoms = []) {
  let score = 0;
  const breakdown = [];

  symptoms.forEach(symptom => {
    if (riskScores[symptom]) {
      score += riskScores[symptom];
      breakdown.push({ symptom, points: riskScores[symptom] });
    }
  });

  let level = 'low';
  if (score >= 80) level = 'critical';
  else if (score >= 60) level = 'high';
  else if (score >= 40) level = 'medium';

  return {
    score: Math.min(score, 100),
    level,
    breakdown,
    requiredCapabilities: unique(symptoms.flatMap(s => symptomRequirements[s] || []))
  };
}

function normalizeAnalysis(analysis, transcript) {
  const fallback = fallbackExtractSymptoms(transcript);
  const symptoms = Array.isArray(analysis?.symptoms) && analysis.symptoms.length
    ? analysis.symptoms.filter(symptom => riskScores[symptom])
    : fallback.symptoms;
  const risk = calculateRiskDetails(symptoms);

  return {
    symptoms,
    risk_level: analysis?.risk_level || risk.level,
    gestational_stage_weeks: Number.isFinite(analysis?.gestational_stage_weeks)
      ? analysis.gestational_stage_weeks
      : fallback.gestational_stage_weeks,
    key_terms_detected: Array.isArray(analysis?.key_terms_detected)
      ? analysis.key_terms_detected
      : fallback.key_terms_detected
  };
}

function buildFacilityRankings(symptoms, userLocation) {
  const requiredCapabilities = calculateRiskDetails(symptoms).requiredCapabilities;

  return facilities.map(facility => {
    let capabilityScore = 0;
    requiredCapabilities.forEach(cap => {
      if (facility[cap]) capabilityScore += 22;
    });

    const dx = facility.lat - userLocation.lat;
    const dy = facility.lng - userLocation.lng;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const distancePenalty = Math.min(distance * 180, 18);
    const bedScore = Math.min((facility.bed_availability / 40) * 18, 18);
    const levelBonus = facility.facility_level === 'Referral' ? 16 : facility.facility_level === 'Secondary' ? 8 : 0;
    const gapPenalty = requiredCapabilities.filter(cap => !facility[cap]).length * 28;
    const totalScore = capabilityScore + bedScore + levelBonus - distancePenalty - gapPenalty;
    const readinessScore = Math.round(Math.max(0, Math.min(100, 52 + totalScore)));
    const missingCapabilities = requiredCapabilities
      .filter(cap => !facility[cap])
      .map(cap => capabilityLabels[cap] || cap);

    return {
      ...facility,
      score: Math.round(totalScore),
      readinessScore,
      missingCapabilities,
      capabilityGaps: requiredCapabilities.filter(cap => !facility[cap])
    };
  });
}

app.post('/api/process-symptoms', async (req, res) => {
  try {
    const { transcript, language } = req.body;

    if (!transcript) {
      return res.status(400).json({ error: 'Transcript required' });
    }

    const systemPrompt = `You are a maternal health AI assistant analyzing emergency symptoms reported by pregnant women in Kenya and East Africa.
Analyze the transcript and extract symptoms, risk level, and gestational stage.
The user may speak in English, Kiswahili, or Sheng.
Return ONLY valid JSON with no additional text.

Return this exact structure:
{
  "symptoms": ["symptom_key1", "symptom_key2"],
  "risk_level": "low|medium|high|critical",
  "gestational_stage_weeks": number,
  "key_terms_detected": ["term1", "term2"]
}

Valid symptom keys: heavy_bleeding, severe_abdominal_pain, convulsions, baby_not_moving, premature_labor, water_broke, high_fever, frequent_contractions`;

    if (!client) {
      return res.json({
        success: true,
        analysis: fallbackExtractSymptoms(transcript),
        transcript,
        offline: true
      });
    }

    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 500,
      messages: [
        {
          role: 'user',
          content: `Analyze this maternal health emergency report: "${transcript}"`
        }
      ],
      system: systemPrompt
    });

    const responseText = message.content[0].type === 'text' ? message.content[0].text : '';

    let parsed;
    try {
      parsed = JSON.parse(responseText);
    } catch (e) {
      // Try to extract JSON from response
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsed = JSON.parse(jsonMatch[0]);
      } else {
        parsed = {
          symptoms: [],
          risk_level: 'high',
          gestational_stage_weeks: 32,
          key_terms_detected: [],
          raw_interpretation: responseText
        };
      }
    }

    res.json({
      success: true,
      analysis: normalizeAnalysis(parsed, transcript),
      transcript
    });
  } catch (error) {
    console.error('Error processing symptoms:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      analysis: fallbackExtractSymptoms(transcript),
      offline: true
    });
  }
});

app.get('/api/facilities', (req, res) => {
  res.json(facilities);
});

app.post('/api/calculate-risk', (req, res) => {
  const { symptoms } = req.body;

  if (!symptoms || !Array.isArray(symptoms)) {
    return res.status(400).json({ error: 'Symptoms array required' });
  }

  res.json(calculateRiskDetails(symptoms));
});

app.post('/api/rank-hospitals', (req, res) => {
  const { symptoms, userLocation } = req.body;

  if (!symptoms || !Array.isArray(symptoms) || !userLocation) {
    return res.status(400).json({ error: 'Symptoms and userLocation required' });
  }

  const ranked = buildFacilityRankings(symptoms, userLocation).sort((a, b) => b.score - a.score);

  const recommended = ranked[0];
  const closest = [...ranked]
    .sort((a, b) => a.estimated_travel_time - b.estimated_travel_time)[0];

  res.json({
    recommended,
    closest,
    all: ranked,
    comparison: {
      closestName: closest.name,
      closestTime: closest.estimated_travel_time,
      recommendedName: recommended.name,
      recommendedTime: recommended.estimated_travel_time,
      timeTradeoff: recommended.estimated_travel_time - closest.estimated_travel_time,
      closestMissing: closest.missingCapabilities || [],
      rejectionReasons: closest.missingCapabilities?.length
        ? closest.missingCapabilities.map(cap => `Missing ${cap.toLowerCase()}`)
        : ['Lower emergency readiness score', 'Higher transfer risk']
    }
  });
});

app.post('/api/generate-explanation', async (req, res) => {
  const { recommended, closest, symptoms, language } = req.body;

  if (!recommended || !closest || !symptoms) {
    return res.status(400).json({ error: 'Required parameters missing' });
  }

  const lang = language || 'en';
  const symptomList = symptoms.join(', ');

  const prompt = `You are a compassionate maternal health counselor. Generate a warm, simple, non-technical explanation of why ${recommended.name} is the best choice for this emergency, compared to the closer facility ${closest.name}.

Symptoms: ${symptomList}
Recommended facility: ${recommended.name} (${recommended.estimated_travel_time} min away)
Closest facility: ${closest.name} (${closest.estimated_travel_time} min away)
Missing at closest: ${closest.missingCapabilities?.join(', ') || 'none'}

Language: ${lang === 'sw' ? 'Swahili' : lang === 'sheng' ? 'Sheng/Urban Swahili' : 'English'}

Generate 3-4 sentences that:
1. Validate the mother's concern
2. Explain why the recommended hospital is better
3. Explain the risk of going to the closest one
4. Give reassurance

Keep it simple and warm. No jargon.`;

  try {
    if (!client) {
      return res.json({
        explanation: buildFallbackExplanation(recommended, closest, symptoms, lang),
        language: lang,
        offline: true
      });
    }

    const message = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 300,
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ]
    });

    const explanation = message.content[0].type === 'text' ? message.content[0].text : '';

    res.json({
      explanation,
      language: lang
    });
  } catch (error) {
    console.error('Error generating explanation:', error);
    res.json({
      explanation: buildFallbackExplanation(recommended, closest, symptoms, lang),
      language: lang,
      offline: true
    });
  }
});

function buildFallbackExplanation(recommended, closest, symptoms, language = 'en') {
  const missing = closest.missingCapabilities?.length
    ? closest.missingCapabilities.join(', ')
    : 'full emergency readiness';

  if (language === 'sw') {
    return `Tafadhali nenda ${recommended.name}. Ina huduma muhimu kwa hali hii, ikiwemo damu, theatre au NICU inapohitajika. ${closest.name} iko karibu, lakini inakosa ${missing}, hivyo kuna hatari ya kuhamishwa tena na kuchelewa.`;
  }

  if (language === 'sheng') {
    return `Enda ${recommended.name} sasa. Iko na vifaa muhimu za hii emergency. ${closest.name} iko karibu, lakini inakosa ${missing}, so inaweza kuchelewesha transfer.`;
  }

  return `Go to ${recommended.name} now. It is better prepared for these symptoms and has the emergency capabilities needed. ${closest.name} is closer, but it is missing ${missing}, which creates transfer risk and dangerous delay.`;
}

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`MamaRoute server running on port ${PORT}`);
  console.log(`API endpoints ready. Facilities loaded: ${facilities.length}`);
});
