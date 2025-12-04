import { GoogleGenAI, LiveServerMessage, Type } from '@google/genai';
import { ChatTurn } from '../types';

// Audio Contexts - Keep these at module level or move to class (module level allows reuse of contexts if needed, but class is cleaner for disconnect)
// To prevent "Network Error" often caused by stale state, we will manage them carefully.

function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

export async function generatePlacementContent() {
    const apiKey = process.env.API_KEY;
    if (!apiKey) throw new Error("API_KEY is missing from environment variables");
    
    const ai = new GoogleGenAI({ apiKey });
    
    // Using 2.5 flash for speed and cost effectiveness for this text generation task
    const model = 'gemini-2.5-flash';
    
    const prompt = `Generate a short reading passage (approx 40-50 words) suitable for checking English pronunciation for a general learner. 
    The passage should contain a mix of phonemes like 'th', 'r', 'l', 'sh'.
    Also generate an engaging, open-ended speaking question to test vocabulary and sentence construction.
    Output JSON.`;
    
    try {
        const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        readingPassage: { type: Type.STRING },
                        speakingTopic: { type: Type.STRING }
                    }
                }
            }
        });
        
        const text = response.text;
        if (!text) throw new Error("No response text");
        
        return JSON.parse(text) as { readingPassage: string, speakingTopic: string };
    } catch (e) {
        console.error("Error generating content:", e);
        // Fallback content in case of API error
        return {
            readingPassage: "Learning a new language opens up a world of opportunities. It allows you to connect with people from different cultures and understand their perspectives. Consistency is key to mastering pronunciation and grammar.",
            speakingTopic: "Describe your favorite travel memory. Where did you go, who were you with, and why was it special?"
        };
    }
}

export async function evaluatePlacement(
    readingBase64: string,
    speakingBase64: string,
    readingText: string,
    speakingTopic: string,
    mimeType: string = 'audio/webm'
) {
    const apiKey = process.env.API_KEY;
    if (!apiKey) throw new Error("API_KEY is missing");

    const ai = new GoogleGenAI({ apiKey });
    const model = 'gemini-2.5-flash';

    const promptText = `
    You are a strict and objective CEFR English evaluator.
    
    Input 1 (Audio): User reading this passage: "${readingText}".
    Input 2 (Audio): User answering this topic: "${speakingTopic}".
    
    Analyze the audio evidence provided:
    1. Pronunciation & Intonation (based on the reading). Look for clarity, phoneme accuracy, and natural flow.
    2. Grammar, Vocabulary, & Fluency (based on the speaking answer). Look for sentence complexity, vocabulary range, and hesitation.
    
    Determine the overall CEFR Level (A1, A2, B1, B2, C1, or C2).
    Provide a concise reasoning for the score (max 2 sentences).
    Provide exactly 3 specific, actionable learning topics (curriculum plan) based on their actual mistakes or gaps.
    `;

    try {
        const response = await ai.models.generateContent({
            model,
            contents: {
                parts: [
                    { text: promptText },
                    { inlineData: { mimeType: mimeType, data: readingBase64 } },
                    { inlineData: { mimeType: mimeType, data: speakingBase64 } }
                ]
            },
            config: {
                responseMimeType: 'application/json',
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        level: { type: Type.STRING, enum: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] },
                        reasoning: { type: Type.STRING },
                        plan: { type: Type.ARRAY, items: { type: Type.STRING } }
                    }
                }
            }
        });
        
        const text = response.text;
        if (!text) throw new Error("No response text");
        return JSON.parse(text) as { level: string, reasoning: string, plan: string[] };

    } catch (e) {
        console.error("Error evaluating placement:", e);
        // Return a safe fallback if audio analysis fails
        return {
            level: 'B1',
            reasoning: "Analysis failed due to technical issues (e.g. audio format). Based on general patterns, B1 is a safe starting point.",
            plan: ["Review basic grammar", "Practice pronunciation", "Expand vocabulary"]
        };
    }
}

// Live Client Manager
export class LiveClient {
  private session: any = null; 
  public onTranscriptUpdate: ((turn: ChatTurn) => void) | null = null;
  public onAudioLevel: ((level: number) => void) | null = null;
  public onAiSpeaking: ((isSpeaking: boolean) => void) | null = null;
  public onDisconnect: (() => void) | null = null;
  public playbackRate: number = 1.0;
  public isMuted: boolean = false;

