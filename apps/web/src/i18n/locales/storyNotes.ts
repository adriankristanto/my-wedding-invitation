import type { Note } from "../../game/story";
import type { StoryPov } from "../../game/types";

export const storyNotes = {
  littleMemories: {
    title: "Little Memories",
    adrian:
      "Josephine remembers the talent show on our eighth-grade trip because she hurt her leg right before we went onstage. I was so busy worrying about the song that I don't remember any of it. Apparently, she's been paying attention to us for a lot longer than I have.",
    josephine:
      "I'd hurt my leg just before we went onstage for the talent show on our eighth-grade trip. I think that's why I still remember performing with him all these years later. Adrian, on the other hand, has absolutely no recollection of it."
  },
  gradeX: {
    title: "Grade X",
    adrian:
      "We were in the same multimedia club in tenth grade. Josephine asked if I wanted to join her group, and I turned her down because I wanted to be with my friends. I ended up doing every single assignment on my own. I regretted saying no for the rest of the semester.",
    josephine:
      "We both took multimedia in tenth grade. I remember learning how to shoot and edit videos. As for asking Adrian to join my group and getting rejected? I honestly don't remember that part."
  },
  keepInContact: {
    title: "Keep in Contact",
    adrian:
      "I was living in Malaysia when Josephine sent me a birthday message out of the blue. We hadn't spoken in ages, so I was really happy to hear from her. I replied. She took about a year to get back to me.",
    josephine:
      "I was just wishing an old friend a happy birthday. I had no idea we'd end up talking so much again. Adrian still brings up the time I took a year to reply to him. In my defence… actually, I don't have one."
  },
  howItStarted: {
    title: "How It Started",
    adrian:
      "By the time I was in Australia, Josephine had asked me to teach her how to code. Soon we were on Discord almost every day, playing games late into the night. Somewhere along the way, I started looking forward to those calls a little too much.",
    josephine:
      "I asked Adrian to teach me how to code. I'm still trying to figure out how a few coding lessons turned into talking to him every single day."
  },
  twoNewYears: {
    title: "Two New Years",
    adrian:
      "I called Josephine every day while I was in Switzerland so I could show her around. We even managed to take photos together, with her on my iPad screen. That year, we counted down to midnight twice. Once for Indonesia and again a few hours later for Switzerland.",
    josephine:
      "He called me every day from Switzerland and showed me all the places he visited. We celebrated New Year's together twice. I got up at six in the morning for his countdown. I'd do it again."
  },
  lunch: {
    title: "Lunch",
    adrian:
      "My dad had work in Jakarta, so the whole family came along. Josephine and I spent the day visiting the National Museum and Museum MACAN, stopping for photos whenever we could. I'd been working up the courage to ask her out all day. My family already knew. Josephine didn't.",
    josephine:
      "We went to a couple of museums, took lots of photos and spent the whole day together. I thought we were just having a nice day out in Jakarta. Apparently, everyone in his family knew something I didn't."
  },
  dinner: {
    title: "Dinner",
    adrian:
      "We tried natto for the first time that day. It took us about one bite to agree that we both hated it. Of all the things I could've picked for a romantic dinner.",
    josephine:
      "The natto was a crime. That is all I have to say about the natto."
  },
  oneHourCloser: {
    title: "One Hour Closer",
    adrian:
      "When Josephine got a job in Taiwan, our time difference went from three hours to two. I was pretty happy about getting that extra hour with her. Then I looked at the map. She'd actually moved farther away from me.",
    josephine:
      "I moved to Taiwan for work and somehow managed to get an hour closer to Adrian while moving even farther away from him. Long distance is funny like that."
  },
  challengeAccepted: {
    title: "Challenge Accepted",
    adrian:
      "I wanted to propose by the middle of 2026. There was just one problem. Josephine was convinced I'd never be able to surprise her. So I got her younger sister involved, and the two of us spent the next three months planning it behind her back.",
    josephine:
      "I told Adrian there was no way he could surprise me with a proposal. He'd have to ask me to dress up, and he never asks me to dress up. I'd know straight away. I was quite pleased with myself for figuring that out."
  },
  surpriseDinner: {
    title: "Surprise Dinner",
    adrian:
      "I wanted a restaurant with a direct view of Taipei 101. As it turned out, Josephine's younger sister had exactly the same restaurant in mind. The only way to get that view was to book the VIP room. So we did.",
    josephine:
      "My younger sister invited me to dinner at this really fancy restaurant. I took one look at how expensive it was and almost said no. I was trying to save money! Everyone eventually talked me into going. I'm so glad they did."
  }
} satisfies Record<Note, Record<StoryPov | "title", string>>;
