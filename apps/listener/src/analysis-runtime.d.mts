export class AudioAnalysis {
  constructor(
    context: AudioContext,
    source: MediaStreamAudioSourceNode,
    callbacks: {
      onFrame: (frame: Record<string, unknown>) => void;
      onStatus: (status: string) => void;
    },
  );
  start(): Promise<void>;
  dispose(): void;
}
