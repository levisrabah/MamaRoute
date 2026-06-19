import React from 'react';

export default function RiskScoreDisplay({ riskData }) {
  if (!riskData) return null;

  const { score, level, breakdown, requiredCapabilities } = riskData;

  const levelColor = {
    critical: 'text-red-600',
    high: 'text-orange-600',
    medium: 'text-yellow-600',
    low: 'text-green-600'
  };

  const levelBg = {
    critical: 'bg-red-50 border-red-200',
    high: 'bg-orange-50 border-orange-200',
    medium: 'bg-yellow-50 border-yellow-200',
    low: 'bg-green-50 border-green-200'
  };

  const levelEmoji = {
    critical: '🔴',
    high: '🟠',
    medium: '🟡',
    low: '🟢'
  };

  return (
    <div className={`card ${levelBg[level]}`}>
      <div className="text-center mb-6">
        <div className={`text-5xl ${levelColor[level]} font-bold`}>
          {levelEmoji[level]}
        </div>
        <div className={`text-3xl font-bold ${levelColor[level]} uppercase mt-2`}>
          {level}
        </div>
        <div className="text-4xl font-bold text-gray-800 mt-2">
          {score} / 100
        </div>
      </div>

      <div className="bg-white p-4 rounded-lg mb-4">
        <h3 className="font-bold text-gray-800 mb-3">Why?</h3>
        <div className="space-y-2">
          {breakdown.map((item, i) => (
            <div key={i} className="flex justify-between items-center text-sm">
              <span className="text-gray-700 capitalize">
                {item.symptom.replace(/_/g, ' ')}
              </span>
              <span className="font-bold text-gray-800">+{item.points}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white p-4 rounded-lg">
        <h3 className="font-bold text-gray-800 mb-3">Immediate Access Needed:</h3>
        <div className="space-y-2">
          {requiredCapabilities.length > 0 ? (
            requiredCapabilities.map((cap, i) => (
              <div key={i} className="flex items-center text-sm">
                <span className="text-green-600 font-bold mr-2">✓</span>
                <span className="text-gray-700">
                  {cap === 'has_blood_bank' ? 'Blood Bank' :
                   cap === 'has_maternity_theatre' ? 'Maternity Theatre' :
                   cap === 'has_nicu' ? 'NICU' : cap}
                </span>
              </div>
            ))
          ) : (
            <div className="text-sm text-gray-600">Standard maternity care</div>
          )}
        </div>
      </div>
    </div>
  );
}
