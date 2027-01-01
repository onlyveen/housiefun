import { useSyncExternalStore } from "react";
import { load, save, type Key } from "./net";

export type Lang = "en" | "te";
type P = { name: string; short: string; how: string };

const NICK: Record<number, string> = {
  1: "Number one, top of the house", 2: "One little duck", 3: "Cup of tea", 4: "Knock at the door", 5: "Man alive", 7: "Lucky seven",
  8: "One fat lady", 9: "Doctor's orders", 10: "A perfect ten", 11: "Legs eleven", 13: "Unlucky for some", 16: "Sweet sixteen",
  18: "Time to vote", 21: "Key of the door", 22: "Two little ducks", 25: "Silver jubilee", 26: "Republic Day", 27: "Gateway to heaven",
  36: "Three dozen", 44: "All the fours", 45: "Halfway there", 47: "Year of freedom", 50: "Half century", 55: "All the fives", 57: "Heinz varieties",
  60: "Time to retire", 65: "Old age pension", 66: "Clickety click", 69: "Either way up", 75: "Diamond jubilee", 76: "Trombones",
  77: "Two hockey sticks", 80: "Gandhi's breakfast", 88: "Two fat ladies", 89: "Nearly there", 90: "Top of the shop",
};

const TE = "ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు ఏడు ఎనిమిది తొమ్మిది పది పదకొండు పన్నెండు పదమూడు పద్నాలుగు పదిహేను పదహారు పదిహేడు పద్దెనిమిది పంతొమ్మిది".split(" ");
const TE_TENS = "ఇరవై ముప్పై నలభై యాభై అరవై డెబ్బై ఎనభై తొంభై".split(" ");
// The same words in Latin letters, for phones that have no Telugu voice.
const LA = "okati rendoo moodu naalugu aidu aaru yedu enimidi tommidi padi padakondu pannendu padamoodu padnaalugu padihenu padahaaru padihedu paddenimidi pantommidi".split(" ");
const LA_TENS = "iravai muppai nalabhai yaabhai aravai debbai enabhai tombhai".split(" ");
const word = (n: number, ones: string[], tens: string[]) =>
  n < 20 ? ones[n - 1] : tens[Math.floor(n / 10) - 2] + (n % 10 ? ` ${ones[(n % 10) - 1]}` : "");
export const teluguNumber = (n: number) => word(n, TE, TE_TENS);
export const teluguSound = (n: number) => word(n, LA, LA_TENS);

const s = (n: number) => (n === 1 ? "" : "s");

