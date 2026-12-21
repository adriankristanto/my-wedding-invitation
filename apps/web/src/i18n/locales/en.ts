import { storyNotes } from "./storyNotes";
import { couple, wedding, weddingDetails } from "../../wedding";

const { groom, bride } = wedding;
const details = weddingDetails("en-GB");

export const en = {
  pageTitle: `${couple}'s Wedding Invitation`,
  skipToContent: "Skip to main content",
  nav: {
    homeLinkLabel: "Back to invitation home",
    languageButtonLabel: "Change language",
    muteLabel: "Mute audio",
    unmuteLabel: "Unmute audio"
  },
  loading: {
    open: "Tap to open invitation",
    withMusic: "Opens with music",
    muted: "Opens muted",
    status: "Loading your invitation..."
  },
  hero: {
    photoAlt: `${groom.first} and ${bride.first} embracing on the beach at sunset`,
    shortcuts: "Invitation shortcuts",
    greeting: "Dear",
    welcomeBody:
      "We’re getting married! We’d love to have you with us as we promise to spend our lives together. It would mean so much to celebrate with you.",
    playCta: "Play our story",
    rsvpCta: "RSVP",
    myRsvpCta: "My RSVP & Wishes",
    weddingDetailsLink: "Wedding Details",
    galleryLink: "Gallery"
  },
  reset: {
    outdated:
      "The game was reset in another tab. Reload to save new progress. Finish any forms before reloading.",
    failed:
      "We couldn’t reset the game in this browser. Try again or continue without resetting.",
    continue: "Continue without reloading"
  },
  credits: {
    label: "Credits",
    builtBy: "Built by",
    designedBy: "Designed by",
    madeWithLove: "Made with love"
  },
  notifications: {
    dismiss: "Dismiss notification",
    review: "Review",
    rsvpSaved: "Your RSVP was saved.",
    wishSaved: "Thank you! Your wish was saved.",
    avatarSaved: "Your avatar was saved.",
    rsvpConflict:
      "Your RSVP or seat limit changed. Review the updated form before saving.",
    rsvpError: "We couldn't save your RSVP.",
    wishError: "We couldn't save your wish.",
    avatarError: "We couldn't save your avatar."
  },
  errors: {
    textTooLong: "Limit: {{count}} characters.",
    textTooLarge: "Please shorten this text.",
    missingTokenTitle: "Personal Invitation Required",
    missingTokenBody:
      "Please open the personal invitation link shared with you to view your wedding invitation.",
    notFoundTitle: "Invitation Not Found",
    notFoundBody:
      "We couldn't find an invitation matching this link. Please double-check the link you received.",
    genericTitle: "Something Went Wrong",
    genericBody:
      "We couldn't load your invitation right now. Please try again.",
    routeLoadBody:
      "We couldn't load this page right now. Please reload or return to your invitation.",
    reload: "Reload page",
    backHome: "Back to invitation",
    retry: "Try again"
  },
  details: {
    ...details,
    schedule: "Wedding schedule",
    gallery: "Engagement photo gallery",
    countdownLabel: "Countdown to wedding day",
    sunsetAlt: `${groom.first} and ${bride.first} embracing at sunset`,
    calendarDescription: `Holy Matrimony at ${details.matrimonyLocation} (${details.matrimonyTime}) followed by Wedding Reception at ${details.receptionLocation} (${details.receptionTime}). Google Maps Link: {{url}}`,
    eyebrow: "You are invited to",
    title: `The Wedding of ${couple}`,
    groomLabel: "The Groom",
    groomParents: `The beloved son of Mr. ${groom.father} & Mrs. ${groom.mother}`,
    brideLabel: "The Bride",
    brideParents: `The beloved daughter of Mr. ${bride.father} & Mrs. ${bride.mother}`,
    story: {
      photo1Alt: `${groom.first} and ${bride.first} standing hand in hand beneath a waterfall`,
      photo2Alt: `${groom.first} and ${bride.first} smiling forehead to forehead`,
      photo3Alt: `${groom.first} and ${bride.first}'s hands intertwined with a red thread`,
      photo4Alt: `${groom.first} and ${bride.first} embracing in a sunlit rice terrace`,
      caption1Line1: "Once miles apart",
      caption1Line2: "Now we are together",
      caption2Line1: "Two souls",
      caption2Line2: "One love",
      caption3Line1: "Intertwined",
      caption3Line2: "To destiny",
      caption4Line1: "Celebrating",
      caption4Line2: "Our forever"
    },
    celebrateEyebrow: "Celebrate with us",
    weddingDayTitle: "The Wedding Day",
    quote:
      "“Where our vows are spoken, our promises entwined, and our love celebrated.”",
    venueTitle: "Venue Location",
    openMaps: "Open in Google Maps",
    matrimonyTitle: "Holy Matrimony",
    receptionTitle: "Wedding Reception",
    saveTheDateEyebrow: "Save the date",
    countdown: {
      days: "Days",
      hours: "Hours",
      mins: "Mins",
      secs: "Secs",
      today: "Today is the day!",
      past: "Happily ever after. Thank you for celebrating with us!"
    },
    saveToCalendar: "Save to calendar"
  },
  rsvp: {
    eyebrow: "RSVP",
    title: "Kindly Confirm Your Attendance",
    confirmedTitle: "Your RSVP Is Confirmed",
    unsavedTitle: "Unsaved Changes",
    savedResponse: "Last saved RSVP: {{response}}",
    confirmedSubtitle: "Need to make changes? Update your response below.",
    question: "Will you be attending?",
    yesOption: "YES!",
    noOption: "No",
    yesMessage: "Great, we can’t wait to see you!",
    noMessage: "We’ll miss you!",
    submitHint: "Please submit your RSVP below.",
    updateHint: "To save changes, update your RSVP below.",
    seatsLabel: "Number of guests attending",
    seatsPlaceholder: "Select number of guests",
    seatsRequired: "Please select the number of guests attending.",
    oneSeat: "{{count}} guest",
    seatsReserved: "{{count}} guests",
    confirmCount: "Please confirm how many guests will be attending.",
    seatsHint:
      "This invitation is for a party of up to {{count}}, including you.",
    dietaryLabel: "Food allergies or dietary restrictions",
    dietaryPlaceholder: "Please write here (optional) ...",
    submit: "Submit your RSVP",
    updateSubmit: "Update your RSVP",
    submitting: "Submitting...",
    viewConfirmedLink: "View Wishes & Avatar",
    selectRequired: "Please select whether you will be attending.",
    validationError: "Please check your input and try again."
  },
  confirmed: {
    pagination: "Guest wishes pagination",
    eyebrow: "RSVP",
    title: "Thank You for Confirming Your RSVP",
    unconfirmedTitle: "We’d Love to Hear From You",
    rsvpPendingNotice: "Saving your latest RSVP update...",
    retryRsvpCta: "Review & retry RSVP",
    responsePrefix: "Your response:",
    attendingYes: "Attending",
    attendingNo: "Unable to attend",
    notConfirmedYet: "Not yet confirmed",
    attendanceSummary: "Guests attending: {{count}}",
    seatsSummary: "Seats reserved for you: {{count}}",
    dietarySummary: "Dietary notes: {{notes}}",
    changePrompt: "Wish to change your response?",
    unconfirmedPrompt: "Haven’t responded yet?",
    changeCta: "Change your RSVP here",
    rsvpNowCta: "Confirm your RSVP here",
    wishEyebrow: "Leave us a message",
    wishTitle: "Wedding Wish",
    wishSubtitle:
      "As we begin our forever, may your wishes and prayers become part of our story.",
    wishLabel: "Your wedding wish",
    wishPlaceholder: "Please write your wishes here ...",
    wishSubmit: "Submit message",
    wishUpdate: "Update message",
    wishSubmitting: "Sending...",
    wishValidationError: "Please write a message.",
    guestsHeading: "Wishes from our guests",
    wishesLoading: "Loading guest wishes...",
    wishesEmpty: "Be the first to leave us a wedding wish!",
    wishesLoadError: "We couldn't load guest wishes right now.",
    previousPage: "Previous page",
    nextPage: "Next page",
    avatarEyebrow: "Your avatar",
    avatarTitle: "Join Us in The Game",
    avatarBody:
      "Create your avatar to join our story! Guests can tap it to see your name and any wish you’ve shared.",
    savedAvatarBody:
      "Other guests can tap your avatar in the game to see your name and any wish you’ve shared.",
    createAvatarCta: "Create my avatar",
    editAvatarCta: "Edit my avatar",
    retryAvatarCta: "Review & retry avatar",
    avatarPendingNotice: "Saving your avatar...",
    playGameCta: "Directly play the game",
    yourAvatarBadge: "You",
    avatarShelfLabel:
      "Customizable wedding guest avatars parading across the stage"
  },
  avatar: {
    tones: {
      fair: "Fair",
      peach: "Light peach",
      warm: "Warm beige",
      brown: "Medium brown",
      deep: "Deep brown",
      golden: "Golden tan"
    },
    colors: {
      ivory: "Ivory",
      sage: "Sage green",
      gold: "Mustard gold",
      pink: "Rose pink",
      teal: "Ocean teal",
      red: "Crimson red",
      brown: "Chestnut brown",
      charcoal: "Charcoal black"
    },
    hairStyles: {
      spiky: "Spiky short",
      pompadour: "Swept back",
      curly: "Curly afro",
      bob: "Shoulder bob",
      long: "Long straight",
      pigtails: "Twin pigtails",
      parted: "Center parted",
      buzz: "Short buzz",
      bun: "Side bun"
    },
    accessories: {
      flower: "Flower",
      scarf: "Scarf",
      glasses: "Glasses",
      helmet: "Helmet",
      foxMask: "Fox mask",
      quokkaMask: "Quokka mask",
      beard: "Beard",
      mustache: "Mustache"
    },
    createTitle: "Create Your Avatar",
    editTitle: "Edit Your Avatar",
    closeLabel: "Close avatar customizer",
    tabsLabel: "Avatar customization categories",
    tabSkinHair: "Skin & Hair",
    tabOutfit: "Outfit",
    tabAccessories: "Accessories",
    previewLabel: "Live preview of your custom wedding avatar",
    randomize: "Randomize",
    skinToneHeading: "Choose skintone",
    hairHeading: "Choose hair style & color",
    hairStyleGroupLabel: "Hair styles",
    hairColorGroupLabel: "Hair colors",
    topColorHeading: "Choose top color",
    bottomHeading: "Choose bottom type & color",
    bottomTypeGroupLabel: "Bottom garment type",
    bottomTrousers: "Trousers",
    bottomSkirt: "Skirts",
    bottomColorGroupLabel: "Bottom colors",
    shoesColorHeading: "Choose shoes color",
    accessoriesHeading: "Choose accessories",
    accessoriesHint:
      "A mask or helmet replaces other face accessories. You can keep the scarf on.",
    nextCta: "Next",
    createCta: "Create my avatar",
    saveCta: "Save my avatar",
    savingCta: "Saving...",
    validationError: "Please check your avatar choices and try again."
  },
  game: {
    guide: {
      skip: "Skip",
      skipLabel: "Skip tutorial",
      replay: "Replay tutorial",
      move: "Tap the path to walk, or drag the joystick.",
      arrow: "Follow the arrow to find {{name}}.",
      thread: "Follow the red thread to find {{name}}.",
      camera: "Tap the camera to collect a memory.",
      collectible: "Tap the glowing item to collect a memory.",
      npc: "Meet our wedding guests! Tap one to see their name and any wish they’ve shared.",
      memories: "Find your discoveries in Our Memories.",
      interact: "Tap Interact to continue.",
      partner: "Tap {{name}} to continue."
    },
    found: "Found {{number}}/{{total}}",
    guestLabel: "Wedding guest",
    guestJoined: "This guest joined our story.",
    discovered: "You have found a collectible!",
    secretFound: "You have found a SECRET collectible!",
    discoverHint: "Saved to “Our Memories”.",
    continue: "Continue",
    readMemory: "Read memory",
    storyFound: "New story!",
    tapRead: "Tap to read",
    sparkleHint: "Walk past sparkling objects to discover our stories.",
    hardHat: "Hard hat",
    next: "Click to continue",
    collectibles: "Collectibles",
    storyNotes: "Story notes",
    wishes: "Wishes",
    close: "Close",
    back: "Back",
    locked: "Memory to Unlock",
    secret: "Secret",
    notesHint:
      "As you journey through the game, you’ll unlock more story notes, each revealing a little more about our journey together!",
    wishesHint:
      "Wishes and messages from other guests are displayed here throughout the game.",
    stories: storyNotes,
    unread: "Unread memories: {{total}}",
    newNote: "New",
    discoveredNotes: "Stories discovered",
    perspective: "Perspective",
    chapters: {
      ch1: "How We Met",
      ch2: "Before the Confession",
      ch3: "The Confession",
      ch4: "Long Distance",
      ch5: "The Proposal"
    },
    encounterStory:
      "It all began with an ordinary encounter, one neither of us knew would become so meaningful. A simple hello turned into conversations, laughter, and a curiosity to know each other better. Little did we know, that moment was the beginning of a story we would spend a lifetime writing together.",
    collectibleStories: {
      camera: { title: "First Encounter", body: "$t(game.encounterStory)" },
      laptop: {
        title: "Teach Me to Code",
        body: `${bride.first} asked ${groom.first} to teach her how to code while he was in Australia. Pretty soon we were on Discord almost every day, staying up late playing games. We’re still not sure how much coding we actually got done.`
      },
      car: {
        title: `In ${bride.first}’s Car`,
        body: `On 16 January 2025, we ended up in the car park of the hotel where ${groom.first}’s family was staying. ${groom.first} had rehearsed what he wanted to say. Sitting next to ${bride.first} in her car, he forgot the whole thing. Somehow he still managed to ask her to be his girlfriend. She said yes.`
      },
      ticket: {
        title: "Two Tickets to YOASOBI",
        body: `When ${groom.first} gave ${bride.first} two YOASOBI tickets for Christmas, she had no idea he planned to ask her to be his girlfriend at the concert. Then he realized he’d be flying back to Australia just days later. He asked in January instead, so by the time we saw YOASOBI in Jakarta, we were already a couple.`
      },
      ring: {
        title: "Flowers This Time",
        body: `${bride.first} spent most of 31 May 2026 wondering why ${groom.first} hadn’t called. He’d landed in Taiwan that morning and was trying to keep it a surprise. That evening, with Taipei 101 in view, he asked her to marry him. This time he remembered the flowers.`
      },
      kiss: {
        title: "The Wedding Kiss",
        body: `We’ve said goodnight to each other on a screen more times than we can count. On ${details.weddingDate}, two years to the day after that conversation in the car, we get to kiss as husband and wife. We’re so glad you’re part of our story.`
      }
    },
    camera: "Camera",
    laptop: "Laptop",
    car: "Red car",
    ticket: "Ticket",
    ring: "Ring and bouquet",
    kiss: "Kiss",
    quit: "Leave the game and go to the RSVP page?",
    toRsvp: "Go to RSVP page",
    return: "Back to the game",
    incoming: "Incoming video call...",
    receive: "Receive",
    endCallHint: "Tap to close",
    endCall: "End call",
    callTitle: "LDR Video Call",
    greeting: "How’s Switzerland?",
    reply: "It’s beautiful here!",
    invitation: "So jealous! Take me there!",
    wish: "Wish you were here too! 🇨🇭",
    proposal: `Surprise! ${bride.first}, I love you and I want you to be my forever.\n\nWill you marry me?`,
    thanks: "Thank you for playing",
    yes: "She said yes!",
    ending: "Our story continues",
    completeStory: "Come celebrate with us\nat our wedding",
    rsvpNow: "RSVP Now",
    selectEyebrow: "Choose your",
    selectTitle: "Perspective",
    adrianName: groom.first,
    josephineName: bride.first,
    adrianPov: `${groom.first}’s POV`,
    josephinePov: `${bride.first}’s POV`,
    selectCaption: `Follow our story through ${groom.first}’s or ${bride.first}’s eyes.`,
    playCta: "Play this story",
    chapterLabel: "Chapter {{number}}",
    loadingMap: "Loading the next chapter…",
    mapFailed: "Couldn’t load the next chapter.",
    loadingWorld: "Preparing the story...",
    loadErrorTitle: "Unable to load the story",
    loadErrorMessage:
      "Some game assets couldn't be downloaded. Please check your connection and try again.",
    engineErrorMessage:
      "The game engine couldn't be loaded. Please reload the page to try again.",
    unsupportedTitle: "Browser not supported",
    unsupportedMessage:
      "Your browser doesn't support the graphics needed for the story game. You can still view the wedding details and RSVP.",
    retryCta: "Try again",
    reloadCta: "Reload page",
    goToRsvpCta: "Go to RSVP",
    stageHeading: "{{pov}} — Chapter {{number}}",
    switchPovCta: "Switch POV",
    ourMemories: "Our Memories",
    rsvp: "RSVP",
    interact: "Interact",
    noInteraction: "No Interaction",
    dpadLabel: "Movement controls"
  }
} as const;

type Translated<T> = {
  [K in keyof T]: T[K] extends string ? string : Translated<T[K]>;
};
export type Translation = Translated<typeof en>;
