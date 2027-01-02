export const TEACHER_VOICE_SAMPLE_RATE = 16000;
const PROCESSOR_NAME = "teacher-voice-tap";

const PROCESSOR_SOURCE = `
class TeacherVoiceTap extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.chunk = new Int16Array(options.processorOptions.chunkSamples);
    this.filled = 0;
  }
  process(inputs) {
    const samples = inputs[0] && inputs[0][0];
    if (!samples) return true;
    for (let index = 0; index < samples.length; index += 1) {
      this.chunk[this.filled] = Math.max(-32768, Math.min(32767, Math.round(samples[index] * 32767)));
      this.filled += 1;
      if (this.filled === this.chunk.length) {
        const full = this.chunk.slice().buffer;
        this.port.postMessage(full, [full]);
        this.filled = 0;
      }
    }
    return true;
  }
}
registerProcessor("${PROCESSOR_NAME}", TeacherVoiceTap);
`;

export class TeacherVoiceTap {
  private context: AudioContext | null = null;
  private node: AudioWorkletNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private closed = false;

  constructor(
    private readonly onChunk: (pcm: Uint8Array) => void,
    private readonly chunkSamples: number
  ) { }

  async start(): Promise<void> {
    const context = new AudioContext({ sampleRate: TEACHER_VOICE_SAMPLE_RATE });
    this.context = context;
    const module = URL.createObjectURL(
      new Blob([PROCESSOR_SOURCE], { type: "application/javascript" })
    );
    try {
      await context.audioWorklet.addModule(module);
    } finally {
      URL.revokeObjectURL(module);
    }
    await context.resume();
    if (this.closed) return;
    const node = new AudioWorkletNode(context, PROCESSOR_NAME, {
      processorOptions: { chunkSamples: this.chunkSamples }
    });
    node.port.onmessage = (event: MessageEvent<ArrayBuffer>) => {
      if (!this.closed) this.onChunk(new Uint8Array(event.data));
    };
    this.keepSendingSilence(context, node);
    this.node = node;
  }

  listen(track: MediaStreamTrack): boolean {
    const context = this.context;
    const node = this.node;
    if (this.closed || !context || !node) return false;
    this.source?.disconnect();
    const source = context.createMediaStreamSource(new MediaStream([track]));
    source.connect(node);
    this.source = source;
    return true;
  }

  close(): void {
    this.closed = true;
    this.source?.disconnect();
    this.source = null;
    this.node = null;
    void this.context?.close().catch(() => { });
    this.context = null;
  }

  // The video session is closed after 30 s without any audio, so silence is sent between voices
  private keepSendingSilence(context: AudioContext, node: AudioWorkletNode): void {
    const silence = context.createConstantSource();
    silence.offset.value = 0;
    silence.connect(node);
    silence.start();
  }
}
