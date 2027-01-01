import type { CardPalette, DailyPost, FilterPreset, LanguageOption, PhotoAsset, PhotoKey, PostFormat, WeekDayPlan } from "../types";

export const STARTER_PHOTOS: Record<PhotoKey, PhotoAsset> = {
  cafe: {
    key: "cafe",
    label: "Golden Cafe",
    locationLabel: "Outdoor Bistro",
    src: "/src/assets/images/insta_cafe_golden_1798719870411.jpg",
    alt: "Smiling 23-year-old woman holding an iced latte at a sunlit outdoor cafe",
    suggestedNiche: "Cafe & Lifestyle",
    moodNote: "Warm afternoon light · effortless linen",
  },
  street: {
    key: "street",
    label: "City Street OOTD",
    locationLabel: "Sidewalk Walk",
    src: "/src/assets/images/insta_street_ootd_1798719872089.jpg",
    alt: "Confident woman walking in a beige blazer and high-waisted denim on a city sidewalk",
    suggestedNiche: "Fashion & OOTD",
    moodNote: "Soft daylight · crisp blazer look",
  },
  ethnic: {
    key: "ethnic",
    label: "Pastel Ethnic",
    locationLabel: "Sunlit Balcony",
    src: "/src/assets/images/insta_ethnic_glam_1798719871035.jpg",
    alt: "Woman smiling in a pastel sage-green chikankari kurta on a flower-filled balcony",
    suggestedNiche: "Desi Glam & Ethnic",
    moodNote: "Morning glow · chikankari & jhumkas",
  },
  morning: {
    key: "morning",
    label: "Morning Desk",
    locationLabel: "Home Corner",
    src: "/src/assets/images/insta_morning_aesthetic_1798719872360.jpg",
    alt: "Sunlit minimalist flat-lay with iced matcha, linen journal, daisies, and sunglasses",
    suggestedNiche: "Soft Life & Routine",
    moodNote: "Window shadows · matcha & journal",
  },
  sunset: {
    key: "sunset",
    label: "Sunset Terrace",
    locationLabel: "Rooftop View",
    src: "/src/assets/images/insta_sunset_terrace_1798719872335.jpg",
    alt: "Woman standing on a rooftop terrace overlooking pastel sunset clouds",
    suggestedNiche: "Self-Love & Reflections",
    moodNote: "Golden rim light · calm evening sky",
  },
  travel: {
    key: "travel",
    label: "Coastal Breeze",
    locationLabel: "Seaside Wall",
    src: "/src/assets/images/insta_coastal_travel_1798719872495.jpg",
    alt: "Woman laughing in a white cotton sundress beside turquoise sea water",
    suggestedNiche: "Travel & Weekend",
    moodNote: "Crisp coastal sun · vacation mood",
  },
};

export const PHOTO_LIST: PhotoAsset[] = Object.values(STARTER_PHOTOS);

export const NICHES = [
  "Cafe & Lifestyle",
  "Fashion & OOTD",
  "Relatable 20s",
  "Desi Glam & Ethnic",
  "Self-Love & Career",
  "Travel & Weekend",
  "Soft Life & Routine",
  "Fitness & Glow",
] as const;

export const MOODS = [
  "Witty & Relatable",
  "Soft & Poetic",
  "Bold & Confident",
  "Minimal Cool-Girl",
  "Desi Tadka",
  "Reflective & Real",
] as const;

export const LANGUAGES: LanguageOption[] = ["Hinglish", "English", "Hindi"];

export const FORMATS: PostFormat[] = ["Photo Post", "Reel", "Carousel", "Story Series"];

export const FILTER_PRESETS: FilterPreset[] = [
  { id: "natural", name: "Natural", brightness: 100, contrast: 100, saturate: 100, sepia: 0, warmth: 0 },
  { id: "golden", name: "Golden Hour", brightness: 105, contrast: 106, saturate: 112, sepia: 14, warmth: 16 },
  { id: "film", name: "Film Warm", brightness: 102, contrast: 96, saturate: 92, sepia: 18, warmth: 12 },
  { id: "matte", name: "Soft Matte", brightness: 106, contrast: 90, saturate: 88, sepia: 6, warmth: 4 },
  { id: "crisp", name: "Crisp Chic", brightness: 103, contrast: 114, saturate: 104, sepia: 0, warmth: -2 },
  { id: "bw", name: "Editorial B&W", brightness: 104, contrast: 118, saturate: 0, sepia: 0, warmth: 0 },
];

