export const GREETING_PROMPT = "START THE LESSON";

export const CONTINUE_PROMPT = "CONTINUE";
export const PRESENCE_PROMPT = "CHECK_PRESENCE";
export const LIVE_RESUME_PROMPT = "I paused you. Pick up from the sentence where you were cut off.";
export const MINUTES_ENDING_PROMPT =
  "A note from the app, not from the learner: the learner's lesson minutes run out in about forty seconds. Finish kindly now, in two or three short sentences in the language you have been speaking: say that today's minutes are nearly over, name the one thing worth remembering, and say that their place is saved. Ask nothing and start nothing new.";
export const LIVE_FAREWELL_GRACE_MS = 12000;
export const LESSON_TURN_GRACE_MS = 9000;
export const LESSON_REST_AFTER_PAUSE_MS = 120000;
export const COUNTED_LESSON_REST_AFTER_PAUSE_MS = 20000;
export const LIVE_RECONNECT_GRACE_MS = 8000;
export const LIVE_RECONNECT_LIMIT = 3;
export const LIVE_RECONNECT_SETTLE_MS = 10000;
export const LIVE_PLAN_WAIT_MS = 9000;
export const LIVE_PLAN_STEP_WAIT_MS = 9000;
export const LIVE_WELCOME_WAIT_MS = 15000;
export const LIVE_WELCOME_POLL_MS = 120;
export const MIC_OPEN_TIMEOUT_MS = 10000;
export const LIVE_HEARING_HINT_MS = 12000;
export const LIVE_HEALTH_REPORT_LIMIT = 8;
export const LIVE_TEACHER_VIDEO_START_MS = 12000;
export const LIVE_TEACHER_VIDEO_WARM_MS = 120000;
export const LIVE_TEACHER_VIDEO_LAG_MS = 800;
export const LIVE_TEACHER_ROOM_LAG_MS = 900;
export const LIVE_TEACHER_ROOM_DEAF_MS = 300;
export const LIVE_TEACHER_VIDEO_WATCH_MS = 1500;
export const LIVE_TEACHER_VIDEO_FROZEN_CHECKS = 3;
export const DUPLEX_TEACHER_QUIET_MS = 1400;
export const DUPLEX_LEARNER_QUIET_MS = 1200;
export const DUPLEX_GREETING_WAIT_MS = 7000;
export const DUPLEX_LECTURE_PAUSE_MS = 900;
export const DUPLEX_THINKING_LIMIT_MS = 9000;
export const DUPLEX_TYPED_MOVE_MS = 4000;
export const DUPLEX_USAGE_REPORT_SECONDS = 20;
export const DUPLEX_START_WAIT_MS = 12000;
export const DUPLEX_ICE_WAIT_MS = 3000;
export const DUPLEX_CLOSE_GRACE_MS = 300;
export const DUPLEX_APPEND_TOKEN_BUDGET = 400;
export const DUPLEX_LINES_FOR_THE_DIRECTOR = 8;
export const GUESSED_OUTPUT_SEEN_MS = 1600;

export const PRESENCE_CHECK_AFTER_ROUNDS = 3;

export const MAX_LESSON_PAGES = 5;

export const CALL_RESUME_DELAY_MS = 350;

export const VOICE_AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: false
};

export const LIVE_AUDIO_CONSTRAINTS: MediaTrackConstraints = {
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true
};

export const VAD_POSITIVE_SPEECH_THRESHOLD = 0.5;
export const VAD_NEGATIVE_SPEECH_THRESHOLD = 0.35;
export const VAD_MIN_SPEECH_MS = 200;
export const VAD_REDEMPTION_MS = 900;
export const VAD_PRE_SPEECH_PAD_MS = 600;
export const VAD_ASSET_BASE = "https://cdn.jsdelivr.net/npm/@ricky0123/vad-web@0.0.30/dist/";
export const ORT_WASM_BASE = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.27.0/dist/";

export const ACCEPTED_UPLOAD_TYPES = ".pdf,application/pdf";
