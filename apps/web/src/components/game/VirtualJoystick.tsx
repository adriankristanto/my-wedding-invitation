import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp
} from "lucide-react";
import type { Direction, MoveVector } from "../../game/types";

const TRAVEL_RATIO = 0.25;
const HIGHLIGHT_THRESHOLD = 0.25;

type VirtualJoystickProps = {
  onChange: (vector: MoveVector) => void;
};

type KnobOffset = {
  x: number;
  y: number;
};

const getDominantDirection = (vector: MoveVector): Direction | null => {
  if (Math.hypot(vector.x, vector.y) < HIGHLIGHT_THRESHOLD) {
    return null;
  }
  if (Math.abs(vector.y) >= Math.abs(vector.x)) {
    return vector.y < 0 ? "up" : "down";
  }
  return vector.x < 0 ? "left" : "right";
};

const GUIDE_CHEVRONS: readonly {
  direction: Direction;
  positionClass: string;
  Icon: typeof ChevronUp;
}[] = [
  {
    direction: "up",
    positionClass: "col-start-2 row-start-1",
    Icon: ChevronUp
  },
  {
    direction: "left",
    positionClass: "col-start-1 row-start-2",
    Icon: ChevronLeft
  },
  {
    direction: "right",
    positionClass: "col-start-3 row-start-2",
    Icon: ChevronRight
  },
  {
    direction: "down",
    positionClass: "col-start-2 row-start-3",
    Icon: ChevronDown
  }
];

const VirtualJoystick = ({ onChange }: VirtualJoystickProps) => {
  const { t } = useTranslation();
  const padRef = useRef<HTMLDivElement>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [knob, setKnob] = useState<KnobOffset>({ x: 0, y: 0 });
  const [activeDir, setActiveDir] = useState<Direction | null>(null);

  const resetStick = useCallback(() => {
    activePointerIdRef.current = null;
    setIsDragging(false);
    setKnob({ x: 0, y: 0 });
    setActiveDir(null);
    onChange({ x: 0, y: 0 });
  }, [onChange]);

  const updateFromClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const pad = padRef.current;
      if (!pad) return;

      const rect = pad.getBoundingClientRect();
      const maxTravel = Math.max(1, rect.width * TRAVEL_RATIO);
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const rawDx = clientX - centerX;
      const rawDy = clientY - centerY;
      const dist = Math.hypot(rawDx, rawDy);
      const clampedDist = Math.min(dist, maxTravel);
      const ratio = dist > 0 ? clampedDist / dist : 0;

      const clampedX = rawDx * ratio;
      const clampedY = rawDy * ratio;
      const normalized: MoveVector = {
        x: clampedX / maxTravel,
        y: clampedY / maxTravel
      };

      setKnob({ x: clampedX, y: clampedY });
      setActiveDir(getDominantDirection(normalized));
      onChange(normalized);
    },
    [onChange]
  );

  // Never leave the stick stuck if the browser window loses focus mid-drag
  useEffect(() => {
    window.addEventListener("blur", resetStick);
    return () => window.removeEventListener("blur", resetStick);
  }, [resetStick]);

  return (
    <div
      ref={padRef}
      role="group"
      aria-label={t("game.dpadLabel")}
      onPointerDown={(event) => {
        event.preventDefault();
        activePointerIdRef.current = event.pointerId;
        setIsDragging(true);
        event.currentTarget.setPointerCapture?.(event.pointerId);
        updateFromClientPoint(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        if (activePointerIdRef.current !== event.pointerId) return;
        event.preventDefault();
        updateFromClientPoint(event.clientX, event.clientY);
      }}
      onPointerUp={(event) => {
        if (activePointerIdRef.current !== event.pointerId) return;
        resetStick();
      }}
      onPointerCancel={(event) => {
        if (activePointerIdRef.current !== event.pointerId) return;
        resetStick();
      }}
      onLostPointerCapture={() => {
        if (activePointerIdRef.current !== null) {
          resetStick();
        }
      }}
      className="pointer-events-auto relative grid size-20 shrink-0 cursor-grab touch-none grid-cols-3 grid-rows-3 place-items-center rounded-[22px] border-2 border-surface bg-[#e4e4e7]/90 p-1 shadow-lg select-none active:cursor-grabbing min-[390px]:size-24 min-[390px]:rounded-[26px] min-[390px]:p-1.5"
    >
      {/* Flat directional guide chevrons etched onto the joystick track */}
      {GUIDE_CHEVRONS.map(({ direction, positionClass, Icon }) => {
        const isActive = activeDir === direction;
        return (
          <span
            key={direction}
            aria-hidden="true"
            className={`pointer-events-none flex items-center justify-center transition-colors ${positionClass} ${
              isActive ? "text-ink/85" : "text-ink/35"
            }`}
          >
            <Icon className="size-3.5 stroke-[2.75] min-[390px]:size-4" />
          </span>
        );
      })}

      {/* Draggable analog thumbstick knob */}
      <span
        aria-hidden="true"
        data-joystick-knob="true"
        style={{
          transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`
        }}
        className={`pointer-events-none col-start-2 row-start-2 z-10 size-9 rounded-full border border-[#d4d4dc] bg-surface shadow-[0_3px_0_#b8b8c2,0_6px_14px_rgba(35,35,48,0.22)] min-[390px]:size-10 ${
          isDragging ? "" : "transition-transform duration-150 ease-out"
        }`}
      />
    </div>
  );
};

export default VirtualJoystick;
