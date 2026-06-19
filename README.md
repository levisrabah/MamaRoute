# MamaRoute

AI-powered maternal emergency routing system for hackathon demos.

MamaRoute helps pregnant mothers reach the right facility rather than simply the nearest facility. It accepts voice or symptom-button input, extracts maternal danger signs, scores emergency severity, ranks facilities by readiness, explains why a closer facility was rejected, shows the route on a Leaflet map, reads the recommendation aloud, and generates a referral card PDF.

## Demo Flow

1. Start the backend and frontend.
2. Open `http://localhost:5173/`.
3. Click one of the demo presets:
   - Severe Bleeding
   - Premature Labor
   - Baby Not Moving
4. The app shows the signature comparison near the top:
   - Closest facility
   - Why it was rejected
   - Recommended facility
5. Review the risk score, map route, recommendation explanation, voice output, impact metrics, and referral PDF.

You can also open `http://localhost:5173/?demo=severe` to auto-start the severe bleeding scenario.

## Running Locally

Install dependencies:

```bash
npm install
cd client && npm install
```

Start both services in separate terminals:

```bash
npm run start:backend
npm run start:frontend
```

Build the frontend:

```bash
npm run build
```

## Claude Configuration

Claude calls are proxied through the backend. Do not put API keys in frontend code.

Create a root `.env` file when Claude access is available:

```bash
ANTHROPIC_API_KEY=your_key_here
```

If no key is configured, MamaRoute automatically uses deterministic offline extraction and fallback explanations so the demo still works.

## Implemented Features

- 15-facility maternal emergency dataset
- Voice-first intake in English, Kiswahili, and Sheng browser modes
- Symptom button fallback
- Backend Claude proxy with required JSON normalization
- Offline keyword symptom extraction
- Deterministic risk engine
- Explainable facility ranking and hospital readiness score
- Closest-facility rejection comparison
- AI or offline recommendation explanation
- Leaflet route visualization
- Speech synthesis output
- Referral card PDF download
- Panic mode: `Help me / Nisaidie`
- Impact metrics
- Demo preset scenarios

## Risk Rules

- Heavy bleeding: 50
- Convulsions: 60
- Baby not moving: 45
- Premature labor: 40
- Severe abdominal pain: 45
- High fever: 25
- Water broke: 20
- Frequent contractions: 30

Risk levels:

- `critical`: 80+
- `high`: 60-79
- `medium`: 40-59
- `low`: below 40

## API Endpoints

- `GET /api/facilities`
- `POST /api/process-symptoms`
- `POST /api/calculate-risk`
- `POST /api/rank-hospitals`
- `POST /api/generate-explanation`

Required AI response shape:

```json
{
  "symptoms": [],
  "risk_level": "",
  "gestational_stage_weeks": null,
  "key_terms_detected": []
}
```

## Verification

Completed checks:

- `node --check server/index.js`
- `npm run build`
- Backend runs on `http://localhost:3001`
- Frontend runs on `http://localhost:5173`
- Facility API returns 15 facilities
- Risk API returns `95 / 100` critical for severe bleeding plus severe abdominal pain
- Ranking API rejects `City Clinic Maternity Unit` as closest because it is missing blood bank and maternity theatre, and recommends `MamaCare Referral Hospital`
- Browser render sanity check completed with local Chrome for the app shell

Known note: frontend `npm install` reports audit issues from dependency packages. No forced audit fix was applied because breaking upgrades are risky before the demo.
