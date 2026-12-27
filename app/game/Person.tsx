// An original vector character. Its feet are at (0, 0); GSAP moves the parts by class.

export type Face = "happy" | "calm" | "worried" | "angry";

export type Look = {
  skin: string;
  hair: string;
  top: string;
  bottom: string;
  style: "girl" | "waiter" | "manager" | "chef";
};

const MOUTHS: Record<Face, string> = {
  happy: "M-11 -196 Q0 -183 11 -196",
  calm: "M-8 -193 Q0 -189 8 -193",
  worried: "M-8 -191 Q0 -195 8 -191",
  angry: "M-10 -188 Q0 -199 10 -188",
};

// How far the inner end of each eyebrow tilts.
const BROWS: Record<Face, number> = { happy: -6, calm: 0, worried: -14, angry: 18 };

export default function Person({ look, face }: { look: Look; face: Face }) {
  const { skin, hair, top, bottom, style } = look;
  const girl = style === "girl";
  return (
    <g className="body">
      {(["left", "right"] as const).map((side) => {
        const x = side === "left" ? -15 : 15;
        return (
          <g key={side} className={`leg ${side}`}>
            <path d={`M${x} -96 L${x} -12`} stroke={girl ? skin : bottom} strokeWidth="17" strokeLinecap="round" />
            <ellipse cx={x + 3} cy="-6" rx="15" ry="8" fill="#3b2a26" />
          </g>
        );
      })}

      {girl ? (
        <path d="M-27 -170 Q0 -180 27 -170 L45 -78 Q0 -66 -45 -78 Z" fill={top} />
      ) : (
        <path d="M-34 -170 Q0 -182 34 -170 L30 -90 L-30 -90 Z" fill={top} />
      )}
      {style === "waiter" && <path d="M-9 -172 L9 -172 L0 -130 Z M-10 -168 L10 -156 L10 -168 L-10 -156 Z" fill="#fff" />}
      {style === "chef" && <g fill="#94a3b8">{[-152, -134, -116].map((y) => <circle key={y} cx="0" cy={y} r="3.5" />)}</g>}
      {style === "manager" && <path d="M-7 -172 L7 -172 L9 -128 L0 -116 L-9 -128 Z" fill="#b91c1c" />}

      {(["left", "right"] as const).map((side) => {
        const s = side === "left" ? -1 : 1;
        return (
          <g key={side} className={`arm ${side}`}>
            <path d={`M${s * 27} -162 Q${s * 46} -136 ${s * 41} -108`} fill="none" stroke={girl ? skin : top} strokeWidth="13" strokeLinecap="round" />
            <circle cx={s * 41} cy="-105" r="8" fill={skin} />
          </g>
        );
      })}

      <g className="head">
        <rect x="-8" y="-190" width="16" height="20" fill={skin} />
        {girl && <path d="M-37 -218 Q-46 -170 -34 -164 L34 -164 Q46 -170 37 -218 Z" fill={hair} />}
        <circle cx="0" cy="-212" r="33" fill={skin} />
        <path
          d={girl ? "M-35 -208 Q-36 -252 0 -250 Q36 -252 35 -208 Q24 -232 6 -234 Q-8 -218 -35 -208 Z" : "M-33 -218 Q-30 -252 0 -250 Q32 -252 33 -218 Q14 -236 -33 -218 Z"}
          fill={hair}
        />
        {style === "chef" && (
          <path d="M-30 -238 Q-48 -262 -22 -268 Q-20 -290 0 -282 Q20 -290 22 -268 Q48 -262 30 -238 Z" fill="#fff" stroke="#cbd5e1" strokeWidth="2" />
        )}
        <g className="eyes">
          <ellipse cx="-12" cy="-212" rx="3.6" ry="4.6" fill="#2b1d18" />
          <ellipse cx="12" cy="-212" rx="3.6" ry="4.6" fill="#2b1d18" />
          <circle cx="-10.8" cy="-213.6" r="1.3" fill="#fff" />
          <circle cx="13.2" cy="-213.6" r="1.3" fill="#fff" />
        </g>
        <g stroke={hair} strokeWidth="3.5" strokeLinecap="round">
          <path d="M-19 -223 L-6 -223" transform={`rotate(${BROWS[face]} -12 -223)`} />
          <path d="M6 -223 L19 -223" transform={`rotate(${-BROWS[face]} 12 -223)`} />
        </g>
        <circle cx="-21" cy="-200" r="5.5" fill="#f87171" opacity={face === "angry" ? 0.75 : 0.3} />
        <circle cx="21" cy="-200" r="5.5" fill="#f87171" opacity={face === "angry" ? 0.75 : 0.3} />
        <path d={MOUTHS[face]} fill="none" stroke="#7c2d12" strokeWidth="3.5" strokeLinecap="round" />
      </g>
    </g>
  );
}