export const CARD_PALETTES: CardPalette[] = [
  {
    id: "linen",
    name: "Linen Ivory",
    bg: "#F8F6F2",
    bgSecondary: "#ECE8E0",
    text: "#181715",
    muted: "#6B655D",
    accent: "#C83254",
  },
  {
    id: "obsidian",
    name: "Midnight Ink",
    bg: "#121214",
    bgSecondary: "#1D1D21",
    text: "#F7F7F5",
    muted: "#A4A4AD",
    accent: "#E8607E",
  },
  {
    id: "rose",
    name: "Rose Paper",
    bg: "#FCF2F4",
    bgSecondary: "#F5DFE4",
    text: "#221317",
    muted: "#7A525D",
    accent: "#B02344",
  },
  {
    id: "sage",
    name: "Sage Mist",
    bg: "#EFF3EF",
    bgSecondary: "#DCE4DC",
    text: "#172018",
    muted: "#576559",
    accent: "#2D5237",
  },
  {
    id: "espresso",
    name: "Warm Slate",
    bg: "#262321",
    bgSecondary: "#342F2C",
    text: "#FAF5EE",
    muted: "#B5ACA3",
    accent: "#E2A679",
  },
];

export const CURATED_DAILY_STARTERS: Omit<DailyPost, "id" | "createdAt" | "dateKey" | "status">[] = [
  {
    title: "Iced Coffee & Soft Boundaries",
    hookLine: "23 ki age mein peace hi asli luxury hai.",
    overlayText: "Main character era: quiet & consistent",
    caption:
      "Pehle lagta tha har plan ko haan bolna zaroori hai. Ab lagta hai apni energy bachana hi asli glow up hai.\n\nAaj ka agenda: iced latte, ek achhi playlist, aur bina kisi guilt ke apna time.\n\nTumhara non-negotiable self-care rule kya hai?",
    altCaption: "Good lighting, cold coffee, and zero unnecessary drama.",
    hashtags: [
      "#DesiCreator",
      "#23AndThriving",
      "#HinglishCaptions",
      "#CafeAestheticIndia",
      "#SoftLifeIndia",
      "#MainCharacterEnergy",
      "#IndianLifestyle",
      "#GoldenHourVibes",
      "#Relatable20s",
      "#CoffeeDateSolo",
      "#SelfLoveClub",
      "#DailyVibeCheck",
    ],
    firstComment: "Sach batana — aaj tumhe solo coffee date zyada pasand hai ya bestie hangout?",
    bestTime: "6:30 PM – 8:00 PM IST",
    photoKey: "cafe",
    niche: "Cafe & Lifestyle",
    language: "Hinglish",
    mood: "Soft & Poetic",
    format: "Photo Post",
    photoGuide: {
      outfit: "Ivory or beige oversized linen shirt with sleeves rolled up, delicate gold hoops, and minimal stacked rings.",
      pose: "Hold your iced coffee close to chest level, lean slightly forward over the table, and look softly past the camera mid-smile.",
      lighting: "Sit near outdoor foliage around 4:45–5:30 PM for dappled golden hour light on your face without harsh shadows.",
      location: "A quiet corner table at an outdoor cafe with wooden chairs and soft blurred greenery in the background.",
      editingTip: "Bump warmth +10, slightly lift shadows (+15), lower highlights (-12), and add subtle film grain (+8).",
      imagePrompt:
        "Candid editorial portrait of a stylish 23-year-old Indian woman at a sunlit outdoor minimalist cafe, ivory linen shirt, gold hoops, holding an iced latte, dappled golden hour sunlight through green leaves, shallow depth of field, 35mm film aesthetic, natural skin texture, no text.",
    },
    reelIdea: {
      audioVibe: "Slow indie-Hindi acoustic loop or soft lo-fi beat",
      duration: "11 seconds",
      scenes: [
        "0–3s: Close-up pouring espresso/milk into ice glass with crisp natural sound.",
        "3–7s: Slow pan of you sitting down, tucking hair behind ear, looking out calmly.",
        "7–11s: Candid laugh over coffee with on-screen text: '23 ki sabse badi seekh: peace > noise.'",
      ],
    },
    storyIdeas: [
      "Poll sticker: Solo cafe date or 3-hour bestie gossip session?",
      "Question box: Tell me one tiny thing that made your day better today.",
    ],
    carouselSlides: [
      "23 ki age mein jo peace deta hai, wahi luxury hai.",
      "Har message ka instant reply dena zaroori nahi hota.",
      "Apna weekend apne mood ke hisaab se plan karna seekho.",
      "Aaj ke liye itna hi: good coffee, soft light, zero rush.",
    ],
  },
  {
    title: "Beige Blazer, Big Goals",
    hookLine: "Jab outfit sorted ho, confidence apne aap bolta hai.",
    overlayText: "Romanticising ordinary weekdays",
    caption:
      "Mid-week slump ka sabse simple ilaj? Apne favourite denim pe blazer daalo aur aise chalo jaise har kaam sorted ho.\n\nSacchi bolu toh 23 mein aadhi life figurout nahi hui hai, par style aur coffee game on point hai.\n\nSave this for your next effortless weekday look.",
    altCaption: "Half figuring life out, fully enjoying the outfit.",
    hashtags: [
      "#IndianFashionBlogger",
      "#OOTDIndia",
      "#StreetStyleIndia",
      "#BlazerOutfits",
      "#EffortlessChic",
      "#23YearOldDiaries",
      "#CasualChicIndia",
      "#MinimalistFashion",
      "#WorkwearInspo",
      "#GirlBossEnergy",
      "#MumbaiStreetStyle",
      "#EverydayStyle",
    ],
    firstComment: "Blazer + jeans combo ko 10 mein se kitne marks doge?",
    bestTime: "12:30 PM – 2:00 PM IST",
    photoKey: "street",
    niche: "Fashion & OOTD",
    language: "Hinglish",
    mood: "Bold & Confident",
    format: "Photo Post",
    photoGuide: {
      outfit: "Tailored beige linen blazer over a fitted white ribbed tee, vintage straight-fit blue denim, tan mini tote, and ankle boots or loafers.",
      pose: "Take a natural mid-stride step toward the camera, looking slightly off-frame with relaxed shoulders and a bright genuine smile.",
      lighting: "Bright overcast daylight or open shade on a clean sidewalk so outfit textures stay crisp with zero squinting.",
      location: "A tree-lined lane with clean light facades, cafe awnings, or textured stone pavement.",
      editingTip: "Boost contrast (+8), keep saturation slightly muted (-6), and sharpen blazer texture gently.",
      imagePrompt:
        "Editorial street style photograph of a confident 23-year-old Indian woman walking down a charming sunlit city sidewalk, beige blazer, white tee, vintage blue jeans, structured mini leather tote, soft overcast light, crisp fashion lookbook photography, no text.",
    },
    reelIdea: {
      audioVibe: "Upbeat chic groove with clean snare transitions",
      duration: "12 seconds",
      scenes: [
        "0–3s: Shoes stepping onto pavement with quick beat cut.",
        "3–6s: Over-the-shoulder walk adjusting blazer cuff.",
        "6–9s: Close-up of tote bag & delicate gold jewelry detail.",
        "9–12s: Confident smile turning back to camera — text: '3-piece uniform I live in.'",
      ],
    },
    storyIdeas: [
      "Emoji slider: How badly do you need a beige blazer in your closet?",
      "Quiz sticker: Guess the total budget of this full look?",
    ],
    carouselSlides: [
      "The 3-piece formula when you have 'nothing to wear'.",
      "01. One structured neutral blazer (beige or charcoal).",
      "02. Crisp white ribbed tee + high-waisted straight jeans.",
      "03. Small structured bag that makes every walk look editorial.",
    ],
  },
  {
    title: "Pastel Kurta & Balcony Breeze",
    hookLine: "Simple cotton kurta aur jhumke — koi competition nahi.",
    overlayText: "Grace in the smallest mornings",
    caption:
      "Kuch din heavy glam ki zaroorat nahi hoti. Bas ek pastel chikankari kurta, chhote silver jhumke, aur balcony ki fresh hawa.\n\nHar trend pass ho jaata hai, par aisa effortless desi grace hamesha timeless lagta hai.\n\nComment '🌿' agar tumhe bhi simple ethnic looks zyada pasand hain.",
    altCaption: "Soft cotton, silver jhumkas, and zero hurry.",
    hashtags: [
      "#ChikankariLove",
      "#EthnicOOTD",
      "#DesiAesthetic",
      "#KurtaStyle",
      "#IndianGirlStyle",
      "#JhumkaLove",
      "#SimpleEthnic",
      "#BalconyMornings",
      "#PastelVibes",
      "#DesiGirlFeed",
      "#EffortlessEthnic",
      "#TimelessStyle",
    ],
    firstComment: "Team Western fits ya Team Pastel Kurta + Jhumkas?",
    bestTime: "9:30 AM – 11:00 AM IST",
    photoKey: "ethnic",
    niche: "Desi Glam & Ethnic",
    language: "Hinglish",
    mood: "Soft & Poetic",
    format: "Photo Post",
    photoGuide: {
      outfit: "Pastel sage-green cotton chikankari kurta, tiny bindi, oxidized silver jhumkas, and soft naturally curled hair.",
      pose: "Stand relaxed beside plants or a railing, holding a terracotta pot or lightly adjusting your sleeve, laughing slightly off-camera.",
      lighting: "Clean 8:30–10:00 AM natural daylight bouncing off light walls for fresh, glowing skin.",
      location: "A sunlit whitewashed balcony or terrace garden with bougainvillea and potted greens.",
      editingTip: "Slightly cool the greens, keep skin tones warm and natural, lift whites gently for an airy morning feel.",
      imagePrompt:
        "Graceful sunlit portrait of a 23-year-old Indian woman wearing a pastel sage-green cotton chikankari kurta with delicate silver jhumkas on a bright whitewashed balcony with terracotta pots and pink bougainvillea, diffused morning light, joyful natural smile, no text.",
    },
    reelIdea: {
      audioVibe: "Gentle flute / unplugged Bollywood acoustic melody",
      duration: "10 seconds",
      scenes: [
        "0–3s: Adjusting silver jhumkas beside window light.",
        "3–6s: Walking onto balcony past pink bougainvillea.",
        "6–10s: Candid laugh looking sideways with soft morning breeze.",
      ],
    },
    storyIdeas: [
      "Poll sticker: Jhumkas or Hoops for everyday kurtas?",
      "Question box: Drop your favourite online kurta brand!",
    ],
    carouselSlides: [
      "Why simple cotton kurtas never go out of style.",
      "Light embroidery + natural morning light = instant glow.",
      "One pair of oxidized silver jhumkas elevates everything.",
      "Save this for your next effortless Sunday look.",
    ],
  },
  {
    title: "Slow Morning Reset Checklist",
    hookLine: "Subah phone se pehle 20 minute sirf apne liye.",
    overlayText: "Your morning sets the tone",
    caption:
      "Jab subah seedha notifications dekh kar shuru hoti hai, poora din rushed lagta hai.\n\nIss week try kiya: 20 mins journaling, iced matcha, fresh flowers, aur window ki dhoop. Result? Brain fog aadha ho gaya.\n\nSave karo aur kal subah se ek small habit try karo.",
    altCaption: "Less scrolling before breakfast, more sunlight.",
    hashtags: [
      "#MorningRoutineIndia",
      "#SlowMornings",
      "#ThatGirlRoutine",
      "#AestheticFlatlay",
      "#JournalPrompts",
      "#MatchaLoverIndia",
      "#SoftLiving",
      "#20sGlowUp",
      "#MindfulMornings",
      "#SelfCareChecklist",
      "#CleanGirlAesthetic",
      "#DailyReset",
    ],
    firstComment: "Subah uthte hi pehla kaam — paani, coffee, ya seedha phone scroll?",
    bestTime: "8:00 AM – 9:30 AM IST",
    photoKey: "morning",
    niche: "Soft Life & Routine",
    language: "Hinglish",
    mood: "Minimal Cool-Girl",
    format: "Carousel",
    photoGuide: {
      outfit: "Keep it hand-only or cozy white cotton sleepwear / linen lounge sleeves if entering the frame.",
      pose: "Clean flat-lay styled with open journal, gold pen, iced drink, sunglasses, and small daisy vase with blind shadows cutting across.",
      lighting: "Direct morning window sun filtered through blinds to create crisp editorial shadow lines.",
      location: "White cotton bedsheet or neutral matte dining table right next to a bright window.",
      editingTip: "Keep whites crisp, lower orange saturation slightly, add gentle contrast (+6) so shadow stripes pop.",
      imagePrompt:
        "Minimalist sunlit flat-lay on crisp white cotton sheets with blind shadows: iced matcha glass, open linen journal with brass pen, tortoiseshell sunglasses, fresh white daisies in glass vase, serene morning editorial aesthetic, no text.",
    },
    reelIdea: {
      audioVibe: "Calm ambient piano or soft morning jazz",
      duration: "12 seconds",
      scenes: [
        "0–3s: Opening blinds to let sunlight fall across the bed.",
        "3–6s: Ice clinking into glass, pouring matcha/coffee.",
        "6–9s: Writing 3 short gratitude lines in notebook.",
        "9–12s: Placing sunglasses beside vase — text: 'My 20-min reset.'",
      ],
    },
    storyIdeas: [
      "Checklist poll: Did you drink water before checking Instagram today?",
      "Slider: How calm is your morning routine right now?",
    ],
    carouselSlides: [
      "A 20-minute morning reset that actually sticks.",
      "01. Sunlight + cold water before touching your phone.",
      "02. Write 3 honest lines — no pressure to be profound.",
      "03. One iced drink made slowly, just for yourself.",
    ],
  },
  {
    title: "Rooftop Sunset & Honest Thoughts",
    hookLine: "23 ki age thodi confusing hai, par kaafi khoobsurat bhi.",
    overlayText: "Everything blooms in its own season",
    caption:
      "Sab log alag timeline pe chal rahe hain — koi dream job start kar raha hai, koi abhi figure out kar raha hai.\n\nIss sunset ko dekh kar yaad aaya: jaldi pahunchne se zyada zaroori hai sahi disha mein chalna.\n\nBhej do us friend ko jise aaj ye reminder chahiye.",
    altCaption: "Soft skies for the overthinking mind.",
    hashtags: [
      "#GoldenHourIndia",
      "#SunsetLovers",
      "#RooftopVibes",
      "#TwentiesReflections",
      "#HindiQuotes",
      "#MentalPeace",
      "#RealTalk20s",
      "#EveningSky",
      "#DesiAesthetic",
      "#SlowDown",
      "#SelfGrowthIndia",
      "#SunsetSilhouette",
    ],
    firstComment: "23 mein tumhe sabse zyada kis baat ka reassurance chahiye tha?",
    bestTime: "7:00 PM – 8:30 PM IST",
    photoKey: "sunset",
    niche: "Self-Love & Career",
    language: "Hinglish",
    mood: "Reflective & Real",
    format: "Photo Post",
    photoGuide: {
      outfit: "Rust or warm terracotta satin slip dress layered with a soft cream knit cardigan draped off one shoulder.",
      pose: "Side-profile silhouette standing by the terrace railing, gently gazing toward the sunset horizon while breeze moves your hair.",
      lighting: "Shoot 15 minutes before sunset right into the glowing pastel sky; expose for the sky so highlights stay dreamy.",
      location: "An open rooftop terrace overlooking city rooftops and distant hills.",
      editingTip: "Lift shadows slightly so dress detail remains visible, warm up oranges/pinks subtly (+8).",
      imagePrompt:
        "Dreamy golden hour editorial portrait of a 23-year-old Indian woman standing on a breezy rooftop terrace overlooking pastel sunset clouds, rust slip dress with cream knit cardigan over shoulders, amber rim light, 35mm film grain, calm reflective pose, no text.",
    },
    reelIdea: {
      audioVibe: "Dreamy slowed reverb instrumental or soft indie Hindi chorus",
      duration: "10 seconds",
      scenes: [
        "0–4s: Wide static shot of rooftop breeze and sky slowly shifting color.",
        "4–7s: Hair blowing gently as you look out over the railing.",
        "7–10s: Fade in single quote line: 'You are not behind. You are building.'",
      ],
    },
    storyIdeas: [
      "Question box: One fear about your 20s you're finally letting go of?",
      "Poll sticker: Early morning person or Rooftop sunset person?",
    ],
    carouselSlides: [
      "Gentle reminders for anyone feeling 'behind' at 23.",
      "Your timeline does not need to match anyone else's feed.",
      "Rest is productive when you're actually recharging.",
      "Small quiet progress compounds faster than loud panic.",
    ],
  },
  {
    title: "Salt Air & Weekend Escape",
    hookLine: "Ek mini trip bhi 6 mahine ki thakan mita sakti hai.",
    overlayText: "Out of office, into the blue",
    caption:
      "Notice kiya? Jab hum beach ya pahadon pe jaate hain, dimaag ke 99 tabs apne aap band ho jaate hain.\n\nNo heavy itinerary, sirf white dress, fresh nimbu paani, aur samundar ki awaaz.\n\nTag your travel partner jiske saath next weekend bhaagna hai!",
    altCaption: "Current mood: SPF 50 and zero alarms.",
    hashtags: [
      "#WeekendGetawayIndia",
      "#CoastalVibes",
      "#GoaDiaries",
      "#TravelGirlIndia",
      "#WhiteSundress",
      "#VacationLook",
      "#BeachAesthetic",
      "#SoloTravelIndia",
      "#WanderlustIndia",
      "#SundayEscape",
      "#SunnySideUp",
      "#TravelReelsIndia",
    ],
    firstComment: "Next dream getaway — Goa beaches ya Himachal mountains?",
    bestTime: "5:30 PM – 7:30 PM IST",
    photoKey: "travel",
    niche: "Travel & Weekend",
    language: "Hinglish",
    mood: "Witty & Relatable",
    format: "Reel",
    photoGuide: {
      outfit: "Breezy white cotton eyelet sundress, brown flat leather sandals, woven straw hat, and minimal anklet.",
      pose: "Sit casually on a sunlit stone wall facing diagonally toward the sea, laughing candidly with your hand resting on the hat.",
      lighting: "Late afternoon coastal sun (4:00–5:30 PM) for sparkling turquoise water and soft golden highlights on the rocks.",
      location: "A stone viewpoint wall overlooking clear sea water and small boats.",
      editingTip: "Bring aqua/blues slightly deeper, warm up sandstone tones (+6), keep whites clean without clipping.",
      imagePrompt:
        "Fresh weekend travel editorial photo of a 23-year-old Indian woman sitting on a sunlit stone wall near a calm turquoise sea, white cotton sundress, woven straw hat beside her, late afternoon light, candid joyful laugh, magazine vacation aesthetic, no text.",
    },
    reelIdea: {
      audioVibe: "Tropical breezy pop or upbeat travel remix",
      duration: "14 seconds",
      scenes: [
        "0–3s: Footsteps walking down stone steps toward bright blue sea.",
        "3–6s: Hat placed on stone wall with breeze fluttering dress.",
        "6–10s: Clinking cold drink glass against turquoise backdrop.",
        "10–14s: Candid spin & laugh — text: 'Saved this for the next long weekend.'",
      ],
    },
    storyIdeas: [
      "Poll sticker: Mountains with chai or Beach with iced lemonade?",
      "Question box: Best hidden weekend spot near your city?",
    ],
    carouselSlides: [
      "Pack light for your next 48-hour coastal escape.",
      "One white cotton dress that works from brunch to sunset.",
      "Leave the minute-by-minute schedule behind.",
      "Come back sun-kissed, rested, and unbothered.",
    ],
  },
];

