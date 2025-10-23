const { WebSocketServer } = require('ws');
const { CartesiaClient } = require('@cartesia/cartesia-js');
const http = require('http');
require('dotenv').config({ path: '.env.local' });

const PORT = process.env.WS_PORT || 8080;

const server = http.createServer();
const wss = new WebSocketServer({ server });

console.log(`🚀 WebSocket server starting on port ${PORT}...`);

wss.on('connection', (ws) => {
  console.log('✅ Client connected');
  
  let cartesiaWs = null;
  let isProcessing = false;

  ws.on('message', async (message) => {
    try {
      const data = JSON.parse(message.toString());

      if (data.type === 'start') {
        console.log('🎤 Starting STT session...');
        
        // Initialize Cartesia STT WebSocket
        const client = new CartesiaClient({
          apiKey: process.env.CARTESIA_API_KEY
        });

        cartesiaWs = client.stt.websocket({
          model: 'ink-whisper',
          language: 'en',
          encoding: 'pcm_s16le',
          sampleRate: 16000,
          minVolume: 0.005,  // Lower threshold to catch quieter speech
          maxSilenceDurationSecs: 5.0,  // Increased to 5 seconds before ending
        });

        // Handle transcription results
        cartesiaWs.onMessage((result) => {
          if (result.type === 'transcript') {
            console.log('📝 Transcript:', result.text);
            ws.send(JSON.stringify({
              type: 'transcript',
              text: result.text,
              isFinal: result.isFinal,
              words: result.words,
            }));
          } else if (result.type === 'done') {
            console.log('✅ STT session auto-completed (silence detected)');
            ws.send(JSON.stringify({ type: 'session_done' }));
            
            // Auto-restart session if still processing
            if (isProcessing) {
              console.log('🔄 Auto-restarting STT session...');
              setTimeout(() => {
                if (isProcessing) {
                  ws.send(JSON.stringify({ type: 'restart' }));
                }
              }, 100);
            }
          } else if (result.type === 'error') {
            console.error('❌ Cartesia error:', result.message);
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: result.message || 'Transcription error'
            }));
          }
        });

        isProcessing = true;
        ws.send(JSON.stringify({ type: 'ready' }));
      } 
      else if (data.type === 'audio' && cartesiaWs && isProcessing) {
        // Forward audio chunks to Cartesia
        const audioBuffer = Buffer.from(data.audio, 'base64');
        console.log(`🎵 Received audio chunk: ${audioBuffer.length} bytes`);
        await cartesiaWs.send(audioBuffer.buffer);
      } 
      else if (data.type === 'stop' && cartesiaWs) {
        console.log('⏹️ Stopping STT session...');
        await cartesiaWs.finalize();
        isProcessing = false;
      }
    } catch (error) {
      console.error('❌ WebSocket error:', error);
      ws.send(JSON.stringify({ 
        type: 'error', 
        message: error.message 
      }));
    }
  });

  ws.on('close', () => {
    console.log('👋 Client disconnected');
    if (cartesiaWs) {
      cartesiaWs.disconnect();
    }
  });

  ws.on('error', (error) => {
    console.error('❌ WebSocket connection error:', error);
  });
});

server.listen(PORT, () => {
  console.log(`✅ WebSocket server running on ws://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down WebSocket server...');
  wss.clients.forEach((client) => {
    client.close();
  });
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});