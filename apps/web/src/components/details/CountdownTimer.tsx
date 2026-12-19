import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  WEDDING_END_OF_DAY_ISO,
  WEDDING_START_ISO
} from "../../utils/calendar";

type TimeLeft =
  | {
      phase: "upcoming";
      days: number;
      hours: number;
      minutes: number;
      seconds: number;
    }
  | { phase: "today" }
  | { phase: "past" };

const START_TIMESTAMP = new Date(WEDDING_START_ISO).getTime();
const END_OF_DAY_TIMESTAMP = new Date(WEDDING_END_OF_DAY_ISO).getTime();

const getTimeLeft = (now: number): TimeLeft => {
  if (now >= END_OF_DAY_TIMESTAMP) {
    return { phase: "past" };
  }

  // if now is after the start timestamp but before the end of day timestamp (guarded by the above), it means it's the wedding day
  if (now >= START_TIMESTAMP) {
    return { phase: "today" };
  }

  const diff = START_TIMESTAMP - now;
  const totalSeconds = Math.floor(diff / 1000);
  // 86400 seconds in a day
  const days = Math.floor(totalSeconds / 86400);
  // why use %? the difference may not be cleanly divisible by days, there will be like X days + Y unit -> we need to process Y to get hours, minutes, seconds
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { phase: "upcoming", days, hours, minutes, seconds };
};

const padTwo = (value: number) => {
  return String(value).padStart(2, "0");
};

const CountdownTimer = () => {
  const { t } = useTranslation();
  const [timeLeft, setTimeLeft] = useState<TimeLeft>(() =>
    getTimeLeft(Date.now())
  );

  useEffect(() => {
    const intervalId = setInterval(() => {
      setTimeLeft(getTimeLeft(Date.now()));
    }, 1000);

    return () => {
      clearInterval(intervalId);
    };
  }, []);

  if (timeLeft.phase === "today") {
    return (
      <p className="mt-6 font-accent text-xl text-ink italic">
        {t("details.countdown.today")}
      </p>
    );
  }

  if (timeLeft.phase === "past") {
    return (
      <p className="mt-6 max-w-xs font-accent text-lg text-ink italic">
        {t("details.countdown.past")}
      </p>
    );
  }

  const units = [
    { value: String(timeLeft.days), label: t("details.countdown.days") },
    { value: padTwo(timeLeft.hours), label: t("details.countdown.hours") },
    { value: padTwo(timeLeft.minutes), label: t("details.countdown.mins") },
    { value: padTwo(timeLeft.seconds), label: t("details.countdown.secs") }
  ];

  return (
    <div
      className="mt-6 grid w-full max-w-xs grid-cols-4 gap-2"
      aria-label={t("details.countdownLabel")}
    >
      {units.map((unit) => (
        <div
          key={unit.label}
          className="flex flex-col items-center rounded-2xl border border-ink/25 px-2 py-3"
        >
          <span className="font-display text-2xl text-ink tabular-nums">
            {unit.value}
          </span>
          <span className="mt-1 text-[10px] font-bold tracking-widest text-muted uppercase">
            {unit.label}
          </span>
        </div>
      ))}
    </div>
  );
};

export default CountdownTimer;
