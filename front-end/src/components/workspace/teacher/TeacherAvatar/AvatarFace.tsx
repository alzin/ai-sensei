import { cx } from "@/lib/uiClasses";
import type { TeacherLook } from "@/types";
import { HUMAN_SKIN, HUMAN_SKIN_EDGE, HUMAN_SLEEVE, HumanBody, HumanDefs, HumanHairBack, HumanHead } from "./HumanFace";

interface AvatarFaceProps {
  headAnimation: string;
  speaking: boolean;
  thinking: boolean;
  state: string;
  hands?: boolean;
  pointing?: boolean;
  look?: TeacherLook;
}

const headTurn = "origin-[100px_152px] transition-transform duration-500 ease-out";

export function AvatarFace({
  headAnimation,
  speaking,
  thinking,
  state,
  hands = false,
  pointing = false,
  look = "classic"
}: AvatarFaceProps) {
  const human = look === "human";
  // While pointing, the head turns toward the document on the teacher's left.
  const turnStyle = pointing ? { transform: "translate(-4px, 1px) rotate(-8deg)" } : undefined;
  return (
    <svg
      className={cx(
        "relative z-2 h-full w-full overflow-visible transition-[transform,filter] duration-220 ease-out filter-[drop-shadow(0_14px_26px_oklch(0.18_0.04_277/0.55))]",
        state === "idle" &&
          "filter-[drop-shadow(0_12px_22px_oklch(0.18_0.04_277/0.45))_saturate(0.95)]",
        thinking && "animate-think-bob"
      )}
      viewBox="0 0 200 220"
      xmlns="http://www.w3.org/2000/svg"
    >
      {human ? (
        <>
          <HumanDefs />
          <g className={headTurn} style={turnStyle}>
            <HumanHairBack />
          </g>
          <HumanBody />
          <g className={headTurn} style={turnStyle}>
            <HumanHead
              headAnimation={headAnimation}
              speaking={speaking}
              asleep={state === "idle"}
              glance={pointing}
            />
          </g>
        </>
      ) : (
        <>
          <FaceDefs />
          <Shoulders />
          <rect x="88" y="148" width="24" height="18" rx="6" fill="#e5b489" />
          <g className={headTurn} style={turnStyle}>
            <Head
              headAnimation={headAnimation}
              speaking={speaking}
              asleep={state === "idle"}
              glance={pointing}
            />
            <Antenna />
          </g>
        </>
      )}
      {hands ? (
        <Hands
          speaking={speaking}
          pointing={pointing}
          sleeve={human ? HUMAN_SLEEVE : SLEEVE}
          skin={human ? HUMAN_SKIN : SKIN}
          edge={human ? HUMAN_SKIN_EDGE : SKIN_EDGE}
        />
      ) : null}
    </svg>
  );
}

