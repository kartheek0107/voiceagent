'use client';
import { useEffect, useRef, useState } from 'react';

interface AudioRecorderProps {
  onTranscript: (text: string, isFinal: boolean) => void;
}

export default function AudioRecorder({ onTranscript }: AudioRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState('');
  
  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    // Connect to WebSocket server
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8080';
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      console.log('✅ WebSocket connected');
      setIsConnected(true);
      setError('');
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      if (data.type === 'transcript') {
        onTranscript(data.text, data.isFinal);
      } else if (data.type === 'error') {
        console.error('Transcription error:', data.message);
        setError(data.message);
      } else if (data.type === 'restart') {
        // Auto-restart STT session
        console.log('🔄 Restarting STT session...');
        ws.send(JSON.stringify({ type: 'start' }));
      }
    };

    ws.onclose = () => {
      console.log('❌ WebSocket disconnected');
      setIsConnected(false);
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      setError('Connection error');
      setIsConnected(false);
    };

    wsRef.current = ws;

    return () => {
      ws.close();
    };
  }, [onTranscript]);

  const startRecording = async () => {
    try {
      setError('');
      
      console.log('🎤 Requesting microphone access...');
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        } 
      });

      console.log('✅ Microphone access granted');
      console.log('Stream tracks:', stream.getTracks());

      const audioContext = new AudioContext({ sampleRate: 16000 });
      console.log('AudioContext created, sample rate:', audioContext.sampleRate);
      
      const source = audioContext.createMediaStreamSource(stream);
      const processor = audioContext.createScriptProcessor(4096, 1, 1);

      // Set recording to true BEFORE setting up the processor
      setIsRecording(true);

      let chunkCount = 0;
      processor.onaudioprocess = (e) => {
        chunkCount++;
        if (chunkCount % 10 === 0) {
          console.log(`📊 Processing audio chunk #${chunkCount}`);
        }

        const inputData = e.inputBuffer.getChannelData(0);
        
        // Convert Float32 to Int16 PCM
        const pcmData = new Int16Array(inputData.length);
        for (let i = 0; i < inputData.length; i++) {
          const s = Math.max(-1, Math.min(1, inputData[i]));
          pcmData[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
        }

        // Convert to base64 for sending (browser-compatible way)
        const uint8Array = new Uint8Array(pcmData.buffer);
        let binary = '';
        for (let i = 0; i < uint8Array.length; i++) {
          binary += String.fromCharCode(uint8Array[i]);
        }
        const base64 = btoa(binary);
        
        if (chunkCount === 1) {
          console.log('📤 Sending first audio chunk, size:', base64.length);
        }
        
        wsRef.current?.send(JSON.stringify({
          type: 'audio',
          audio: base64,
        }));
      };

      source.connect(processor);
      processor.connect(audioContext.destination);

      audioContextRef.current = audioContext;
      processorRef.current = processor;
      streamRef.current = stream;

      // Start STT session
      console.log('📡 Sending start message to WebSocket');
      wsRef.current?.send(JSON.stringify({ type: 'start' }));
    } catch (error: any) {
      console.error('Failed to start recording:', error);
      setError(error.message || 'Microphone access denied');
    }
  };

  const stopRecording = () => {
    wsRef.current?.send(JSON.stringify({ type: 'stop' }));
    
    processorRef.current?.disconnect();
    streamRef.current?.getTracks().forEach(track => track.stop());
    audioContextRef.current?.close();
    
    setIsRecording(false);
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <button
        onClick={isRecording ? stopRecording : startRecording}
        disabled={!isConnected}
        className={`w-20 h-20 rounded-full text-white font-bold text-2xl transition-all ${
          isRecording 
            ? 'bg-red-500 animate-pulse shadow-lg shadow-red-500/50' 
            : 'bg-blue-600 hover:bg-blue-700'
        } disabled:bg-gray-400 disabled:cursor-not-allowed`}
      >
        {isRecording ? '⏹️' : '🎤'}
      </button>
      
      <p className="text-sm text-gray-600">
        {!isConnected && '🔌 Connecting...'}
        {isConnected && !isRecording && 'Click to start recording'}
        {isRecording && '🎙️ Recording... Click to stop'}
      </p>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 px-4 py-2 rounded-lg">
          ⚠️ {error}
        </div>
      )}
    </div>
  );
}