const en = {
  name: "Your name", picture: (n: number) => `Picture ${n}`, pickPicture: "Pick your picture", roomCode: "Room code",
  join: "Join room", start: "Start a new room", starting: "Setting the table…", install: "Add Housie Fun to your home screen",
  needName: "Type your name first", needCode: "The room code has 4 letters", noStart: "Could not start a room. Check your internet and try again",
  player: "Player", joining: (c: string) => `Joining ${c}…`, back: "Go back", leave: "Leave", voiceOn: "Voice on", voiceOff: "Voice off", reconnecting: "Reconnecting…",
  noRoom: (c: string) => `There is no room called ${c}. Check the code`, kicked: "The master removed you from the room", full: "That room is full",
  tickets: "Tickets", play: "Play", you: "You", here: "Here", away: "Away",
  coins: (n: number) => `${n} coin${s(n)}`, coinWord: "coins", nTickets: (n: number) => `${n} ticket${s(n)}`,
  youWon: (p: string) => `You won ${p}!`, won: (w: string, p: string) => `${w} won ${p}!`,
  faster: (by: number, o: string) => `${by < 0.05 ? "A hair" : `${by.toFixed(1)} seconds`} faster than ${o}`,
  bogey: "Bogey!", bogeyText: (w: string, p: string, out: boolean) => `${w} called ${p} too soon${out ? ". That ticket is out" : ""}`, stamp: "Bogey",
  lockedFor: (n: number) => `Too many bogeys! Claims locked for ${n} number${s(n)}`, lockWait: (n: number) => `Too many bogeys! You can claim after ${n} more number${s(n)}`, lastBogey: "One more and your claims get locked",
  updateReady: "New update ready", updateSafe: "You keep your seat, tickets and coins", update: "Update", updating: "Updating…",
  wallet: "Your wallet", walletEmpty: "You start with 50 coins. Tickets and prizes will show up here.",
  walletNote: "Coins are just for this room. They can't be bought or cashed out.", close: "Close",
  fromMaster: "From the master", wonPrize: (p: string) => `Won ${p}`, round: (n: number) => `Round ${n}`,
  less: (w: string) => `One ticket less for ${w}`, more: (w: string) => `One ticket more for ${w}`, count: (w: string) => `${w} tickets`,
  invite: (c: string) => `Join our housie game! Room code: ${c}`, qr: "QR code to join this room", scan: "Scan, or type this code", share: "Share link", copied: "Link copied",
  locked: "The game is on, so tickets are locked until the next round.", players: "Players", everyone: "Everyone gets", give10: (w: string) => `Give ${w} 10 coins`,
  remove: "Remove", move: "Move wallet", moveTo: (w: string) => `Give ${w}'s coins and tickets to their new phone:`, moveAsk: (w: string) => `Ask ${w} to join from the new phone first.`,
  webTitle: (w: string, n: number) => `${w} cheated ${n} time${s(n)}!`, webText: "The spider picked these numbers:", webBack: (n: number) => `${n} coin${s(n)} won by cheating went back to everyone else`, webOk: "I knew it!",
  webTell: (n: number) => `🕷️ Confess (${n})`, webSure: "Tap again to tell everyone", webNote: "Spider cheating",
  sales: "Ticket sales", funded: "Put in the pot", toPot: "Put in the pot", salesHow: "Comes to your wallet when you start",
  potKeep: (n: number) => `${n} coin${s(n)} of the ticket money stay${n === 1 ? "s" : ""} in your wallet`, potAdd: (n: number) => `${n} coin${s(n)} extra from your wallet`, potSame: "Same as the ticket money",
  prizes: "Prizes", pot: "Pot", carry: "From last round",
  one: "1 ticket", two: "2 tickets", price: (l: string) => `Price of ${l}`, auto: "Auto", prizeFor: (p: string) => `${p} prize`,
  spare: (n: number) => `${n} coin${s(n)} of the pot ${n === 1 ? "has" : "have"} no prize yet. Anything left rolls into the next round.`,
  strict: "Strict bogey", strictHow: "A wrong claim puts your closest ticket out",
  startGame: (n: number) => `Start game with ${n} ticket${s(n)}`,
  ready: "Your tickets are ready", buy: "Buy your tickets", howMany: "How many do you want?",
  rate: (a: number, b: number, have: number, left: boolean) => `1 for ${a}, 2 for ${b}. You have ${have} coin${s(have)}${left ? " left" : ""}`,
  outMaster: "You're out of coins. Top up from the Tickets tab.", outPlayer: "Not enough coins for another. Ask the master for more.",
  whenReady: "Start the game from the Tickets tab when everyone has bought.", canChange: "You can change this until the master starts the game.", toTickets: "Go to Tickets",
  ticketN: (n: number) => `Ticket ${n}`, pens: "Pick a pen", penNames: ["Blue pen", "Red pen", "Pink marker", "Green marker", "Orange marker"],
  onlyCalling: "You have no ticket this round, so you're only calling.", started: "This round has started. You can buy tickets for the next one.",
  endAsk: "End this round now?", endYes: "Yes, end it", endNo: "Keep playing", end: "End this round",
  call: "Call number", byItself: "Call by itself", tap: "Tap", claim: "Claim", claimP: (p: string) => `Claim ${p}`,
  first: "First number coming up", last: "Last numbers", all: "All", hide: "Hide",
  done: (n: number) => `Round ${n} is done`, nobody: "Nobody claimed a prize this time.", roll: (n: number) => `${n} coin${s(n)} nobody won will roll into the next round.`,
  ask: "Ask to play", asked: "Asked", askWho: (w: string) => `Ask ${w} to play`, nudge: (w: string) => `${w} is asking you to play!`, nudgeText: "Pick your tickets",
  online: (n: number) => `${n} online`, noTicket: "No ticket yet", alone: "You're the only one here. Housie needs at least 2 players, so share the room code.",
  need2: "Needs at least 2 players", need2t: "2 players need tickets to start",
  chat: "Chat", unread: (n: number) => `${n} new`, chatEmpty: "Say something fun! Rude words, links and phone numbers turn into 🙈", typeHere: "Type a message", send: "Send",
  quickOnly: "The master has set the chat to ready-made lines only.", react: (e: string) => `Send ${e} to everyone`,
  talkHow: { all: "Typing, ready-made lines and emojis. Rude words are hidden", quick: "Only ready-made lines and emojis", off: "Nobody can chat" }, talk: { all: "On", quick: "Lines only", off: "Off" },
  quick: ["All the best!", "Just one more number!", "Shake the bag well!", "My number never comes 😭", "Slow down, master!", "Call faster!", "Full house is mine! 😎", "Well played! 👏", "Snack break! 🍿", "One more round?"],
  gifSearch: "Search GIFs", gifGo: "Search", gifLoading: "Searching…", gifNone: "No GIFs found. Try another word", gifBusy: "Too many searches this hour. Try again later", gifFail: "GIFs didn't load. Check your internet and try again",
  toLines: "Back to lines",
  board: "Leaderboard", next: "Next round", nextWait: "The master can start the next round.",
  nick: (n: number) => NICK[n] ?? (n < 10 ? `Only number ${n}` : n % 10 ? `${Math.floor(n / 10)} and ${n % 10}` : `Blind ${n}`),
  prize: {
    j5: { name: "Jaldi 5", short: "Jaldi 5", how: "Any 5 numbers" }, top: { name: "Top line", short: "Top", how: "All 5 in row 1" },
    mid: { name: "Middle line", short: "Middle", how: "All 5 in row 2" }, bot: { name: "Bottom line", short: "Bottom", how: "All 5 in row 3" },
    cor: { name: "Four corners", short: "Corners", how: "First and last of rows 1 and 3" }, full: { name: "Full house", short: "Full", how: "All 15 numbers" },
  } as Record<Key, P>,
  server: (m: string) => m,
};

