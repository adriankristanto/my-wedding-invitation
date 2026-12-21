import { cue, incomingCall } from "../../audio/sound";
import { wishPages } from "./wishPages";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode
} from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import type { PublicCharacterDto } from "@my-wedding-invitation/shared";
import adrian from "../../assets/game/story/call-adrian.webp";
import josephine from "../../assets/game/story/call-josephine.webp";
import hand from "../../assets/game/story/hand.webp";
import { couple } from "../../wedding";
import weddingLogo from "../../assets/wedding-logo.svg";
import telephone from "../../assets/game/story/telephone.webp";
import hangup from "../../assets/game/story/hangup.webp";
import city from "../../assets/game/story/proposal-city.webp";
import floor from "../../assets/game/story/proposal-floor.webp";
import light from "../../assets/game/story/light.webp";
import kneeling from "../../assets/game/story/kneeling.webp";
import surprise from "../../assets/game/story/surprise.webp";
import portrait from "../../assets/game/story/portrait.webp";
import heart from "../../assets/game/story/heart.webp";
import mail from "../../assets/game/story/mail.webp";
import { StoryDialog } from "./StoryDialog";
import { GuestAvatar } from "./GuestAvatar";
import Credits from "../Credits";
import "./story.css";

type CloseProps = { onClose: () => void };
type ExitProps = CloseProps & { rsvpTo: string };

function ExitActions({
  rsvpTo,
  onClose,
  ending = false
}: ExitProps & { ending?: boolean }) {
  const { t } = useTranslation();
  const base =
    "flex min-h-12 w-full cursor-pointer items-center justify-center rounded-xl border-2 py-2 font-extrabold";
  return (
    <div
      className={`flex w-full flex-col gap-2 ${ending ? "text-sm" : "text-[clamp(0.875rem,3.8vw,1.0625rem)]"}`}
    >
      <Link
        to={rsvpTo}
        className={
          base +
          (ending
            ? " border-white bg-white text-ink uppercase"
            : " border-[#353548] bg-[#353548] text-white")
        }
      >
        <span className="inline-block">
          {t(ending ? "game.rsvpNow" : "game.toRsvp")}
        </span>
      </Link>
      <button type="button" className={base} onClick={onClose}>
        <span className="inline-block">{t("game.return")}</span>
      </button>
    </div>
  );
}

export function QuitDialog(props: ExitProps) {
  const { t } = useTranslation();
  return (
    <StoryDialog label={t("game.rsvp")} onClose={props.onClose}>
      <div className="relative mx-auto my-12 w-[max(15rem,67%)] max-w-[92%] rounded-xl bg-white px-[4.5%] pt-[12%] pb-5 text-center shadow-xl">
        <img
          className="absolute top-0 left-1/2 w-1/4 -translate-1/2"
          src={mail}
          alt=""
        />
        <p className="mb-4 font-accent text-[clamp(0.875rem,3.8vw,1.0625rem)] leading-tight text-balance italic">
          {t("game.quit")}
        </p>
        <ExitActions {...props} />
      </div>
    </StoryDialog>
  );
}

function Dialogue({
  eyebrow,
  name,
  message,
  progress,
  children,
  onNext
}: {
  eyebrow?: string;
  name: string;
  message: ReactNode;
  progress?: string;
  children: ReactNode;
  onNext: () => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onNext}
      className="press-fade mx-auto grid max-h-[min(65dvh,25rem)] min-h-44 w-[calc(100%-1.5rem)] cursor-pointer grid-cols-[auto_minmax(0,1fr)] gap-x-4 overflow-y-auto overscroll-contain rounded-3xl border-2 border-neutral-300 bg-white px-4 text-left shadow-lg min-[390px]:w-[92%] min-[390px]:gap-x-5 min-[390px]:px-5"
    >
      {children}
      <span className="flex min-w-0 flex-col gap-2 wrap-anywhere">
        <span className="bg-white pt-5">
          {eyebrow && (
            <span className="block text-xs font-semibold text-muted">
              {eyebrow}
            </span>
          )}
          <strong className="block text-base leading-snug font-extrabold uppercase">
            {name}
          </strong>
        </span>
        <span className="relative text-sm leading-relaxed font-medium whitespace-pre-line text-ink">
          {message}
        </span>
        <span className="sticky bottom-0 mt-auto bg-white pt-2 pb-5 text-right text-xs font-bold text-muted">
          {progress && <span className="float-left">{progress}</span>}
          {t("game.next")} ▸
        </span>
      </span>
    </button>
  );
}

