import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import jsPDF from 'jspdf';
import 'leaflet/dist/leaflet.css';
import './index.css';
import VoiceInput from './components/VoiceInput';
import SymptomButtons from './components/SymptomButtons';
import RiskScoreDisplay from './components/RiskScoreDisplay';
import RecommendationDisplay from './components/RecommendationDisplay';
import MapComponent from './components/MapComponent';
import { api, speech } from './utils';

const USER_LOCATION = { lat: -1.2864, lng: 36.8172 };

const DEMO_PRESETS = [
  {
    name: 'Severe Bleeding',
    transcript: 'I am 34 weeks pregnant and I have heavy bleeding. Nisaidie, I need help now.',
    symptoms: ['heavy_bleeding', 'severe_abdominal_pain']
  },
  {
    name: 'Premature Labor',
    transcript: 'I am seven months pregnant. My water broke and I have contractions every few minutes.',
    symptoms: ['premature_labor', 'water_broke', 'frequent_contractions']
  },
  {
    name: 'Baby Not Moving',
    transcript: 'I am 36 weeks pregnant and the baby has not moved since yesterday.',
    symptoms: ['baby_not_moving']
  }
];

const LANGUAGE_LABELS = {
  en: 'English',
  sw: 'Kiswahili',
  sheng: 'Sheng'
};

function normalizeLanguage(language) {
  if (language === 'sw-KE') return 'sw';
  if (language === 'sheng') return 'sheng';
  return 'en';
}

function capabilityList(facility) {
  if (!facility) return [];
  return [
    facility.has_blood_bank ? 'Blood Bank' : null,
    facility.has_maternity_theatre ? 'Maternity Theatre' : null,
    facility.has_nicu ? 'NICU' : null,
    `${facility.bed_availability} beds`
  ].filter(Boolean);
}