const te: typeof en = {
  name: "మీ పేరు", picture: (n) => `బొమ్మ ${n}`, pickPicture: "మీ బొమ్మ ఎంచుకోండి", roomCode: "రూమ్ కోడ్",
  join: "చేరండి", start: "కొత్త రూమ్ మొదలుపెట్టండి", starting: "సిద్ధం చేస్తున్నాం…", install: "Housie Fun ని హోమ్ స్క్రీన్‌కి చేర్చండి",
  needName: "ముందు మీ పేరు రాయండి", needCode: "రూమ్ కోడ్‌లో 4 అక్షరాలు ఉంటాయి", noStart: "రూమ్ మొదలవలేదు. ఇంటర్నెట్ చూసి మళ్ళీ ప్రయత్నించండి",
  player: "ఆటగాడు", joining: (c) => `${c} లో చేరుతున్నారు…`, back: "వెనక్కి", leave: "బయటకు", voiceOn: "వాయిస్ ఆన్", voiceOff: "వాయిస్ ఆఫ్", reconnecting: "మళ్ళీ కనెక్ట్ అవుతోంది…",
  noRoom: (c) => `${c} అనే రూమ్ లేదు. కోడ్ సరిచూడండి`, kicked: "మాస్టర్ మిమ్మల్ని రూమ్ నుంచి తీసేశారు", full: "ఆ రూమ్ నిండిపోయింది",
  tickets: "టికెట్లు", play: "ఆట", you: "మీరు", here: "ఉన్నారు", away: "లేరు",
  coins: (n) => `${n} ${n === 1 ? "కాయిన్" : "కాయిన్లు"}`, coinWord: "కాయిన్లు", nTickets: (n) => `${n} ${n === 1 ? "టికెట్" : "టికెట్లు"}`,
  youWon: (p) => `మీరు ${p} గెలిచారు!`, won: (w, p) => `${w} ${p} గెలిచారు!`,
  faster: (by, o) => by < 0.05 ? `${o} కన్నా క్షణం ముందు` : `${o} కన్నా ${by.toFixed(1)} సెకన్లు ముందు`,
  bogey: "బోగీ!", bogeyText: (w, p, out) => `${w} తొందరపడి ${p} అడిగారు${out ? ". ఆ టికెట్ అవుట్" : ""}`, stamp: "బోగీ",
  lockedFor: (n) => `బోగీలు ఎక్కువయ్యాయి! ${n} నంబర్ల వరకు అడగలేరు`, lockWait: (n) => `బోగీలు ఎక్కువయ్యాయి! ఇంకా ${n} ${n === 1 ? "నంబర్" : "నంబర్లు"} వచ్చాక అడగొచ్చు`, lastBogey: "ఇంకోసారి తప్పైతే కాసేపు అడగలేరు",
  updateReady: "కొత్త అప్‌డేట్ వచ్చింది", updateSafe: "మీ టికెట్లు, కాయిన్లు అలాగే ఉంటాయి", update: "అప్‌డేట్", updating: "అవుతోంది…",
  wallet: "మీ వాలెట్", walletEmpty: "50 కాయిన్లతో మొదలవుతుంది. కొన్న టికెట్లు, గెలిచిన బహుమతులు ఇక్కడ కనిపిస్తాయి.",
  walletNote: "ఈ కాయిన్లు ఈ రూమ్‌లో ఆటకే. వీటిని కొనలేరు, డబ్బుగా మార్చలేరు.", close: "మూసేయండి",
  fromMaster: "మాస్టర్ ఇచ్చారు", wonPrize: (p) => `${p} గెలిచారు`, round: (n) => `రౌండ్ ${n}`,
  less: (w) => `${w} కి ఒక టికెట్ తగ్గించండి`, more: (w) => `${w} కి ఒక టికెట్ పెంచండి`, count: (w) => `${w} టికెట్లు`,
  invite: (c) => `మా హౌసీ ఆటలో చేరండి! రూమ్ కోడ్: ${c}`, qr: "ఈ రూమ్‌లో చేరడానికి QR కోడ్", scan: "స్కాన్ చేయండి, లేదా ఈ కోడ్ రాయండి", share: "లింక్ పంపండి", copied: "లింక్ కాపీ అయింది",
  locked: "ఆట నడుస్తోంది. తర్వాతి రౌండ్ వరకు టికెట్లు మార్చలేరు.", players: "ఆటగాళ్ళు", everyone: "అందరికీ", give10: (w) => `${w} కి 10 కాయిన్లు ఇవ్వండి`,
  remove: "తీసేయండి", move: "వాలెట్ మార్చండి", moveTo: (w) => `${w} కాయిన్లు, టికెట్లు కొత్త ఫోన్‌కి ఇవ్వండి:`, moveAsk: (w) => `ముందు ${w} ని కొత్త ఫోన్‌లో చేరమనండి.`,
  webTitle: (w, n) => `${w} ${n} ${n === 1 ? "సారి" : "సార్లు"} మోసం చేశారు!`, webText: "సాలీడు తెప్పించిన నంబర్లు:", webBack: (n) => `మోసంతో గెలిచిన ${n} ${n === 1 ? "కాయిన్" : "కాయిన్లు"} మిగతా అందరికీ తిరిగి ఇచ్చేశాం`, webOk: "నాకు ముందే తెలుసు!",
  webTell: (n) => `🕷️ ఒప్పుకోండి (${n})`, webSure: "అందరికీ చెప్పడానికి మళ్ళీ నొక్కండి", webNote: "సాలీడు మోసం",
  sales: "టికెట్ల అమ్మకం", funded: "పాట్‌లో వేశారు", toPot: "పాట్‌లో వేయండి", salesHow: "ఆట మొదలైనప్పుడు మీ వాలెట్‌కి వస్తాయి",
  potKeep: (n) => `టికెట్ల కాయిన్లలో ${n} మీ వాలెట్‌లో ఉంటాయి`, potAdd: (n) => `మీ వాలెట్ నుంచి ${n} అదనంగా`, potSame: "టికెట్ల అమ్మకం ఎంతో అంతే",
  prizes: "బహుమతులు", pot: "పాట్", carry: "పోయిన రౌండ్ నుంచి",
  one: "1 టికెట్", two: "2 టికెట్లు", price: (l) => `${l} ధర`, auto: "ఆటో", prizeFor: (p) => `${p} బహుమతి`,
  spare: (n) => `${n} ${n === 1 ? "కాయిన్‌కి" : "కాయిన్లకి"} ఇంకా బహుమతి లేదు. మిగిలినవి తర్వాతి రౌండ్‌కి వెళ్తాయి.`,
  strict: "కఠిన బోగీ", strictHow: "తప్పుగా అడిగితే మీ దగ్గరి టికెట్ అవుట్",
  startGame: (n) => `${n} ${n === 1 ? "టికెట్‌తో" : "టికెట్లతో"} ఆట మొదలుపెట్టండి`,
  ready: "మీ టికెట్లు సిద్ధం", buy: "టికెట్లు కొనండి", howMany: "ఎన్ని కావాలి?",
  rate: (a, b, have, left) => `1కి ${a}, 2కి ${b}. మీ దగ్గర ${left ? "ఇంకా " : ""}${have} ${have === 1 ? "కాయిన్ ఉంది" : "కాయిన్లు ఉన్నాయి"}`,
  outMaster: "మీ కాయిన్లు సరిపోవు. టికెట్లు ట్యాబ్‌లో +10 నొక్కండి.", outPlayer: "ఇంకో టికెట్‌కి కాయిన్లు సరిపోవు. మాస్టర్‌ని అడగండి.",
  whenReady: "అందరూ కొన్నాక టికెట్లు ట్యాబ్‌లో ఆట మొదలుపెట్టండి.", canChange: "మాస్టర్ ఆట మొదలుపెట్టే వరకు మార్చుకోవచ్చు.", toTickets: "టికెట్లకి వెళ్ళండి",
  ticketN: (n) => `టికెట్ ${n}`, pens: "పెన్ ఎంచుకోండి", penNames: ["నీలం పెన్", "ఎరుపు పెన్", "గులాబీ మార్కర్", "ఆకుపచ్చ మార్కర్", "నారింజ మార్కర్"],
  onlyCalling: "ఈ రౌండ్‌లో మీకు టికెట్ లేదు. మీరు నంబర్లు పిలుస్తారు.", started: "ఈ రౌండ్ మొదలైంది. తర్వాతి రౌండ్‌కి టికెట్లు కొనవచ్చు.",
  endAsk: "ఈ రౌండ్ ఇప్పుడే ముగించాలా?", endYes: "అవును, ముగించండి", endNo: "ఆడుతూ ఉందాం", end: "ఈ రౌండ్ ముగించండి",
  call: "నంబర్ పిలవండి", byItself: "దానంతట అదే పిలవడం", tap: "నొక్కి", claim: "అడగండి", claimP: (p) => `${p} అడగండి`,
  first: "మొదటి నంబర్ వస్తోంది", last: "వచ్చిన నంబర్లు", all: "అన్నీ", hide: "మూసెయ్",
  done: (n) => `రౌండ్ ${n} అయిపోయింది`, nobody: "ఈసారి ఎవరూ బహుమతి గెలవలేదు.", roll: (n) => `ఎవరూ గెలవని ${n} ${n === 1 ? "కాయిన్" : "కాయిన్లు"} తర్వాతి రౌండ్‌కి వెళ్తాయి.`,
  ask: "ఆడమని పిలవండి", asked: "పిలిచారు", askWho: (w) => `${w} ని ఆడమని పిలవండి`, nudge: (w) => `${w} మిమ్మల్ని ఆటకి పిలుస్తున్నారు!`, nudgeText: "మీ టికెట్లు కొనండి",
  online: (n) => `${n} ఆన్‌లైన్`, noTicket: "ఇంకా టికెట్ లేదు", alone: "ఇక్కడ మీరు ఒక్కరే ఉన్నారు. హౌసీకి కనీసం ఇద్దరు కావాలి, రూమ్ కోడ్ పంపండి.",
  need2: "కనీసం ఇద్దరు ఆటగాళ్ళు కావాలి", need2t: "మొదలుపెట్టడానికి ఇద్దరికి టికెట్లు ఉండాలి",
  chat: "కబుర్లు", unread: (n) => `${n} కొత్తవి`, chatEmpty: "సరదాగా ఏదైనా చెప్పండి! చెడ్డ మాటలు, లింకులు, ఫోన్ నంబర్లు 🙈 అయిపోతాయి", typeHere: "ఇక్కడ రాయండి", send: "పంపండి",
  quickOnly: "మాస్టర్ రెడీ మాటలు మాత్రమే పంపేలా పెట్టారు.", react: (e) => `అందరికీ ${e} పంపండి`,
  talkHow: { all: "రాయొచ్చు, రెడీ మాటలు, ఎమోజీలు. చెడ్డ మాటలు కనిపించవు", quick: "రెడీ మాటలు, ఎమోజీలు మాత్రమే", off: "ఎవరూ మాట్లాడలేరు" }, talk: { all: "ఆన్", quick: "రెడీ మాటలు", off: "ఆఫ్" },
  quick: ["ఆల్ ది బెస్ట్!", "ఇంకొక్క నంబరే!", "సంచి బాగా కలపండి!", "నా నంబర్ అస్సలు రావట్లేదు 😭", "కొంచెం నెమ్మదిగా, మాస్టర్!", "త్వరగా పిలవండి!", "ఫుల్ హౌస్ నాదే! 😎", "బాగా ఆడారు! 👏", "స్నాక్స్ బ్రేక్! 🍿", "ఇంకో రౌండ్ ఆడదామా?"],
  gifSearch: "GIF వెతకండి", gifGo: "వెతుకు", gifLoading: "వెతుకుతున్నాం…", gifNone: "GIFలు దొరకలేదు. వేరే మాట రాయండి", gifBusy: "ఈ గంటలో చాలా వెతికారు. కాసేపాగి చూడండి", gifFail: "GIFలు రాలేదు. ఇంటర్నెట్ చూసి మళ్ళీ ప్రయత్నించండి",
  toLines: "మాటలకి వెళ్ళండి",
  board: "ఎవరి దగ్గర ఎన్ని", next: "తర్వాతి రౌండ్", nextWait: "మాస్టర్ తర్వాతి రౌండ్ మొదలుపెడతారు.",
  nick: teluguNumber,
  prize: {
    j5: { name: "జల్దీ 5", short: "జల్దీ 5", how: "ఏవైనా 5 నంబర్లు" }, top: { name: "టాప్ లైన్", short: "టాప్", how: "పై వరుసలో 5 నంబర్లు" },
    mid: { name: "మిడిల్ లైన్", short: "మిడిల్", how: "మధ్య వరుసలో 5 నంబర్లు" }, bot: { name: "బాటమ్ లైన్", short: "బాటమ్", how: "కింది వరుసలో 5 నంబర్లు" },
    cor: { name: "నాలుగు మూలలు", short: "మూలలు", how: "పై, కింది వరుసల మొదటి, చివరి నంబర్లు" }, full: { name: "ఫుల్ హౌస్", short: "ఫుల్", how: "మొత్తం 15 నంబర్లు" },
  },
  // The game server speaks English; these are all the messages it sends to one player.
  server: (m) => {
    const rules: [RegExp, string][] = [
      [/^Not enough coins/, "కాయిన్లు సరిపోవు. మాస్టర్‌ని అడగండి"],
      [/^At least 2 players/, "మొదలుపెట్టడానికి ఇద్దరికి టికెట్లు ఉండాలి"],
      [/^Slow down a little/, "కొంచెం ఆగి మళ్ళీ పంపండి"],
      [/^Claims are locked for (\d+) more$/, "బోగీలు ఎక్కువయ్యాయి! ఇంకా $1 నంబర్ వచ్చే వరకు ఆగండి"],
      [/^Your tickets are out/, "మీ టికెట్లు అవుట్ అయ్యాయి"],
      [/^Too late, (.+) was faster$/, "ఆలస్యమైంది, $1 ముందే గెలిచారు"],
      [/^Nearly!/, "దగ్గరికి వచ్చారు! ముందు నంబర్లు అన్నీ కొట్టేసి, తర్వాత అడగండి"],
      [/^(.+) needs more coins\..*$/, "$1 కి కాయిన్లు సరిపోవు. +10 నొక్కండి"],
      [/^(.+) is still here$/, "$1 ఇంకా ఆటలోనే ఉన్నారు"],
      [/^(.+) is already playing.*$/, "$1 కి ఇప్పటికే సొంత వాలెట్ ఉంది"],
    ];
    const hit = rules.find(([r]) => r.test(m));
    return hit ? (hit[1].includes("$1") ? m.replace(hit[0], hit[1]) : hit[1]) : m;
  },
};

// First visit: the inviter's language from the link, then the phone's own language.
const guess = (): Lang => new URLSearchParams(location.search).get("l") === "te" || navigator.language.toLowerCase().startsWith("te") ? "te" : "en";
let lang: Lang = load<Lang | null>("lang", null) ?? guess();
const subs = new Set<() => void>();
document.documentElement.lang = lang;
export const getLang = () => lang;
export const tr = () => (lang === "te" ? te : en);
export function setLang(l: Lang) {
  lang = l; save("lang", l); document.documentElement.lang = l;
  subs.forEach((f) => f());
}
export const useLang = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, getLang);