function FaceDefs() {
  return (
    <defs>
      <radialGradient id="face" cx="35%" cy="30%" r="80%">
        <stop offset="0%" stopColor="#fde3c8" />
        <stop offset="60%" stopColor="#f5c79b" />
        <stop offset="100%" stopColor="#d99a6a" />
      </radialGradient>
      <linearGradient id="hair" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#3a2a1f" />
        <stop offset="100%" stopColor="#1f1410" />
      </linearGradient>
      <linearGradient id="suit" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#3f7cc7" />
        <stop offset="100%" stopColor="#1f3f7a" />
      </linearGradient>
      <radialGradient id="cheek" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ff9b8a" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#ff9b8a" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

function Shoulders() {
  return (
    <>
      <path
        d="M30 220 C 40 175, 70 160, 100 160 C 130 160, 160 175, 170 220 Z"
        fill="url(#suit)"
      />
      <path d="M88 162 L100 178 L112 162 L108 200 L92 200 Z" fill="#f5f1ea" />
      <circle cx="100" cy="186" r="3.5" fill="#3f7cc7" />
    </>
  );
}

const SLEEVE = "#2a5290";
const SKIN = "#f5c79b";
const SKIN_EDGE = "#d99a6a";

interface HandColors {
  skin: string;
  edge: string;
}

/** An open hand, palm toward the viewer, drawn with its wrist at the origin. */
function OpenHand({ skin, edge, mirror = false }: HandColors & { mirror?: boolean }) {
  return (
    <g transform={mirror ? "scale(-1 1)" : undefined} fill={skin} stroke={edge} strokeWidth="0.9">
      <rect x="5.2" y="-10.5" width="3.6" height="9" rx="1.8" transform="rotate(38 7 -6)" />
      <rect x="-6.6" y="-21" width="3.1" height="10.5" rx="1.55" />
      <rect x="-3.3" y="-23.2" width="3.1" height="12.5" rx="1.55" />
      <rect x="0" y="-22.4" width="3.1" height="12" rx="1.55" />
      <rect x="3.3" y="-19.6" width="3.1" height="9.5" rx="1.55" />
      <rect x="-7.2" y="-13.5" width="14.2" height="14" rx="4.6" />
      <path d="M-3.6 -5.5 Q 0 -3.4 3.8 -6.2" fill="none" strokeWidth="0.7" opacity="0.7" />
    </g>
  );
}

/** A hand with the index finger stretched out, pointing along the negative x axis. */
function PointingHand({ skin, edge }: HandColors) {
  return (
    <g fill={skin} stroke={edge} strokeWidth="0.9" strokeLinejoin="round">
      <rect x="-27" y="-6.2" width="18" height="4.4" rx="2.2" />
      <rect x="-12" y="-7" width="13.5" height="13.5" rx="4.8" />
      <path d="M-11.4 -1.4 h5.6 M-11.2 1.8 h5.2 M-10.4 4.6 h4.4" fill="none" strokeWidth="0.8" strokeLinecap="round" />
      <rect x="-9.5" y="-10.2" width="9" height="4.2" rx="2.1" transform="rotate(-12 -5 -8)" />
    </g>
  );
}

/**
 * Two hands that talk while the teacher speaks. When a passage is highlighted
 * the hand on the document side stretches out and points at it. The document
 * sits to the left of the teacher on the lesson screen.
 */
function Hands({
  speaking,
  pointing,
  sleeve,
  skin,
  edge
}: HandColors & { speaking: boolean; pointing: boolean; sleeve: string }) {
  const talking = speaking && !pointing;
  const fade = "transition-opacity duration-200";
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <g className={cx(fade, "opacity-0", pointing && "opacity-100")}>
        <g className={cx(pointing && "animate-point-nudge")}>
          <path d="M50 190 Q 26 190 8 172" fill="none" stroke={sleeve} strokeWidth="14" />
          <g transform="translate(3 167) rotate(45)">
            <PointingHand skin={skin} edge={edge} />
          </g>
        </g>
      </g>
      <g className={cx(fade, "opacity-0", talking && "opacity-100")}>
        <g className={cx("transform-fill origin-bottom", talking && "animate-hand-talk")}>
          <path d="M60 217 Q 59 207 63 200" fill="none" stroke={sleeve} strokeWidth="13" />
          <g transform="translate(64 198) rotate(-10)">
            <OpenHand skin={skin} edge={edge} mirror />
          </g>
        </g>
      </g>
      <g className={cx(fade, "opacity-0", speaking && "opacity-100")}>
        <g
          className={cx(
            "transform-fill origin-bottom",
            speaking && "animate-hand-talk [animation-delay:-0.45s]"
          )}
        >
          <path d="M140 217 Q 141 207 137 200" fill="none" stroke={sleeve} strokeWidth="13" />
          <g transform="translate(136 198) rotate(10)">
            <OpenHand skin={skin} edge={edge} />
          </g>
        </g>
      </g>
    </g>
  );
}

function Antenna() {
  return (
    <g className="antenna">
      <line x1="100" y1="48" x2="100" y2="36" stroke="#2b1d15" strokeWidth="2" strokeLinecap="round" />
      <circle cx="100" cy="33" r="4" fill="#2dd4a4">
        <animate attributeName="opacity" values="1;0.4;1" dur="1.6s" repeatCount="indefinite" />
      </circle>
    </g>
  );
}

function Head({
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
      <circle cx="100" cy="100" r="52" fill="url(#face)" />
      <path
        d="M50 104 C 46 60, 72 42, 100 42 C 132 42, 156 62, 150 104 C 146 92, 138 86, 132 86 C 122 78, 108 76, 94 78 C 82 80, 74 80, 68 84 C 60 86, 54 94, 50 104 Z"
        fill="url(#hair)"
      />
      <ellipse cx="51" cy="104" rx="6" ry="9" fill="#e5b489" />
      <ellipse cx="149" cy="104" rx="6" ry="9" fill="#e5b489" />
      <circle cx="74" cy="116" r="9" fill="url(#cheek)" />
      <circle cx="126" cy="116" r="9" fill="url(#cheek)" />
      <Eyes asleep={asleep} glance={glance} />
      <Eyebrows />
      <Glasses />
      <Nose />
      <Mouth speaking={speaking} />
    </g>
  );
}

function Eyes({ asleep, glance }: { asleep: boolean; glance: boolean }) {
  const pupil = {
    transform: glance ? "translate(-2.4px, 0.8px)" : "none",
    transition: "transform 400ms ease-out"
  };
  return (
    <>
      <g className={cx("transition-opacity duration-300", asleep && "opacity-0")}>
        <g className="animate-blink origin-center">
          <ellipse cx="82" cy="102" rx="6.5" ry="7.5" fill="#fff" />
          <g style={pupil}>
            <circle cx="82" cy="103" r="3.4" fill="#1c1a17" />
            <circle cx="83.5" cy="101" r="1.1" fill="#fff" />
          </g>
        </g>
        <g className="animate-blink origin-center">
          <ellipse cx="118" cy="102" rx="6.5" ry="7.5" fill="#fff" />
          <g style={pupil}>
            <circle cx="118" cy="103" r="3.4" fill="#1c1a17" />
            <circle cx="119.5" cy="101" r="1.1" fill="#fff" />
          </g>
        </g>
      </g>
      <g
        className={cx("opacity-0 transition-opacity duration-300", asleep && "opacity-100")}
        fill="none"
        stroke="#2b1d15"
        strokeWidth="2.2"
        strokeLinecap="round"
      >
        <path d="M75.5 102 Q 82 107.5 88.5 102" />
        <path d="M111.5 102 Q 118 107.5 124.5 102" />
      </g>
    </>
  );
}

function Eyebrows() {
  return (
    <>
      <path d="M73 91 Q 82 87 91 91" stroke="#2b1d15" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      <path d="M109 91 Q 118 87 127 91" stroke="#2b1d15" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </>
  );
}

function Glasses() {
  return (
    <g fill="none" stroke="#1c1a17" strokeWidth="2">
      <circle cx="82" cy="102" r="11" />
      <circle cx="118" cy="102" r="11" />
      <path d="M93 102 L 107 102" />
      <path d="M71 99 L 60 96" />
      <path d="M129 99 L 140 96" />
    </g>
  );
}

function Nose() {
  return (
    <path
      d="M100 110 Q 96 122 100 126 Q 104 124 102 120"
      stroke="#b9805a"
      strokeWidth="1.6"
      fill="none"
      strokeLinecap="round"
    />
  );
}

function Mouth({ speaking }: { speaking: boolean }) {
  return (
    <g className="mouth">
      <ellipse
        className={cx(
          "opacity-0 transform-fill origin-center",
          speaking && "animate-mouth-open opacity-100"
        )}
        cx="100"
        cy="138"
        rx="9"
        ry="3"
        fill="#3a1a18"
      />
      <rect
        className={cx("opacity-100 transform-fill origin-center", speaking && "opacity-0")}
        x="92"
        y="137"
        width="16"
        height="2.4"
        rx="1.2"
        fill="#3a1a18"
      />
      <path
        className={cx("opacity-0", speaking && "animate-tongue-show opacity-100")}
        d="M94 139 Q 100 144 106 139 Z"
        fill="#d24a4a"
      />
    </g>
  );
}