function App() {
  const [language, setLanguage] = useState('en');
  const [transcript, setTranscript] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [riskData, setRiskData] = useState(null);
  const [ranking, setRanking] = useState(null);
  const [facilities, setFacilities] = useState([]);
  const [explanation, setExplanation] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState('Ready for voice input or a demo preset.');
  const [offlineMode, setOfflineMode] = useState(false);

  useEffect(() => {
    api.getFacilities().then(setFacilities);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const demo = params.get('demo');
    if (!demo) return;

    const preset = DEMO_PRESETS.find(item => item.name.toLowerCase().includes(demo.toLowerCase()));

    if (preset) {
      runWorkflow(preset.transcript, language, preset.symptoms);
    }
  }, []);

  const recommended = ranking?.recommended;
  const closest = ranking?.closest;
  const hasResult = Boolean(recommended && closest && riskData);

  const impactMetrics = useMemo(() => {
    if (!ranking || !riskData) {
      return [
        ['Facilities screened', facilities.length || 15],
        ['Emergency delay avoided', '0 min'],
        ['Transfer risk', 'Pending']
      ];
    }

    const delay = Math.max(0, recommended.estimated_travel_time * 2 - closest.estimated_travel_time);
    return [
      ['Facilities screened', ranking.all?.length || facilities.length],
      ['Emergency delay avoided', `${delay} min`],
      ['Transfer risk', closest.missingCapabilities?.length ? 'Reduced' : 'Reviewed'],
      ['Risk score', `${riskData.score}/100`]
    ];
  }, [facilities.length, ranking, riskData, recommended, closest]);

  async function runWorkflow(inputTranscript, selectedLanguage = 'en', knownSymptoms = null) {
    setIsProcessing(true);
    setStatus('Analyzing emergency symptoms...');
    setOfflineMode(false);
    setExplanation('');
    setTranscript(inputTranscript);
    setLanguage(normalizeLanguage(selectedLanguage));

    try {
      const symptomResponse = knownSymptoms
        ? {
            success: true,
            analysis: {
              symptoms: knownSymptoms,
              risk_level: '',
              gestational_stage_weeks: null,
              key_terms_detected: knownSymptoms
            }
          }
        : await api.processSymptoms(inputTranscript, normalizeLanguage(selectedLanguage));

      const extracted = symptomResponse.analysis || { symptoms: knownSymptoms || [] };
      setAnalysis(extracted);
      setOfflineMode(Boolean(symptomResponse.offline));

      setStatus('Calculating deterministic maternal risk...');
      const risk = await api.calculateRisk(extracted.symptoms || []);
      setRiskData(risk);

      setStatus('Ranking facilities by capability, readiness, and transfer risk...');
      const hospitalRanking = await api.rankHospitals(extracted.symptoms || [], USER_LOCATION);
      setRanking(hospitalRanking);

      setStatus('Generating explainable recommendation...');
      const explanationResponse = await api.generateExplanation(
        hospitalRanking.recommended,
        hospitalRanking.closest,
        extracted.symptoms || [],
        normalizeLanguage(selectedLanguage)
      );
      setExplanation(explanationResponse.explanation);
      setOfflineMode(Boolean(symptomResponse.offline || explanationResponse.offline));
      setStatus('Recommendation ready.');

      const spoken = `${hospitalRanking.recommended.name} is recommended. ${explanationResponse.explanation}`;
      speech.speak(spoken, normalizeLanguage(selectedLanguage));
    } catch (error) {
      setStatus(`Offline emergency mode active: ${error.message}`);
      setOfflineMode(true);
    } finally {
      setIsProcessing(false);
    }
  }

  function handleVoiceTranscript(nextTranscript, voiceLanguage) {
    runWorkflow(nextTranscript, voiceLanguage);
  }

  function handleSymptomSelect(symptoms) {
    const readable = symptoms.map(symptom => symptom.replace(/_/g, ' ')).join(', ');
    runWorkflow(`Button fallback selected: ${readable}`, language, symptoms);
  }

  function handlePanicMode() {
    runWorkflow('Help me. Nisaidie. I am pregnant and this is an emergency.', language, [
      'heavy_bleeding',
      'severe_abdominal_pain'
    ]);
  }

  function playAudio() {
    if (explanation && recommended) {
      speech.speak(`${recommended.name} is recommended. ${explanation}`, language);
    }
  }

  function downloadPDF() {
    if (!recommended || !riskData) return;

    const doc = new jsPDF();
    const generatedAt = new Date().toLocaleString();

    doc.setFontSize(20);
    doc.text('MamaRoute Emergency Referral', 18, 22);
    doc.setFontSize(11);
    doc.text(`Generated: ${generatedAt}`, 18, 31);
    doc.text(`Language: ${LANGUAGE_LABELS[language]}`, 18, 38);

    doc.setFontSize(14);
    doc.text(`Risk: ${riskData.level.toUpperCase()} (${riskData.score}/100)`, 18, 52);
    doc.text(`Recommended: ${recommended.name}`, 18, 64);
    doc.text(`Travel time: ${recommended.estimated_travel_time} minutes`, 18, 72);
    doc.text(`Readiness: ${recommended.readinessScore}%`, 18, 80);

    doc.setFontSize(12);
    doc.text('Symptoms:', 18, 96);
    (analysis?.symptoms || []).forEach((symptom, index) => {
      doc.text(`- ${symptom.replace(/_/g, ' ')}`, 24, 104 + index * 7);
    });

    const y = 124 + (analysis?.symptoms?.length || 0) * 7;
    doc.text('Why not closest:', 18, y);
    doc.text(`${closest.name} - ${closest.estimated_travel_time} min`, 24, y + 8);
    (closest.missingCapabilities?.length ? closest.missingCapabilities : ['Transfer risk']).forEach((reason, index) => {
      doc.text(`- ${reason}`, 24, y + 16 + index * 7);
    });

    doc.text('Recommendation note:', 18, y + 44);
    doc.text(doc.splitTextToSize(explanation || 'Proceed to the recommended facility immediately.', 170), 18, y + 52);
    doc.save('mamaroute-referral-card.pdf');
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-4 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-red-700">Maternal emergency routing</p>
            <h1 className="text-3xl font-black text-slate-950">MamaRoute</h1>
            <p className="max-w-3xl text-sm text-slate-600">
              Routes pregnant mothers to the right facility, not simply the nearest one.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {DEMO_PRESETS.map(preset => (
              <button
                key={preset.name}
                onClick={() => runWorkflow(preset.transcript, language, preset.symptoms)}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-bold text-slate-800 hover:border-blue-500 hover:text-blue-700"
              >
                {preset.name}
              </button>
            ))}
            <button
              onClick={handlePanicMode}
              className="rounded-md bg-red-600 px-3 py-2 text-sm font-black text-white hover:bg-red-700"
            >
              Help me / Nisaidie
            </button>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-4 px-4 py-4 lg:grid-cols-[360px_1fr]">
        <aside className="space-y-4">
          <div className="panel">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-black">Voice Intake</h2>
              <span className={`rounded-md px-2 py-1 text-xs font-bold ${offlineMode ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                {offlineMode ? 'Offline fallback' : 'Online ready'}
              </span>
            </div>
            <VoiceInput
              onTranscript={handleVoiceTranscript}
              onProcessing={setIsProcessing}
              disabled={isProcessing}
            />
          </div>

          <div className="panel">
            <SymptomButtons onSymptomSelect={handleSymptomSelect} language={language} />
          </div>

          <div className="panel">
            <h2 className="mb-3 text-lg font-black">Impact Metrics</h2>
            <div className="grid grid-cols-2 gap-2">
              {impactMetrics.map(([label, value]) => (
                <div key={label} className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <div className="text-xs font-semibold text-slate-500">{label}</div>
                  <div className="text-xl font-black text-slate-950">{value}</div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        <div className="space-y-4">
          <div className="panel">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black">Recommendation Status</h2>
                <p className="text-sm text-slate-600">{status}</p>
              </div>
              <div className="rounded-md bg-slate-100 px-3 py-2 text-sm font-bold text-slate-700">
                {LANGUAGE_LABELS[language]}
              </div>
            </div>
            {transcript && (
              <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                {transcript}
              </div>
            )}
          </div>

          {hasResult ? (
            <>
              <section className="grid gap-3 lg:grid-cols-3">
                <div className="comparison-card border-orange-300 bg-orange-50">
                  <div className="text-xs font-black uppercase text-orange-700">Closest Facility</div>
                  <div className="mt-2 text-xl font-black">{closest.name}</div>
                  <div className="mt-1 text-2xl font-black text-orange-700">{closest.estimated_travel_time} min</div>
                </div>
                <div className="comparison-card border-red-300 bg-red-50">
                  <div className="text-xs font-black uppercase text-red-700">Why It Was Rejected</div>
                  <ul className="mt-2 space-y-1 text-sm font-semibold text-red-900">
                    {(closest.missingCapabilities?.length
                      ? closest.missingCapabilities.map(item => `Missing ${item.toLowerCase()}`)
                      : ['Lower readiness score', 'Transfer risk']
                    ).map(reason => <li key={reason}>{reason}</li>)}
                    <li>Transfer risk</li>
                  </ul>
                </div>
                <div className="comparison-card border-emerald-300 bg-emerald-50">
                  <div className="text-xs font-black uppercase text-emerald-700">Recommended Facility</div>
                  <div className="mt-2 text-xl font-black">{recommended.name}</div>
                  <div className="mt-1 text-2xl font-black text-emerald-700">{recommended.estimated_travel_time} min</div>
                  <div className="mt-2 text-xs font-bold text-emerald-900">{capabilityList(recommended).join(' • ')}</div>
                </div>
              </section>

              <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
                <RiskScoreDisplay riskData={riskData} />
                <div className="panel p-0">
                  <MapComponent
                    userLocation={USER_LOCATION}
                    recommended={recommended}
                    facilities={facilities}
                  />
                </div>
              </div>

              <RecommendationDisplay
                recommended={recommended}
                closest={closest}
                explanation={explanation}
                onPlayAudio={playAudio}
                onDownloadPDF={downloadPDF}
              />
            </>
          ) : (
            <div className="empty-state">
              <div className="text-2xl font-black">Start with voice, symptoms, or a demo preset.</div>
              <p className="mt-2 max-w-xl text-slate-600">
                The signature comparison will appear here immediately: closest facility, why it was rejected, and the safer recommended facility.
              </p>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
