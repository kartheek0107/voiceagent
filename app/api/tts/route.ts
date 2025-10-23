import { CartesiaClient } from '@cartesia/cartesia-js';
import { NextRequest } from 'next/server';

// Must use Node runtime for full SDK support
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const { text, voiceId } = await req.json();
    
    if (!text) {
      return Response.json({ error: 'Text required' }, { status: 400 });
    }

    // Debug: Check if API key is loaded
    const apiKey = process.env.CARTESIA_API_KEY;
    console.log('API Key exists:', !!apiKey);
    console.log('API Key starts with:', apiKey?.substring(0, 7));
    
    if (!apiKey) {
      return Response.json({ error: 'CARTESIA_API_KEY not found in environment' }, { status: 500 });
    }

    const client = new CartesiaClient({
      apiKey: apiKey
    });

    // Generate audio bytes (returns ArrayBuffer directly)
    const audioBuffer = await client.tts.bytes({
      modelId: 'sonic-english',
      transcript: text,
      voice: {
        mode: 'id',
        id: voiceId || 'a0e99841-438c-4a64-b679-ae501e7d6091',
      },
      outputFormat: {
        container: 'wav',
        sampleRate: 44100,
        encoding: 'pcm_f32le',
      },
    });

    // Return the audio buffer directly
    return new Response(audioBuffer, {
      headers: {
        'Content-Type': 'audio/wav',
        'Content-Disposition': 'inline',
      },
    });
  } catch (error: any) {
    console.error('TTS Error:', error);
    return Response.json(
      { error: error.message || 'TTS failed' },
      { status: 500 }
    );
  }
}