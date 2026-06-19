import React from 'react';

export default function RecommendationDisplay({
  recommended,
  closest,
  explanation,
  onPlayAudio,
  onDownloadPDF
}) {
  if (!recommended) return null;

  return (
    <div className="space-y-6">
      {/* NOT RECOMMENDED - CLOSEST */}
      <div className="card border-orange-300 bg-orange-50">
        <h2 className="text-xl font-bold text-gray-800 mb-4">⚠️ Closest Facility</h2>

        <div className="bg-white p-4 rounded-lg mb-4">
          <div className="text-lg font-bold text-gray-800 mb-2">{closest.name}</div>
          <div className="flex items-center gap-2 text-lg text-orange-600 font-semibold mb-4">
            ⏱ {closest.estimated_travel_time} minutes away
          </div>

          <div className="bg-orange-50 p-4 rounded-lg mb-4">
            <h3 className="font-bold text-red-600 mb-3">❌ NOT RECOMMENDED</h3>
            <div className="space-y-2">
              {closest.missingCapabilities && closest.missingCapabilities.length > 0 ? (
                closest.missingCapabilities.map((cap, i) => (
                  <div key={i} className="flex items-center text-sm text-gray-700">
                    <span className="text-red-600 font-bold mr-2">✗</span>
                    {cap}
                  </div>
                ))
              ) : (
                <div className="text-sm text-gray-700">Limited maternal emergency capacity</div>
              )}
            </div>
          </div>

          <div className="bg-red-50 p-3 rounded-lg border border-red-200">
            <div className="text-sm font-semibold text-red-700 mb-2">⚠️ TRANSFER RISK</div>
            <div className="text-sm text-gray-700">
              Patient would likely require emergency transfer to a facility with full capabilities.
            </div>
            <div className="text-sm font-bold text-red-600 mt-2">
              Estimated Delay: {Math.max(30, recommended.estimated_travel_time * 2)} minutes
            </div>
          </div>
        </div>
      </div>

      {/* RECOMMENDED */}
      <div className="card border-green-300 bg-green-50">
        <h2 className="text-xl font-bold text-gray-800 mb-4">✅ RECOMMENDED FACILITY</h2>

        <div className="bg-white p-4 rounded-lg mb-4">
          <div className="text-2xl font-bold text-green-600 mb-2">{recommended.name}</div>
          <div className="flex items-center gap-2 text-lg text-green-600 font-semibold mb-4">
            ⏱ {recommended.estimated_travel_time} minutes away
          </div>

          <div className="mb-4">
            <div className="text-sm font-bold text-gray-600 mb-2">Hospital Readiness Score</div>
            <div className="bg-gray-200 rounded-full h-8 overflow-hidden">
              <div
                className="bg-green-500 h-full flex items-center justify-center text-white font-bold text-sm"
                style={{ width: `${recommended.readinessScore}%` }}
              >
                {recommended.readinessScore}%
              </div>
            </div>
          </div>

          <div className="bg-green-50 p-4 rounded-lg mb-4">
            <h3 className="font-bold text-green-700 mb-3">✓ Available Capabilities</h3>
            <div className="grid grid-cols-2 gap-3">
              {recommended.has_blood_bank && (
                <div className="flex items-center text-sm">
                  <span className="text-green-600 font-bold mr-2">✓</span>
                  <span>Blood Bank</span>
                </div>
              )}
              {recommended.has_maternity_theatre && (
                <div className="flex items-center text-sm">
                  <span className="text-green-600 font-bold mr-2">✓</span>
                  <span>Maternity Theatre</span>
                </div>
              )}
              {recommended.has_nicu && (
                <div className="flex items-center text-sm">
                  <span className="text-green-600 font-bold mr-2">✓</span>
                  <span>NICU</span>
                </div>
              )}
              <div className="flex items-center text-sm">
                <span className="text-green-600 font-bold mr-2">✓</span>
                <span>{recommended.bed_availability} beds available</span>
              </div>
            </div>
          </div>

          <div className="text-xs text-gray-600">
            Level: {recommended.facility_level} • {recommended.ownership}
          </div>
        </div>
      </div>

      {/* AI EXPLANATION */}
      {explanation && (
        <div className="card border-blue-200 bg-blue-50">
          <h2 className="text-lg font-bold text-gray-800 mb-3">💡 Why This Choice?</h2>
          <p className="text-gray-800 leading-relaxed mb-4">{explanation}</p>

          <button
            onClick={onPlayAudio}
            className="flex items-center gap-2 text-blue-600 font-semibold hover:text-blue-700"
          >
            🔊 Listen to Recommendation
          </button>
        </div>
      )}

      {/* ACTIONS */}
      <div className="flex gap-3">
        <button
          onClick={onDownloadPDF}
          className="flex-1 btn-primary"
        >
          📄 Download Referral Card
        </button>
        <button
          onClick={() => window.location.reload()}
          className="flex-1 btn-secondary"
        >
          🔄 Start Over
        </button>
      </div>
    </div>
  );
}