  // Audio State moved to class properties for better isolation
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private scriptProcessor: ScriptProcessorNode | null = null;
  private inputSource: MediaStreamAudioSourceNode | null = null;
  private outputNode: GainNode | null = null;
  private stream: MediaStream | null = null;
  private nextStartTime = 0;
  private sources = new Set<AudioBufferSourceNode>();

  constructor() {
    // Initialization moved to connect()
  }

  async connect(model: string, config: any) {
    // 1. Cleanup any existing session first
    await this.disconnect();

    // 2. Validate API Key
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
        throw new Error("API_KEY is missing from environment variables");
    }

    const ai = new GoogleGenAI({ apiKey });

    // 3. Initialize Audio Contexts
    this.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
    this.outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    
    this.outputNode = this.outputAudioContext.createGain();
    this.outputNode.connect(this.outputAudioContext.destination);

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      console.error("Microphone permission denied or error", err);
      throw err;
    }

    // 4. Connect to Gemini Live
    const sessionPromise = ai.live.connect({
      model,
      config,
      callbacks: {
        onopen: () => {
          console.log('Gemini Live Connection Opened');
          this.setupAudioInput(sessionPromise);
        },
        onmessage: (message: LiveServerMessage) => this.handleMessage(message),
        onclose: (e: CloseEvent) => {
          console.log('Gemini Live Connection Closed', e);
          this.cleanup();
          if (this.onDisconnect) this.onDisconnect();
        },
        onerror: (e: ErrorEvent) => {
          console.error('Gemini Live Error', e);
          this.cleanup();
          if (this.onDisconnect) this.onDisconnect();
        },
      },
    });

    this.session = sessionPromise;
    await sessionPromise;
  }

  private setupAudioInput(sessionPromise: Promise<any>) {
    if (!this.inputAudioContext || !this.stream) return;

    this.inputSource = this.inputAudioContext.createMediaStreamSource(this.stream);
    this.scriptProcessor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);

    this.scriptProcessor.onaudioprocess = (e) => {
      if (this.isMuted) {
        if (this.onAudioLevel) this.onAudioLevel(0);
        return;
      }

      const inputData = e.inputBuffer.getChannelData(0);
      
      let sum = 0;
      for (let i = 0; i < inputData.length; i++) {
        sum += inputData[i] * inputData[i];
      }
      const rms = Math.sqrt(sum / inputData.length);
      if (this.onAudioLevel) this.onAudioLevel(rms);

      const l = inputData.length;
      const int16 = new Int16Array(l);
      for (let i = 0; i < l; i++) {
        int16[i] = inputData[i] * 32768;
      }
      const base64Data = encode(new Uint8Array(int16.buffer));
      
      sessionPromise.then((session) => {
        session.sendRealtimeInput({
          media: {
            mimeType: 'audio/pcm;rate=16000',
            data: base64Data
          }
        });
      });
    };

    this.inputSource.connect(this.scriptProcessor);
    this.scriptProcessor.connect(this.inputAudioContext.destination);
  }

  async pause() {
    this.isMuted = true;
    // Suspend output context to immediately stop AI speech (freeze time)
    if (this.outputAudioContext && this.outputAudioContext.state === 'running') {
        await this.outputAudioContext.suspend();
    }
  }

  async resume() {
    this.isMuted = false;
    // Resume output context to continue AI speech
    if (this.outputAudioContext && this.outputAudioContext.state === 'suspended') {
        await this.outputAudioContext.resume();
    }
  }

  async sendText(text: string) {
    if (!this.session) return;
    
    try {
      const session = await this.session;
      const content = {
          clientContent: {
              turns: [{ role: 'user', parts: [{ text }] }],
              turnComplete: true
          }
      };

      if (typeof session.send === 'function') {
        session.send(content);
      } else if (typeof session.sendRealtimeInput === 'function') {
        session.sendRealtimeInput(content);
      } else {
        console.warn("LiveSession does not have a send or sendRealtimeInput method.");
      }
    } catch (e) {
      console.error("Error sending text:", e);
    }
  }

  private playCue(type: 'start' | 'end') {
    if (!this.outputAudioContext) return;
    try {
        const osc = this.outputAudioContext.createOscillator();
        const gain = this.outputAudioContext.createGain();
        osc.connect(gain);
        gain.connect(this.outputAudioContext.destination);

        const now = this.outputAudioContext.currentTime;
        osc.type = 'sine';
        
        if (type === 'start') {
            osc.frequency.setValueAtTime(440, now);
            osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(0.1, now + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        } else {
            osc.frequency.setValueAtTime(880, now);
            osc.frequency.exponentialRampToValueAtTime(440, now + 0.15);
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(0.1, now + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        }
        
        osc.start(now);
        osc.stop(now + 0.5);
    } catch(e) {
        // Ignore cue errors during shutdown
    }
  }

  private emitSpeakingChange(isSpeaking: boolean) {
      if (this.onAiSpeaking) this.onAiSpeaking(isSpeaking);
  }

  private async handleMessage(message: LiveServerMessage) {
    // 1. Handle Audio Output
    const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
    if (base64Audio && this.outputAudioContext && this.outputNode) {
        this.nextStartTime = Math.max(this.nextStartTime, this.outputAudioContext.currentTime);

        const audioBuffer = await decodeAudioData(
            decode(base64Audio),
            this.outputAudioContext,
            24000,
            1
        );

        const source = this.outputAudioContext.createBufferSource();
        source.buffer = audioBuffer;
        source.playbackRate.value = this.playbackRate;
        source.connect(this.outputNode);
        
        source.addEventListener('ended', () => {
            this.sources.delete(source);
            if (this.sources.size === 0) {
                this.emitSpeakingChange(false);
                this.playCue('end');
            }
        });
        
        if (this.sources.size === 0) {
            this.emitSpeakingChange(true);
            this.playCue('start');
        }

        source.start(this.nextStartTime);
        this.nextStartTime += audioBuffer.duration / this.playbackRate;
        this.sources.add(source);
    }

    // 2. Handle Interruption
    if (message.serverContent?.interrupted) {
      console.log('Interrupted!');
      if (this.sources.size > 0) {
          this.emitSpeakingChange(false);
          this.playCue('end');
      }
      
      this.sources.forEach(source => {
          try { source.stop(); } catch(e) {}
      });
      this.sources.clear();
      this.nextStartTime = 0;
    }

    // 3. Handle Transcript
    if (message.serverContent?.inputTranscription?.text) {
       this.onTranscriptUpdate?.({
           role: 'user',
           text: message.serverContent.inputTranscription.text,
           timestamp: Date.now(),
           isPartial: !message.serverContent.turnComplete 
       });
    }

    if (message.serverContent?.outputTranscription?.text) {
        this.onTranscriptUpdate?.({
            role: 'model',
            text: message.serverContent.outputTranscription.text,
            timestamp: Date.now(),
            isPartial: true
        });
    }
  }

  async disconnect() {
    // 1. Prioritize stopping audio to give immediate feedback
    this.isMuted = false;
    this.emitSpeakingChange(false);
    
    // Stop Microphone Stream
    if (this.stream) {
        this.stream.getTracks().forEach(track => track.stop());
        this.stream = null;
    }

    // Stop Script Processor
    if (this.scriptProcessor) {
        this.scriptProcessor.disconnect();
        this.scriptProcessor = null;
    }

    // Stop Input Source
    if (this.inputSource) {
        this.inputSource.disconnect();
        this.inputSource = null;
    }

    // Close Input Context
    if (this.inputAudioContext) {
        try { await this.inputAudioContext.close(); } catch(e) {}
        this.inputAudioContext = null;
    }

    // Stop Output Sources
    this.sources.forEach(s => {
        try { s.stop(); } catch(e) {}
    });
    this.sources.clear();
    this.nextStartTime = 0;
    
    // Close Output Context
    if (this.outputAudioContext) {
        try { await this.outputAudioContext.close(); } catch(e) {}
        this.outputAudioContext = null;
    }

    // 2. Close Session
    if (this.session) {
        const currentSession = this.session;
        this.session = null;
        try {
            const s = await currentSession;
            if (s.close) s.close();
        } catch (e) {
            console.warn("Error closing session:", e);
        }
    }
    
    // 3. Notify UI
    if (this.onDisconnect) this.onDisconnect();
  }

  private cleanup() {
     this.disconnect();
  }
}