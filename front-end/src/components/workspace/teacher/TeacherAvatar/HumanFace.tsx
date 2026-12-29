import { cx } from "@/lib/uiClasses";

const SKIN = "#f1c9a5";
const SKIN_SHADE = "#dfa57f";
const HAIR = "#3b2418";
export const HUMAN_SLEEVE = "#2b2a63";
export const HUMAN_SKIN = SKIN;
export const HUMAN_SKIN_EDGE = SKIN_SHADE;

/** Gradients for the human-like teacher. Ids are prefixed so both teachers can share a page. */
export function HumanDefs() {
  return (
    <defs>
      <linearGradient id="hm-skin" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f8dcc0" />
        <stop offset="70%" stopColor={SKIN} />
        <stop offset="100%" stopColor="#e3ae88" />
      </linearGradient>
      <linearGradient id="hm-hair" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#5a3a26" />
        <stop offset="100%" stopColor="#2a180f" />
      </linearGradient>
      <linearGradient id="hm-jacket" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#3d3b8a" />
        <stop offset="100%" stopColor="#23225a" />
      </linearGradient>
      <radialGradient id="hm-cheek" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#f08f7e" stopOpacity="0.4" />
        <stop offset="100%" stopColor="#f08f7e" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

/** Hair that falls behind the shoulders; drawn before the body. */
export function HumanHairBack() {
  return (
    <path
      d="M56 96 C 50 52, 76 38, 100 38 C 126 38, 150 52, 144 96 C 146 128, 152 150, 158 168 C 140 176, 60 176, 42 168 C 48 150, 54 128, 56 96 Z"
      fill="url(#hm-hair)"
    />
  );
}

export function HumanBody() {
  return (
    <>
      <path
        d="M28 220 C 36 182, 62 168, 88 164 L 100 176 L 112 164 C 138 168, 164 182, 172 220 Z"
        fill="url(#hm-jacket)"
      />
      <path d="M86 163 L 100 196 L 114 163 L 108 158 L 92 158 Z" fill="#fbf6ec" />
      <path d="M88 164 L 78 178 L 97 212 L 100 196 Z" fill="#33327a" />
      <path d="M112 164 L 122 178 L 103 212 L 100 196 Z" fill="#33327a" />
      <circle cx="126" cy="192" r="3.2" fill="#ffc93c" />
      <path d="M90 142 L 90 162 Q 100 172 110 162 L 110 142 Z" fill={SKIN_SHADE} />
    </>
  );
}

export function HumanHead({
  headAnimation,
  speaking,
  asleep,
  glance
}: {
  headAnimation: string;
  speaking: boolean;
  asleep: boolean;
  glance: boolean;
}) {
  return (
    <g className={cx("origin-[100px_110px]", headAnimation)}>
      <ellipse cx="60" cy="104" rx="5" ry="8" fill={SKIN_SHADE} />
      <ellipse cx="140" cy="104" rx="5" ry="8" fill={SKIN_SHADE} />
      <path
        d="M60 92 C 60 62, 78 50, 100 50 C 122 50, 140 62, 140 92 C 140 120, 126 150, 100 152 C 74 150, 60 120, 60 92 Z"
        fill="url(#hm-skin)"
      />
      <path
        d="M58 100 C 52 62, 74 42, 102 42 C 128 42, 148 60, 142 100 C 138 82, 128 70, 112 64 C 98 76, 76 80, 64 80 C 60 86, 58 92, 58 100 Z"
        fill="url(#hm-hair)"
      />
      <path d="M112 64 C 100 72, 84 78, 66 80" fill="none" stroke="#6b4630" strokeWidth="1" opacity="0.6" />
      <circle cx="76" cy="120" r="9" fill="url(#hm-cheek)" />
      <circle cx="124" cy="120" r="9" fill="url(#hm-cheek)" />
      <HumanEyes asleep={asleep} glance={glance} />
      <path d="M72 91 Q 82 86 91 90" stroke={HAIR} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M109 90 Q 118 86 128 91" stroke={HAIR} strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path
        d="M100 104 Q 97 118 95 122 Q 100 126 105 122"
        stroke="#c98a66"
        strokeWidth="1.5"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <HumanMouth speaking={speaking} />
    </g>
  );
}

function HumanEyes({ asleep, glance }: { asleep: boolean; glance: boolean }) {
  const pupil = {
    transform: glance ? "translate(-2.8px, 0.6px)" : "none",
    transition: "transform 400ms ease-out"
  };
  return (
    <>
      <g className={cx("transition-opacity duration-300", asleep && "opacity-0")}>
        {[82, 118].map((cx0) => (
          <g key={cx0} className="animate-blink origin-center">
            <path
              d={`M${cx0 - 8} 103 Q ${cx0} 95 ${cx0 + 8} 103 Q ${cx0} 109 ${cx0 - 8} 103 Z`}
              fill="#fff"
            />
            <g style={pupil}>
              <circle cx={cx0} cy="102.5" r="3.9" fill="#5b3b22" />
              <circle cx={cx0} cy="102.5" r="1.9" fill="#1c1410" />
              <circle cx={cx0 + 1.4} cy="101" r="1" fill="#fff" />
            </g>
            <path
              d={`M${cx0 - 8.5} 102.5 Q ${cx0} 94 ${cx0 + 8.5} 102.5`}
              fill="none"
              stroke={HAIR}
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </g>
        ))}
      </g>
      <g
        className={cx("opacity-0 transition-opacity duration-300", asleep && "opacity-100")}
        fill="none"
        stroke={HAIR}
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M74.5 102 Q 82 107 89.5 102" />
        <path d="M110.5 102 Q 118 107 125.5 102" />
      </g>
    </>
  );
}

function HumanMouth({ speaking }: { speaking: boolean }) {
  return (
    <g>
      <ellipse
        className={cx(
          "opacity-0 transform-fill origin-center",
          speaking && "animate-mouth-open opacity-100"
        )}
        cx="100"
        cy="136"
        rx="8"
        ry="3.2"
        fill="#5a1d1d"
        stroke="#c4574f"
        strokeWidth="1.6"
      />
      <g className={cx("opacity-100 transition-opacity duration-150", speaking && "opacity-0")}>
        <path d="M90 135 Q 95 132 100 134 Q 105 132 110 135 Q 100 138 90 135 Z" fill="#c4574f" />
        <path d="M90 135 Q 100 143 110 135 Q 100 138 90 135 Z" fill="#d9736a" />
      </g>
    </g>
  );
}