export function getUpcomingDates(): { dayName: string; dateLabel: string; isoDate: string }[] {
  const days = [];
  const base = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    days.push({
      dayName: i === 0 ? "Today" : d.toLocaleDateString("en-IN", { weekday: "short" }),
      dateLabel: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      isoDate: d.toISOString().slice(0, 10),
    });
  }
  return days;
}

export function getDefaultTodayPost(): DailyPost {
  const today = new Date();
  const dayOfYear = Math.floor(
    (today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24),
  );
  const template = CURATED_DAILY_STARTERS[dayOfYear % CURATED_DAILY_STARTERS.length];
  const dateKey = today.toISOString().slice(0, 10);
  return {
    ...template,
    id: `starter-${dateKey}`,
    createdAt: today.toISOString(),
    dateKey,
    status: "Ready",
  };
}

export function getDefaultWeeklyPlan(): WeekDayPlan[] {
  const upcoming = getUpcomingDates();
  return upcoming.map((d, idx) => {
    const template = CURATED_DAILY_STARTERS[idx % CURATED_DAILY_STARTERS.length];
    return {
      id: `week-starter-${idx}-${d.isoDate}`,
      dayName: d.dayName,
      dateLabel: d.dateLabel,
      title: template.title,
      niche: template.niche,
      format: idx % 3 === 1 ? "Reel" : idx % 3 === 2 ? "Carousel" : "Photo Post",
      hookLine: template.hookLine,
      brief: template.altCaption,
      bestTime: template.bestTime,
      photoKey: template.photoKey,
      hashtags: template.hashtags.slice(0, 6),
      status: idx === 0 ? "Ready" : "Idea",
    };
  });
}

export function getTodayDisplayLabel(): string {
  return new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}
