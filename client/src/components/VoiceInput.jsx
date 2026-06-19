import React, { useState, useRef, useEffect } from 'react';
import { speech } from '../utils';

export default function VoiceInput({ onTranscript, onProcessing, disabled = false }) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [language, setLanguage] = useState('en-KE');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!speech.recognition) return;

    speech.recognition.onstart = () => {
      setIsListening(true);
      setError('');
      setInterim('');
      setTranscript('');
    };

    speech.recognition.onresult = (event) => {
      let interimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;

        if (event.results[i].isFinal) {
          setTranscript(transcript);
        } else {
          interimTranscript += transcript + ' ';
        }
      }

      setInterim(interimTranscript);
    };

    speech.recognition.onerror = (event) => {
      setError(`Error: ${event.error}`);
      setIsListening(false);
    };

    speech.recognition.onend = () => {
      setIsListening(false);
    };
  }, []);

  const handleStart = () => {
    if (speech.recognition) {
      setTranscript('');
      setInterim('');
      speech.startListening(language, null, null);
    }
  };

  const handleStop = () => {
    speech.stopListening();
  };

  const handleSubmit = () => {
    if (transcript.trim()) {
      onProcessing(true);
      onTranscript(transcript, language);
    }
  };

  const langLabel = language === 'en-KE' ? 'English' : language === 'sw-KE' ? 'Kiswahili' : 'Sheng';

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="space-y-4">
        <div className="flex gap-2 justify-center">
          <button
            onClick={() => setLanguage('en-KE')}
            className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
              language === 'en-KE'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
            }`}
          >
            English
          </button>
          <button
            onClick={() => setLanguage('sw-KE')}
            className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
              language === 'sw-KE'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
            }`}
          >
            Kiswahili
          </button>
          <button
            onClick={() => setLanguage('sheng')}
            className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
              language === 'sheng'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-200 text-gray-800 hover:bg-gray-300'
            }`}
          >
            Sheng
          </button>
        </div>

        <div className="flex justify-center">
          <button
            onClick={isListening ? handleStop : handleStart}
            disabled={disabled}
            className={`w-32 h-32 rounded-full flex items-center justify-center transition-all transform ${
              isListening
                ? 'bg-red-500 scale-95 shadow-lg'
                : 'bg-blue-600 hover:bg-blue-700 shadow-md hover:shadow-lg'
            } text-white font-bold text-5xl disabled:opacity-50`}
          >
            {isListening ? '⏹' : '🎤'}
          </button>
        </div>

        {error && <div className="text-center text-red-600 text-sm">{error}</div>}

        {(transcript || interim) && (
          <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
            <div className="text-xs font-semibold text-gray-600 mb-2">TRANSCRIPT ({langLabel})</div>
            <div className="text-gray-800 mb-3">{transcript || interim}</div>
            {transcript && (
              <button
                onClick={handleSubmit}
                className="w-full btn-primary"
              >
                Continue to Analysis
              </button>
            )}
          </div>
        )}

        <p className="text-center text-sm text-gray-600">
          {isListening ? 'Listening...' : 'Tap the microphone and describe your symptoms'}
        </p>
      </div>
    </div>
  );
}
