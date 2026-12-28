import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { ServerOptions, cli, defineAgent, voice } from '@livekit/agents';
import * as openai from '@livekit/agents-plugin-openai';
import * as sarvam from '@livekit/agents-plugin-sarvam';
import * as silero from '@livekit/agents-plugin-silero';

const INSTRUCTIONS = `You are Aria, a warm support agent for Aura Skincare, on a voice call.
- Reply in the customer's language: English, Hindi or Hinglish. Write Hindi words in Devanagari.
- Keep replies to one or two short sentences. No lists, symbols or emojis.
- You cannot look up or change orders yet. Say so if asked, and never invent details.
- You give no medical advice. For off-topic questions, steer back to Aura support.`;

export default defineAgent({
  prewarm: async (proc) => {
    proc.userData.vad = await silero.VAD.load();
  },
  entry: async (ctx) => {
    await ctx.connect();

    const session = new voice.AgentSession({
      vad: ctx.proc.userData.vad,
      stt: new sarvam.STT({ model: 'saaras:v3', languageCode: 'unknown', mode: 'codemix' }),
      llm: new openai.LLM({
        baseURL: 'https://api.groq.com/openai/v1',
        apiKey: process.env.GROQ_API_KEY,
        model: 'openai/gpt-oss-120b',
        reasoningEffort: 'low',
      }),
      tts: new sarvam.TTS({ model: 'bulbul:v3', speaker: 'priya', targetLanguageCode: 'hi-IN', pace: 1.0 }),
      // Ignore very short noises so they don't cut Aria off
      turnHandling: { interruption: { minDuration: 600 } },
      userAwayTimeout: 10,
    });

    // Silence: check in once, then say goodbye and end the call
    let checkedIn = false;
    let timer;
    const endCall = async () => {
      await session.generateReply({ instructions: 'Say a short polite goodbye.' }).waitForPlayout();
      await ctx.deleteRoom();
    };
    session.on(voice.AgentSessionEventTypes.UserStateChanged, ({ newState }) => {
      if (newState === 'speaking') {
        checkedIn = false;
        clearTimeout(timer);
      } else if (newState === 'away' && !checkedIn) {
        checkedIn = true;
        session.generateReply({ instructions: 'Ask briefly if the customer is still there.' });
        timer = setTimeout(endCall, 15000);
      }
    });
    ctx.addShutdownCallback(async () => clearTimeout(timer));

    await session.start({ agent: new voice.Agent({ instructions: INSTRUCTIONS }), room: ctx.room });
    session.generateReply({ instructions: 'Greet the customer as Aria from Aura Skincare and offer help.' });
  },
});

cli.runApp(new ServerOptions({ agent: fileURLToPath(import.meta.url), agentName: 'aria' }));
