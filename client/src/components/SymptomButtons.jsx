import React, { useState } from 'react';

const SYMPTOMS = [
  { id: 'heavy_bleeding', icon: '🩸', label: 'Bleeding', kiswahili: 'Kutokwa Damu' },
  { id: 'severe_abdominal_pain', icon: '🤰', label: 'Severe Pain', kiswahili: 'Maumivu Makali' },
  { id: 'baby_not_moving', icon: '👶', label: 'Baby Not Moving', kiswahili: 'Mtoto Hajisimiki' },
  { id: 'water_broke', icon: '💧', label: 'Water Broke', kiswahili: 'Maji Yangu Yameamka' },
  { id: 'frequent_contractions', icon: '⏱', label: 'Contractions', kiswahili: 'Contractions' },
  { id: 'high_fever', icon: '🤒', label: 'High Fever', kiswahili: 'Homa Kali' },
  { id: 'convulsions', icon: '⚡', label: 'Convulsions', kiswahili: 'Matatizo' }
];

export default function SymptomButtons({ onSymptomSelect, language = 'en' }) {
  const [selected, setSelected] = useState([]);

  const handleToggle = (symptomId) => {
    const newSelected = selected.includes(symptomId)
      ? selected.filter(id => id !== symptomId)
      : [...selected, symptomId];
    setSelected(newSelected);
  };

  const handleSubmit = () => {
    if (selected.length > 0) {
      onSymptomSelect(selected);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-4">Select Your Symptoms</h2>
        <p className="text-gray-600">Tap the symptoms you are experiencing:</p>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-6">
        {SYMPTOMS.map(symptom => (
          <button
            key={symptom.id}
            onClick={() => handleToggle(symptom.id)}
            className={`p-4 rounded-lg border-2 transition-all transform hover:scale-105 ${
              selected.includes(symptom.id)
                ? 'border-blue-600 bg-blue-50'
                : 'border-gray-200 bg-white hover:border-gray-300'
            }`}
          >
            <div className="text-3xl mb-2">{symptom.icon}</div>
            <div className="font-semibold text-sm text-gray-800">{symptom.label}</div>
            <div className="text-xs text-gray-500">{symptom.kiswahili}</div>
          </button>
        ))}
      </div>

      <button
        onClick={handleSubmit}
        disabled={selected.length === 0}
        className={`w-full py-3 rounded-lg font-semibold transition-colors ${
          selected.length === 0
            ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
            : 'btn-primary'
        }`}
      >
        Analyze Symptoms ({selected.length})
      </button>
    </div>
  );
}