export function GuestDialog({
  guest,
  onClose
}: CloseProps & { guest: PublicCharacterDto }) {
  const probe = useRef<HTMLSpanElement>(null);
  const { t } = useTranslation();
  const wish = guest.wishMessage?.trim() || t("game.guestJoined");
  const [pages, setPages] = useState([wish]);
  // Track a position in the wish so rotating the phone doesn't skip text.
  const [offset, setOffset] = useState(0);
  useLayoutEffect(() => {
    const node = probe.current;
    if (!node) return;
    const measure = () => {
      if (!node.clientWidth) return;
      setPages(
        wishPages(wish, (candidate) => {
          node.textContent = candidate;
          return node.scrollHeight <= node.clientHeight;
        })
      );
      node.textContent = "";
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    document.fonts.addEventListener("loadingdone", measure);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [wish]);

  let page = 0;
  let end = pages[0]?.length ?? 0;
  while (end <= offset && page + 1 < pages.length) {
    page++;
    end += pages[page]?.length ?? 0;
  }
  return (
    <StoryDialog label={guest.name} onClose={onClose}>
      <div className="mt-auto mb-[8%] pt-6">
        <Dialogue
          eyebrow={t("game.guestLabel")}
          name={guest.name}
          message={
            <>
              <span
                className="invisible absolute inset-0 overflow-hidden"
                aria-hidden="true"
              >
                <span ref={probe} className="block h-[3lh] overflow-hidden" />
              </span>
              <span aria-live="polite">{pages[page]?.trim()}</span>
            </>
          }
          progress={
            pages.length > 1 ? page + 1 + " / " + pages.length : undefined
          }
          onNext={() => (end < wish.length ? setOffset(end) : onClose())}
        >
          <span className="relative w-[clamp(5rem,22vw,6rem)] overflow-hidden">
            <GuestAvatar
              guest={guest}
              className="absolute top-1.5 left-0 h-auto w-full"
            />
          </span>
        </Dialogue>
      </div>
    </StoryDialog>
  );
}

function Caller({
  name,
  src,
  children
}: {
  name: string;
  src: string;
  children: ReactNode;
}) {
  return (
    <div className="relative aspect-[960/566] overflow-hidden">
      <img className="size-full" src={src} alt="" />
      <span className="absolute top-[4%] left-[3%] flex items-center gap-1 rounded-full bg-ink px-2 py-1 text-[9px] font-bold text-white uppercase">
        <span className="size-2 rounded-full bg-lime-400" />
        {name}
      </span>
      {children}
    </div>
  );
}

function CallMessage({
  turn,
  onShown,
  children
}: {
  turn: number;
  onShown?: () => void;
  children: ReactNode;
}) {
  return (
    <li
      onAnimationStart={() => {
        if (turn > 1) cue("pop");
      }}
      onAnimationEnd={onShown}
      style={{ animationDelay: (turn - 1) * 1200 + "ms" }}
    >
      <div>
        <span>{children}</span>
      </div>
    </li>
  );
}

export function VideoCall({
  onClose,
  onReceive
}: CloseProps & { onReceive: () => void }) {
  const { t } = useTranslation();
  const [received, receive] = useState(false);
  const [conversationOver, setConversationOver] = useState(false);
  const [showHint, setShowHint] = useState(false);
  useLayoutEffect(() => {
    if (received) {
      cue("connect");
      return;
    }
    incomingCall(true);
    return () => incomingCall(false);
  }, [received]);
  useLayoutEffect(() => {
    if (!received || conversationOver) return;
    // Revealing all messages completes this call even if motion returns later.
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    function finishIfReduced() {
      if (reduced.matches) setConversationOver(true);
    }
    finishIfReduced();
    reduced.addEventListener("change", finishIfReduced);
    return () => reduced.removeEventListener("change", finishIfReduced);
  }, [received, conversationOver]);
  useEffect(() => {
    if (!conversationOver) return;
    const timer = window.setTimeout(() => setShowHint(true), 1500);
    return () => window.clearTimeout(timer);
  }, [conversationOver]);
  function endCall() {
    if (received) cue("disconnect");
    onClose();
  }
  return (
    <StoryDialog
      label={t(received ? "game.callTitle" : "game.incoming")}
      onClose={endCall}
    >
      {received ? (
        <div className="video-call mx-auto my-3 w-[min(89%,57dvh)] overflow-hidden rounded-3xl bg-ink shadow-lg">
          <h2 className="px-3 py-2 text-center text-xs font-bold text-white uppercase">
            {t("game.callTitle")}
          </h2>
          <div className="call-panels" data-complete={conversationOver}>
            <Caller name={t("game.adrianName")} src={adrian}>
              <img
                className="story-wave absolute top-[58.2%] left-[14.21%] w-[17.86%] origin-bottom"
                src={hand}
                alt=""
              />
              <ol className="call-messages [&_span]:bg-yellow-100">
                <CallMessage turn={2}>{t("game.reply")}</CallMessage>
                <CallMessage turn={4} onShown={() => setConversationOver(true)}>
                  {t("game.wish")}
                </CallMessage>
              </ol>
            </Caller>
            <Caller name={t("game.josephineName")} src={josephine}>
              <ol className="call-messages [&_span]:bg-sky-100">
                <CallMessage turn={1}>{t("game.greeting")}</CallMessage>
                <CallMessage turn={3}>{t("game.invitation")}</CallMessage>
              </ol>
            </Caller>
          </div>
          <div className="@container flex justify-center py-3">
            <button
              type="button"
              className="end-call press-icon relative cursor-pointer rounded-full"
              data-complete={conversationOver}
              aria-label={t("game.endCall")}
              onClick={endCall}
            >
              <img className="size-11 rounded-full" src={hangup} alt="" />
              {showHint && (
                <span className="end-call-hint absolute top-1/2 right-[calc(100%+1rem)] w-max max-w-[calc(50cqi-2.875rem)] -translate-y-1/2 rounded-lg bg-white px-2 py-1.5 text-[13px] leading-4 font-bold text-balance text-ink shadow-md @max-[320px]:px-1 @max-[320px]:text-xs">
                  {t("game.endCallHint")}
                </span>
              )}
            </button>
          </div>
        </div>
      ) : (
        <div className="mx-auto flex w-[92%] max-w-sm items-center gap-2.5 rounded-2xl bg-white p-3 text-sm font-bold shadow-xl">
          <img
            src={weddingLogo}
            alt={couple}
            className="h-auto w-12 shrink-0"
          />
          <span className="flex-1 leading-snug text-balance">
            {t("game.incoming")}
          </span>
          <button
            type="button"
            className="receive-call flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-[#39872a] px-4 max-[360px]:px-2.5 max-[360px]:text-xs font-extrabold tracking-wider text-white uppercase shadow-md"
            onClick={() => {
              onReceive();
              receive(true);
            }}
          >
            {t("game.receive")}
            <img src={telephone} alt="" className="size-4" />
          </button>
        </div>
      )}
    </StoryDialog>
  );
}

export function Proposal(props: ExitProps) {
  const { t } = useTranslation();
  const [accepted, accept] = useState(false);
  return (
    <StoryDialog
      label={t(accepted ? "game.yes" : "game.adrianName")}
      onClose={props.onClose}
    >
      {accepted ? (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-linear-to-b from-ink to-[#353548] px-[7%] py-3 tall:py-[7%] text-center text-white">
          <h2 className="text-xs font-extrabold tracking-[.3em] uppercase">
            {t("game.thanks")}
          </h2>
          <div className="relative w-full rounded-[2.5rem] border-2 border-rosegold bg-[#353548] px-[11%] pt-7 pb-5 tall:pt-10 tall:pb-7">
            <strong className="absolute top-0 left-1/2 -translate-1/2 rounded-full bg-linear-to-r from-rosegold to-[#ffeed0] px-[min(1.25rem,5vw)] py-1 text-sm font-black whitespace-nowrap text-[#87321e] uppercase">
              {t("game.yes")}
            </strong>
            <p className="text-sm font-bold">{t("game.ending")}</p>
            <p className="mt-2 font-accent text-[clamp(18px,5.7vw,24px)] leading-tight whitespace-pre-line italic">
              {t("game.completeStory")}
            </p>
            <img
              src={heart}
              className="mx-auto my-3 tall:my-5 max-h-[clamp(3rem,100dvh_-_30rem,28dvh)] w-full object-contain ending-heart"
              alt=""
            />
            <ExitActions {...props} ending />
          </div>
          <Credits compact />
        </div>
      ) : (
        <div className="flex min-h-dvh flex-col items-center justify-center bg-[#29294d]">
          <div className="w-full bg-linear-to-r from-rosegold to-[#ffeed0] py-1.5 text-center text-xs font-bold text-[#87321e] uppercase">
            {t("game.chapterLabel", { number: 5 })}
          </div>
          <div className="relative flex w-full flex-1 flex-col justify-end overflow-hidden bg-[#df9059]">
            <div className="relative min-h-56 w-full flex-1 bg-[#29294d]">
              <img
                className="absolute top-0 h-full w-full object-cover object-bottom"
                src={city}
                alt=""
              />
              {/* Fit the artwork to the space left above the dialogue. */}
              <div className="absolute inset-0 [container-type:size]">
                <div className="absolute inset-x-0 bottom-0 mx-auto aspect-[1080/1230] w-full max-w-[calc(100cqh*1080/1230)]">
                  <img
                    className="absolute top-[81%] left-1/2 w-[max(100%,min(100vw,28rem))] max-w-none -translate-x-1/2"
                    src={floor}
                    alt=""
                  />
                  <img
                    className="absolute bottom-0 left-[7.7%] h-[100cqh] w-[84.6%] mix-blend-soft-light"
                    src={light}
                    alt=""
                  />
                  <img
                    className="absolute bottom-0 right-[20.7%] w-[22.9%] -scale-x-100 [--entrance:70%] motion-safe:animate-[arrive_1.2s_ease-out_both]"
                    src={surprise}
                    alt=""
                  />
                  <img
                    className="absolute left-[19.5%] bottom-[1.3%] w-[35.6%] -scale-x-100 motion-safe:animate-[arrive_1.6s_ease-out_both]"
                    src={kneeling}
                    alt=""
                  />
                </div>
              </div>
            </div>
            <div className="relative mt-[5%] mb-[9%]">
              <Dialogue
                name={t("game.adrianName")}
                message={t("game.proposal")}
                onNext={() => {
                  cue("yes");
                  accept(true);
                }}
              >
                <span className="relative w-[clamp(5.25rem,20vw,5.5rem)] overflow-hidden">
                  <img
                    className="absolute inset-x-0 top-[10%] h-auto w-full"
                    src={portrait}
                    alt=""
                  />
                </span>
              </Dialogue>
            </div>
          </div>
        </div>
      )}
    </StoryDialog>
  );
}
