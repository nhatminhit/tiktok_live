import { EventEmitter } from 'events';
import { logger } from '../../utils/logger';
import { formatCommentForTTS } from '../../utils/helpers';

const log = logger.create('TTSService');

interface TTSQueueItem {
  id: string;
  text: string;
  voice: string;
  speed: number;
  volume: number;
}

export class TTSService extends EventEmitter {
  private queue: TTSQueueItem[] = [];
  private processing = false;
  private MsEdgeTTS: any = null;
  private OUTPUT_FORMAT: any = null;

  async init(): Promise<void> {
    try {
      const mod = await import('msedge-tts');
      this.OUTPUT_FORMAT = mod.OUTPUT_FORMAT;
      this.MsEdgeTTS = mod.MsEdgeTTS;
      log.info('TTS engine initialized');
    } catch (err: any) {
      log.error('Failed to init TTS: ' + (err?.message || err));
    }
  }

  async generateAudio(text: string, voice: string, speed: number, volume: number = 1): Promise<Buffer | null> {
    if (!this.MsEdgeTTS || !this.OUTPUT_FORMAT) {
      log.warn('TTS not available');
      return null;
    }
    if (!text || text.trim().length === 0) return null;

    // Retry up to 2 times on failure (msedge-tts has intermittent network errors)
    for (let attempt = 0; attempt < 3; attempt++) {
      const result = await this._tryGenerate(text, voice, speed, volume);
      if (result) return result;
      if (attempt < 2) await new Promise(r => setTimeout(r, 500));
    }
    return null;
  }

  private async _tryGenerate(text: string, voice: string, speed: number, volume: number): Promise<Buffer | null> {
    // Fresh instance each time to avoid state corruption
    const tts = new this.MsEdgeTTS();
    try {
      await tts.setMetadata(voice, this.OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);

      const volPct = volume >= 1
        ? `+${Math.round((volume - 1) * 100)}%`
        : `${Math.round((volume - 1) * 100)}%`;

      const { audioStream } = tts.toStream(text, {
        rate: `${Math.round((speed - 1) * 100)}%`,
        volume: volPct,
        pitch: '+0Hz',
      });

      const chunks: Buffer[] = [];
      return new Promise<Buffer | null>((resolve) => {
        const timeout = setTimeout(() => {
          audioStream.destroy();
          resolve(null);
        }, 30000);

        audioStream.on('data', (chunk: Buffer) => chunks.push(chunk));
        audioStream.on('end', () => {
          clearTimeout(timeout);
          resolve(chunks.length > 0 ? Buffer.concat(chunks) : null);
        });
        audioStream.on('error', (err: Error) => {
          clearTimeout(timeout);
          resolve(null);
        });
      });
    } catch {
      return null;
    }
  }

  enqueue(params: {
    id: string;
    content: string;
    displayName: string | null;
    ttsReadName: boolean;
    ttsPrefix: string;
    voice: string;
    speed: number;
    volume: number;
  }): string {
    const text = formatCommentForTTS(params.content, params.displayName, params.ttsReadName, params.ttsPrefix);
    if (!text) return '';

    this.queue.push({ id: params.id, text, voice: params.voice, speed: params.speed, volume: params.volume });
    this.processQueue().catch((err) => log.error('Queue error', err));
    return params.id;
  }

  private async processQueue(): Promise<void> {
    if (this.processing) return;
    this.processing = true;

    while (this.queue.length > 0) {
      const item = this.queue.shift()!;
      try {
        const buf = await this.generateAudio(item.text, item.voice, item.speed, item.volume);
        if (buf) this.emit('audio', { id: item.id, buffer: buf, voice: item.voice });
      } catch (err) {
        log.error(`TTS failed for ${item.id}`, err);
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    this.processing = false;
  }

  getQueueLength(): number { return this.queue.length; }
  clearQueue(): void { this.queue = []; }
}

let instance: TTSService | null = null;

export async function getTTSService(): Promise<TTSService> {
  if (!instance) {
    instance = new TTSService();
    await instance.init();
  }
  return instance;
}
