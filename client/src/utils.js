const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

export const speech = {
  recognition: SpeechRecognition ? new SpeechRecognition() : null,
  synthesis: window.speechSynthesis,

  startListening: (language = 'en-KE', onResult, onError) => {
    if (!speech.recognition) {
      onError('Speech recognition not supported');
      return;
    }

    speech.recognition.language = language;
    speech.recognition.continuous = false;
    speech.recognition.interimResults = true;
    speech.recognition.onresult = onResult;
    speech.recognition.onerror = onError;
    speech.recognition.start();
  },

  stopListening: () => {
    if (speech.recognition) {
      speech.recognition.stop();
    }
  },

  speak: (text, language = 'en') => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === 'sw' ? 'sw-KE' : language === 'sheng' ? 'en-KE' : 'en-KE';
    utterance.rate = 0.95;
    utterance.pitch = 1;
    speech.synthesis.speak(utterance);
  },

  stopSpeaking: () => {
    speech.synthesis.cancel();
  }
};

export const api = {
  BASE_URL: '/api',

  async processSymptoms(transcript, language = 'en') {
    try {
      const res = await fetch(`${api.BASE_URL}/process-symptoms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript, language })
      });
      return await res.json();
    } catch (e) {
      return {
        success: false,
        error: e.message,
        analysis: {
          symptoms: [],
          risk_level: 'high',
          gestational_stage_weeks: 32
        }
      };
    }
  },

  async calculateRisk(symptoms) {
    try {
      const res = await fetch(`${api.BASE_URL}/calculate-risk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symptoms })
      });
      return await res.json();
    } catch (e) {
      return { score: 75, level: 'high', breakdown: [], requiredCapabilities: [] };
    }
  },

  async rankHospitals(symptoms, userLocation) {
    try {
      const res = await fetch(`${api.BASE_URL}/rank-hospitals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symptoms, userLocation })
      });
      return await res.json();
    } catch (e) {
      return { recommended: null, closest: null, all: [], comparison: {} };
    }
  },

  async getFacilities() {
    try {
      const res = await fetch(`${api.BASE_URL}/facilities`);
      return await res.json();
    } catch (e) {
      return [];
    }
  },

  async generateExplanation(recommended, closest, symptoms, language = 'en') {
    try {
      const res = await fetch(`${api.BASE_URL}/generate-explanation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recommended, closest, symptoms, language })
      });
      return await res.json();
    } catch (e) {
      return {
        explanation: `Go to ${recommended.name}. It has the equipment you need.`,
        language,
        offline: true
      };
    }
  }
};
