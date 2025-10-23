'use client';
import { useState } from 'react';
import AudioRecorder from './components/AudioRecorder';

export default function Home() {
  const [transcripts, setTranscripts] = useState<string[]>([]);
  const [currentTranscript, setCurrentTranscript] = useState('');

  const handleTranscript = (text: string, isFinal: boolean) => {
    if (isFinal) {
      // Add final transcript to history
      setTranscripts(prev => [...prev, text]);
      setCurrentTranscript('');
    } else {
      // Update current interim transcript
      setCurrentTranscript(text);
    }
  };

  const clearTranscripts = () => {
    setTranscripts([]);
    setCurrentTranscript('');
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-4xl font-bold text-gray-800 mb-2">
          🎙️ Cartesia Voice Agent
        </h1>
        <p className="text-gray-600 mb-8">Phase 2: Speech-to-Text Testing</p>
        
        {/* Transcripts Display */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-gray-800">Live Transcripts</h2>
            {transcripts.length > 0 && (
              <button
                onClick={clearTranscripts}
                className="text-sm text-red-600 hover:text-red-700 font-medium"
              >
                Clear
              </button>
            )}
          </div>

          <div className="space-y-2 max-h-96 overflow-y-auto">
            {transcripts.length === 0 && !currentTranscript && (
              <p className="text-gray-400 text-center py-8">
                Click the microphone and start speaking...
              </p>
            )}
            
            {/* Final transcripts */}
            {transcripts.map((transcript, i) => (
              <div key={i} className="p-3 bg-gray-100 rounded-lg text-gray-800">
                {transcript}
              </div>
            ))}
            
            {/* Current interim transcript */}
            {currentTranscript && (
              <div className="p-3 bg-blue-50 rounded-lg text-gray-700 italic border border-blue-200">
                {currentTranscript}
              </div>
            )}
          </div>
        </div>

        {/* Audio Recorder */}
        <div className="flex justify-center">
          <AudioRecorder onTranscript={handleTranscript} />
        </div>

        {/* Instructions */}
        <div className="mt-6 p-4 bg-white rounded-lg shadow text-sm text-gray-700">
          <p className="font-semibold mb-2">📝 How to test:</p>
          <ol className="list-decimal list-inside space-y-1">
            <li>Make sure the WebSocket server is running</li>
            <li>Click the blue microphone button</li>
            <li>Allow microphone access when prompted</li>
            <li>Start speaking clearly</li>
            <li>Watch your words appear in real-time!</li>
            <li>Click the red button to stop</li>
          </ol>
        </div>
      </div>
    </main>
  );
}