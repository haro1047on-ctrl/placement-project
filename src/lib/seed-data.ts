/**
 * Deterministic fictional seed dataset for the Data Quality & Records System.
 *
 * ALL DATA HERE IS INVENTED dummy data for demonstration/assessment use:
 *  - names are fictional combinations from the pools below;
 *  - phone numbers use only Ofcom-reserved fictional ranges
 *    (07700 900xxx mobiles and 020 7946 xxxx landlines);
 *  - emails use example domains only (example.co.uk, example.com, ...);
 *  - locations are outward postcode districts only (e.g. SR1, NE4),
 *    never full postcodes or addresses.
 *
 * Exactly 2,500 company records, 4,200 documents and 650 quality-log rows
 * are generated for Sep-Dec 2026. Generation is fully deterministic
 * (mulberry32 PRNG, fixed seed; no Math.random / Date.now), so every run
 * produces byte-identical data.
 *
 * About 11.5% of records carry a deliberately injected flaw aligned with
 * validation rules R1-R8 (see validation.ts): missing email/phone (R1),
 * invalid email (R2), invalid phone (R3), invalid postcode district (R4),
 * lastUpdated before dateReceived (R5), duplicates sharing an email or
 * phone with a slight name variation (R6), status/next-action
 * inconsistency (R7) and sourceChecked = false (R8). The 300 open /
 * in-progress log entries each describe one of those real, present flaws;
 * the remaining 350 entries are resolved/completed corrections and
 * change entries. Clean records are generated to pass R1-R8: unique
 * emails/phones, and no near-identical names within the same area.
 */
import type { CompanyRecord, DocumentRow, QualityLogRow } from "./types.ts";

/* ------------------------------------------------------------------ PRNG */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;

const int = (rng: Rng, min: number, max: number): number =>
  min + Math.floor(rng() * (max - min + 1));

function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)] as T;
}

/** Weighted choice from [value, weight] pairs (non-uniform distributions). */
function weighted<T>(rng: Rng, pairs: readonly (readonly [T, number])[]): T {
  let total = 0;
  for (const [, w] of pairs) total += w;
  let roll = rng() * total;
  for (const [value, w] of pairs) {
    roll -= w;
    if (roll < 0) return value;
  }
  return pairs[pairs.length - 1]![0];
}

function shuffled<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/* ----------------------------------------------------------------- dates */
/* Integer day numbers (days since 1970-01-01 UTC) keep this timezone-free. */

const DAY_MS = 86_400_000;
const SEP_1 = Date.UTC(2026, 8, 1) / DAY_MS;
const DEC_31 = Date.UTC(2026, 11, 31) / DAY_MS;

function iso(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}
function dayOf(isoDate: string): number {
  return Date.parse(`${isoDate}T00:00:00Z`) / DAY_MS;
}
/** 0 = Sunday ... 6 = Saturday (1970-01-01 was a Thursday). */
const weekday = (day: number): number => (((day + 4) % 7) + 7) % 7;

/**
 * Weekday-weighted day in Sep-Dec 2026: busy Mon-Thu, quieter Fri,
 * rare weekends, and a near-shutdown over Christmas/New Year.
 */
const DAY_WEIGHTS: { day: number; cumulative: number }[] = (() => {
  const out: { day: number; cumulative: number }[] = [];
  let cumulative = 0;
  for (let day = SEP_1; day <= DEC_31; day++) {
    const date = iso(day);
    const month = Number(date.slice(5, 7));
    const dom = Number(date.slice(8, 10));
    // Monthly volume: Sep ramps up, Oct/Nov peak, Dec eases off.
    let w = month === 9 ? 0.92 : month === 12 ? 0.94 : 1.08;
    const wd = weekday(day);
    w *= [0.04, 1.16, 1.12, 1.06, 1.0, 0.84, 0.09][wd] as number;
    if (month === 12 && (dom === 25 || dom === 26 || dom === 28)) w *= 0.03;
    else if (month === 12 && (dom === 24 || dom === 31)) w *= 0.3;
    else if (month === 12 && dom >= 29) w *= 0.45;
    cumulative += w;
    out.push({ day, cumulative });
  }
  return out;
})();

function weightedDay(rng: Rng): number {
  const total = DAY_WEIGHTS[DAY_WEIGHTS.length - 1]!.cumulative;
  const roll = rng() * total;
  let lo = 0;
  let hi = DAY_WEIGHTS.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((DAY_WEIGHTS[mid] as { cumulative: number }).cumulative < roll) lo = mid + 1;
    else hi = mid;
  }
  return (DAY_WEIGHTS[lo] as { day: number }).day;
}

/** Add days, capped inside the Sep-Dec 2026 window. */
const addCapped = (day: number, delta: number): number =>
  Math.min(DEC_31, Math.max(SEP_1 - 31, day + delta));

/* ------------------------------------------------------------------ pools */

/** Common names first; selection is skewed towards the front of each pool. */
const FIRST_NAMES = [
  "James", "Mary", "John", "Patricia", "Robert", "Jennifer", "Michael", "Linda",
  "William", "Elizabeth", "David", "Barbara", "Richard", "Susan", "Joseph", "Jessica",
  "Thomas", "Sarah", "Charles", "Karen", "Daniel", "Nancy", "Matthew", "Lisa",
  "Anthony", "Betty", "Mark", "Margaret", "Donald", "Sandra", "Steven", "Ashley",
  "Paul", "Kimberly", "Andrew", "Emily", "Joshua", "Michelle", "Kenneth", "Dorothy",
  "Kevin", "Amanda", "Brian", "Melissa", "George", "Deborah", "Timothy", "Stephanie",
  "Ronald", "Rebecca", "Edward", "Sharon", "Gary", "Laura", "Jeffrey", "Cynthia",
  "Ryan", "Kathleen", "Jacob", "Amy", "Nicholas", "Angela", "Eric", "Shirley",
  "Jonathan", "Anna", "Stephen", "Brenda", "Larry", "Pamela", "Justin", "Emma",
  "Scott", "Nicole", "Frank", "Helen", "Brandon", "Samantha", "Benjamin", "Katherine",
  "Samuel", "Christine", "Gregory", "Debra", "Alexander", "Rachel", "Patrick", "Carolyn",
  "Jack", "Janet", "Dennis", "Maria", "Jerry", "Olivia", "Tyler", "Heather",
  "Aaron", "Diane", "Jose", "Julie", "Nathan", "Joyce", "Adam", "Victoria",
  "Henry", "Kelly", "Douglas", "Christina", "Zachary", "Lauren", "Kyle", "Joan",
  "Noah", "Evelyn", "Ethan", "Judith", "Jeremy", "Megan", "Harold", "Andrea",
  "Keith", "Hannah", "Christian", "Jacqueline", "Roger", "Ann", "Noel", "Martha",
  "Gerald", "Cheryl", "Carl", "Mildred", "Terry", "Kathy", "Sean", "Isabella",
  "Austin", "Sophia", "Arthur", "Charlotte", "Lawrence", "Mia", "Jordan", "Amelia",
  "Jesse", "Harper", "Bryan", "Ella", "Billy", "Grace", "Bruce", "Chloe",
  "Albert", "Victoria", "Willie", "Riley", "Alan", "Aria", "Juan", "Lily",
  "Wayne", "Aubrey", "Ralph", "Zoey", "Roy", "Penelope", "Eugene", "Lillian",
  "Randy", "Addison", "Vincent", "Layla", "Russell", "Nora", "Elijah", "Camila",
  "Louis", "Hannah", "Bobby", "Stella", "Johnny", "Aurora", "Bradley", "Natalie",
  "Amelia", "Oliver", "Isla", "Harry", "Freya", "Leo", "Ivy", "Archie",
  "Evie", "George", "Florence", "Arthur", "Willow", "Teddy", "Daisy", "Alfie",
  "Phoebe", "Reggie", "Violet", "Stanley", "Elsie", "Louie", "Rosie", "Hugo",
  "Bonnie", "Charlie", "Sienna", "Thomas", "Matilda", "Oscar", "Sophie", "Henry",
  "Ava", "Mohammed", "Fatima", "Ahmed", "Aisha", "Ali", "Zainab", "Yusuf",
  "Maryam", "Ibrahim", "Khadija", "Omar", "Hafsa", "Bilal", "Sumaya", "Hamza",
  "Amina", "Tariq", "Nadia", "Imran", "Shazia", "Rajesh", "Priya", "Amit",
  "Anita", "Vikram", "Sunita", "Arjun", "Kavita", "Rahul", "Meera", "Sanjay",
  "Deepa", "Anil", "Pooja", "Kiran", "Ravi", "Neha", "Manoj", "Geeta",
  "Gurpreet", "Harpreet", "Jaswinder", "Manpreet", "Balwinder", "Simran", "Amandeep", "Rajinder",
  "Wei", "Mei", "Jian", "Ling", "Hao", "Xiu", "Feng", "Yan",
  "Chao", "Min", "Tao", "Hui", "Jun", "Fang", "Lei", "Na",
  "Kwame", "Ama", "Kofi", "Akosua", "Chidi", "Ngozi", "Emeka", "Adaeze",
  "Tunde", "Funke", "Segun", "Bisi", "Wanjiru", "Kamau", "Achieng", "Otieno",
  "Mateusz", "Katarzyna", "Piotr", "Agnieszka", "Tomasz", "Magdalena", "Pawel", "Natalia",
  "Michal", "Anna", "Krzysztof", "Ewa", "Marcin", "Joanna", "Lukasz", "Monika",
  "Andrei", "Elena", "Dmitri", "Olga", "Sergei", "Tatiana", "Ivan", "Natalya",
  "Stefan", "Irina", "Bogdan", "Carmen", "Marius", "Andreea", "Florin", "Mihaela",
  "Liam", "Aoife", "Conor", "Saoirse", "Cian", "Niamh", "Oisin", "Ciara",
  "Callum", "Eilidh", "Hamish", "Isla", "Fraser", "Ailsa", "Alistair", "Morag",
  "Rhys", "Cerys", "Gareth", "Bethan", "Owain", "Lowri", "Dafydd", "Megan",
  "Luca", "Giulia", "Marco", "Francesca", "Alessandro", "Chiara", "Matteo", "Valentina",
  "Diego", "Carmen", "Javier", "Lucia", "Alejandro", "Marta", "Fernando", "Elena",
  "Pierre", "Marie", "Jean", "Sophie", "Lucas", "Camille", "Louis", "Lea",
  "Hans", "Anna", "Stefan", "Julia", "Michael", "Laura", "Andreas", "Sabine",
  "Sofia", "Lucas", "Mia", "Elias", "Ella", "Noah", "Alma", "Liam",
  "Yuki", "Haruto", "Sakura", "Ren", "Hina", "Sota", "Mei", "Kaito",
  "Minjun", "Seoyeon", "Jiwoo", "Harin", "Doyun", "Seoa", "Junseo", "Yuna",
  "Arjun", "Diya", "Kabir", "Ananya", "Advait", "Ishita", "Vihaan", "Myra",
  "Zara", "Idris", "Layla", "Karim", "Soraya", "Farid", "Dalia", "Rami",
  "Tariq", "Lina", "Samir", "Rana", "Hassan", "Maha", "Walid", "Dina",
];

const LAST_NAMES = [
  "Smith", "Jones", "Taylor", "Brown", "Williams", "Wilson", "Johnson", "Davies",
  "Robinson", "Wright", "Thompson", "Evans", "Walker", "White", "Roberts", "Green",
  "Hall", "Wood", "Harris", "Martin", "Clarke", "Lewis", "Young", "King",
  "Baker", "Adams", "Nelson", "Hill", "Campbell", "Mitchell", "Carter", "Roberts",
  "Phillips", "Evans", "Turner", "Torres", "Parker", "Collins", "Edwards", "Stewart",
  "Flores", "Morris", "Nguyen", "Murphy", "Rivera", "Cook", "Rogers", "Morgan",
  "Peterson", "Cooper", "Reed", "Bailey", "Bell", "Gomez", "Kelly", "Howard",
  "Ward", "Cox", "Diaz", "Richardson", "Wood", "Watson", "Brooks", "Bennett",
  "Gray", "James", "Reyes", "Cruz", "Hughes", "Price", "Myers", "Long",
  "Foster", "Sanders", "Ross", "Morales", "Powell", "Sullivan", "Russell", "Ortiz",
  "Jenkins", "Gutierrez", "Barnes", "Fisher", "Henderson", "Coleman", "Simmons", "Patterson",
  "Jordan", "Reynolds", "Hamilton", "Graham", "Kim", "Gonzales", "Alexander", "Ramos",
  "Wallace", "Griffin", "West", "Cole", "Hayes", "Chavez", "Gibson", "Bryant",
  "Ellis", "Stevens", "Murray", "Ford", "Marshall", "Owens", "Mcdonald", "Harrison",
  "Ruiz", "Kennedy", "Wells", "Alvarez", "Woods", "Mendoza", "Castillo", "Olson",
  "Webb", "Washington", "Tucker", "Freeman", "Burns", "Henry", "Vasquez", "Snyder",
  "Crawford", "Jimenez", "Vargas", "Cunningham", "Mason", "Lane", "Andrews", "Ruiz",
  "Harper", "Fox", "Riley", "Armstrong", "Carpenter", "Weaver", "Greene", "Blackburn",
  "Alvarado", "Bryant", "Willis", "Keller", "Baldwin", "Maldonado", "Watts", "Bates",
  "Hale", "Lyons", "Haynes", "Walton", "Barber", "Miles", "Bowers", "Garrett",
  "Hanson", "Burton", "Fuller", "Soto", "Mccoy", "Welch", "Chen", "Walsh",
  "Reid", "Little", "Fowler", "Bowman", "Davidson", "May", "Day", "Schneider",
  "Newman", "Brewer", "Lucas", "Holland", "Wong", "Banks", "Santos", "Curtis",
  "Pearson", "Delgado", "Valdez", "Pena", "Rios", "Douglas", "Sandoval", "Barrett",
  "Hopkins", "Keller", "Terry", "Hale", "Lyons", "Garza", "Hanson", "Burke",
  "Fuller", "Soto", "Mccoy", "Welch", "Chen", "Walsh", "Reid", "Little",
  "Fowler", "Bowman", "Davidson", "May", "Day", "Schneider", "Newman", "Brewer",
  "Lucas", "Holland", "Wong", "Banks", "Santos", "Curtis", "Pearson", "Delgado",
  "Khan", "Ahmed", "Ali", "Hussain", "Mohammed", "Iqbal", "Akhtar", "Malik",
  "Chowdhury", "Rahman", "Islam", "Begum", "Khatun", "Uddin", "Miah", "Haque",
  "Patel", "Sharma", "Kumar", "Singh", "Kaur", "Gill", "Dhillon", "Sidhu",
  "Brar", "Sandhu", "Grewal", "Mann", "Aulakh", "Bains", "Cheema", "Virk",
  "Sharma", "Verma", "Gupta", "Mehta", "Shah", "Desai", "Joshi", "Trivedi",
  "Pandey", "Tiwari", "Mishra", "Dubey", "Chaturvedi", "Dwivedi", "Shukla", "Tripathi",
  "Nair", "Menon", "Pillai", "Iyer", "Iyengar", "Reddy", "Rao", "Naidu",
  "Chowdary", "Varma", "Raju", "Murthy", "Srinivas", "Krishna", "Prasad", "Raman",
  "Okafor", "Adeyemi", "Osei", "Mensah", "Boateng", "Asante", "Owusu", "Appiah",
  "Nkrumah", "Acheampong", "Osei", "Darko", "Frimpong", "Antwi", "Yeboah", "Amponsah",
  "Kowalski", "Nowak", "Wisniewski", "Wojcik", "Kowalczyk", "Lewandowski", "Zielinska", "Szymanska",
  "Wozniak", "Dabrowski", "Kozlowski", "Jankowski", "Mazur", "Krawczyk", "Piotrowski", "Grabowski",
  "Novak", "Horvat", "Kovac", "Kral", "Dvorak", "Svoboda", "Prochazka", "Kucera",
  "Popov", "Ivanov", "Smirnov", "Kuznetsov", "Sokolov", "Popova", "Lebedev", "Kozlov",
  "Novikov", "Morozov", "Petrov", "Volkov", "Soloviev", "Vasiliev", "Zaitsev", "Pavlov",
  "Semenov", "Golubev", "Vinogradov", "Bogdanov", "Vorobiev", "Fedorov", "Mikhailov", "Belyaev",
  "Tarzanov", "Belov", "Komarov", "Orlov", "Kiselev", "Makarov", "Andreev", "Kovalev",
  "Ilyin", "Gusev", "Titov", "Kuzmin", "Kudryavtsev", "Baranov", "Kulikov", "Alekseev",
  "Stepanov", "Yakovlev", "Sorokin", "Sergeev", "Romanov", "Zakharov", "Borisov", "Korolev",
  "Gerasimov", "Ponomarev", "Grigoriev", "Lazarev", "Medvedev", "Ershov", "Nikitin", "Sobolev",
  "Ryabov", "Polyakov", "Tsvetkov", "Danilov", "Zhukov", "Frolov", "Zhuravlev", "Nikolaev",
  "Krylov", "Maksimov", "Sidorov", "Osipov", "Belousov", "Fedotov", "Dorofeev", "Egorov",
  "Matveev", "Bobrov", "Dmitriev", "Kulagin", "Karpov", "Kornilov", "Kiselev", "Gorbunov",
  "O'Brien", "O'Connor", "O'Neill", "O'Sullivan", "O'Donnell", "O'Reilly", "O'Leary", "O'Callaghan",
  "MacDonald", "MacLeod", "MacKenzie", "MacNeil", "MacKinnon", "MacPherson", "MacRae", "MacAskill",
  "Evans", "Thomas", "Roberts", "Hughes", "Williams", "Davies", "Jones", "Morgan",
  "Griffiths", "Edwards", "Price", "Owen", "Rees", "James", "Hopkins", "Lloyd",
  "Rossi", "Russo", "Ferrari", "Greco", "Marino", "Moretti", "Bruno", "Barbieri",
  "Fontana", "Conti", "Fitzgerald", "O'Brien", "O'Connor", "O'Neill", "O'Sullivan", "O'Donnell",
  "Garcia", "Martinez", "Rodriguez", "Lopez", "Gonzalez", "Hernandez", "Perez", "Sanchez",
  "Ramirez", "Torres", "Flores", "Rivera", "Gomez", "Diaz", "Cruz", "Morales",
  "Dubois", "Moreau", "Laurent", "Simon", "Michel", "Lefebvre", "Leroy", "Roux",
  "David", "Bertrand", "Morel", "Fournier", "Girard", "Bonnet", "Dupont", "Lambert",
  "Muller", "Schmidt", "Schneider", "Fischer", "Weber", "Meyer", "Wagner", "Becker",
  "Hoffmann", "Schulz", "Koch", "Bauer", "Richter", "Klein", "Wolf", "Schroder",
  "Neumann", "Schwarz", "Zimmermann", "Kruger", "Hoffman", "Lange", "Werner", "Krause",
  "Andersen", "Nielsen", "Hansen", "Pedersen", "Andersen", "Nielsen", "Hansen", "Pedersen",
  "Tanaka", "Yamamoto", "Nakamura", "Kobayashi", "Ito", "Watanabe", "Yamamoto", "Nakamura",
  "Kim", "Lee", "Park", "Choi", "Cho", "Kang", "Yoon", "Jang",
  "Lim", "Han", "Shin", "Seo", "Kwon", "Hwang", "Ahn", "Yang",
];

const AREAS: readonly (readonly [string, number, readonly string[]])[] = [
  ["Sunderland", 32, ["SR1", "SR2", "SR3", "SR4", "SR5", "SR6"]],
  ["Newcastle upon Tyne", 14, ["NE1", "NE2", "NE3", "NE4", "NE5", "NE6"]],
  ["Gateshead", 8, ["NE8", "NE9", "NE10", "NE11"]],
  ["Durham", 7, ["DH1", "DH6", "DH7"]],
  ["South Shields", 6, ["NE33", "NE34"]],
  ["Washington", 5, ["NE37", "NE38"]],
  ["Peterlee", 4, ["SR8"]],
  ["Seaham", 3.5, ["SR7"]],
  ["Houghton-le-Spring", 3.5, ["DH4", "DH5"]],
  ["Chester-le-Street", 3, ["DH2", "DH3"]],
  ["Hartlepool", 3, ["TS24", "TS25", "TS26"]],
  ["Middlesbrough", 2.5, ["TS1", "TS3", "TS5"]],
  ["Stockton-on-Tees", 2, ["TS18", "TS19", "TS20"]],
  ["Darlington", 2, ["DL1", "DL3"]],
  ["North Shields", 2, ["NE29", "NE30"]],
  ["Wallsend", 1.5, ["NE28"]],
  ["Jarrow", 1.5, ["NE32"]],
  ["Hebburn", 1, ["NE31"]],
  ["Boldon", 0.8, ["NE35", "NE36"]],
  ["Ryhope", 0.7, ["SR2"]],
];

const CATEGORIES: readonly (readonly [string, number])[] = [
  ["Tenant", 37], ["Landlord", 22], ["Applicant", 14], ["Contractor", 9],
  ["Guarantor", 6], ["Letting agent", 5], ["Supplier", 3], ["Referral partner", 4],
];

const SOURCE_CHANNELS: readonly (readonly [string, number])[] = [
  ["Email", 42], ["Phone", 24], ["Online form", 16], ["Letter", 8],
  ["Walk-in", 6], ["Referral", 4],
];

/** Fictional staff initials (plus the placement student, named openly). */
const STAFF: readonly (readonly [string, number])[] = [
  ["M. Ajmal", 46], ["J. Patterson", 14], ["S. Whitfield", 12],
  ["D. Osei", 10], ["K. Brennan", 8], ["L. Hussain", 6], ["T. Murphy", 4],
];

const EMAIL_DOMAINS: readonly (readonly [string, number])[] = [
  ["example.co.uk", 54], ["example.com", 20], ["example.org", 10],
  ["mail.example.co.uk", 9], ["example.net", 7],
];

/** Status mix shifts with record age: September mostly settled, December new. */
const STATUS_BY_MONTH: Record<number, readonly (readonly [string, number])[]> = {
  9: [["Completed", 40], ["Closed", 11], ["In progress", 22], ["Awaiting documents", 9], ["Awaiting reply", 11], ["New", 7]],
  10: [["Completed", 30], ["Closed", 8], ["In progress", 29], ["Awaiting documents", 13], ["Awaiting reply", 12], ["New", 8]],
  11: [["Completed", 19], ["Closed", 5], ["In progress", 33], ["Awaiting documents", 16], ["Awaiting reply", 14], ["New", 13]],
  12: [["Completed", 8], ["Closed", 2], ["In progress", 31], ["Awaiting documents", 15], ["Awaiting reply", 13], ["New", 31]],
};

const NEXT_ACTIONS: Record<string, readonly (readonly [string, number])[]> = {
  New: [["Verify contact details", 34], ["Check against source document", 30], ["Assign and review", 20], ["Request supporting documents", 16]],
  "In progress": [["Update record from source", 30], ["Verify contact details", 22], ["Review filed documents", 20], ["Confirm details by phone", 16], ["Prepare summary for file", 12]],
  "Awaiting documents": [["Chase outstanding documents", 100]],
  "Awaiting reply": [["Chase reply", 40], ["Follow up by email", 34], ["Follow up by phone", 26]],
  Completed: [["None — closed", 82], ["File and archive", 18]],
  Closed: [["None — closed", 88], ["File and archive", 12]],
};

const NOTE_TEMPLATES = [
  "Details taken from source document and filed.",
  "Contact confirmed; record checked against source.",
  "Documents filed under the record reference.",
  "Awaiting outstanding paperwork before the file can be completed.",
  "Follow-up agreed with the contact; see next action.",
  "Record updated after checking against the source document.",
  "Duplicate check completed; no matching record found.",
  "Confidentiality marking reviewed and confirmed.",
  "Filed in the correct folder with the supporting documents.",
  "Details verified and the register updated.",
  "",
  "",
];

/* ------------------------------------------------------- name uniqueness */

/** Edit distance capped at 2 (mirrors the R6 near-identical-name check). */
function nearIdentical(a: string, b: string): boolean {
  const na = a.toLowerCase();
  const nb = b.toLowerCase();
  if (na === nb) return true;
  // Token reordering preserves length; edit distance <= 2 bounds it too.
  if (Math.abs(na.length - nb.length) > 2) return false;
  if (
    na.length === nb.length &&
    na.split(" ").sort().join(" ") === nb.split(" ").sort().join(" ")
  ) {
    return true;
  }
  let prev = Array.from({ length: nb.length + 1 }, (_, i) => i);
  for (let i = 1; i <= na.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= nb.length; j++) {
      cur[j] = Math.min(
        (prev[j] as number) + 1,
        (cur[j - 1] as number) + 1,
        (prev[j - 1] as number) + (na[i - 1] === nb[j - 1] ? 0 : 1),
      );
      rowMin = Math.min(rowMin, cur[j] as number);
    }
    if (rowMin > 2) return false;
    prev = cur;
  }
  return (prev[nb.length] as number) <= 2;
}

/** Skewed pool pick: common names (front of pool) occur more often. */
function poolName(rng: Rng, pool: readonly string[]): string {
  const idx = Math.floor(Math.pow(rng(), 1.25) * pool.length);
  return pool[Math.min(pool.length - 1, idx)] as string;
}

const slugPart = (s: string): string =>
  s.toLowerCase().replace(/[^a-z]/g, "");

/* ------------------------------------------------------------------ flaws */

interface Flaw {
  recordId: string;
  entryType: string;
  fieldAffected: string;
  severity: string;
  ruleId: string;
  actionTaken: string;
}

/* -------------------------------------------------------------- generator */

export function generateDataset(): {
  records: CompanyRecord[];
  documents: DocumentRow[];
  log: QualityLogRow[];
} {
  const rng = mulberry32(20261231);

  /* ---- clean records -------------------------------------------------- */
  const namesByArea = new Map<string, string[]>();
  const usedEmails = new Set<string>();
  let mobileSeq = 0;
  let landlineSeq = 0;

  interface Draft extends CompanyRecord {
    receivedDay: number;
    updatedDay: number;
  }
  const drafts: Draft[] = [];

  for (let i = 0; i < 2500; i++) {
    const [area, , districts] = weighted(
      rng,
      AREAS.map((entry) => [entry, entry[1]] as const),
    );

    // Name that cannot trip R6 against anyone already in the same area.
    const areaNames = namesByArea.get(area) ?? [];
    let first = "";
    let last = "";
    let contactName = "";
    for (let attempt = 0; attempt < 60; attempt++) {
      first = poolName(rng, FIRST_NAMES);
      last = poolName(rng, LAST_NAMES);
      contactName =
        attempt > 40
          ? `${first} ${String.fromCharCode(65 + int(rng, 0, 25))}. ${last}`
          : `${first} ${last}`;
      if (!areaNames.some((n) => nearIdentical(n, contactName))) break;
    }
    areaNames.push(contactName);
    namesByArea.set(area, areaNames);

    // Unique example-domain email.
    const domain = weighted(rng, EMAIL_DOMAINS);
    const f = slugPart(first);
    const l = slugPart(last);
    const localBase = weighted(rng, [
      [`${f}.${l}`, 52],
      [`${f[0]}.${l}`, 16],
      [`${f}${l}`, 12],
      [`${f}_${l}`, 8],
      [`${f}.${l[0]}`, 6],
      [`${f}.${l}${int(rng, 2, 99)}`, 6],
    ] as const);
    let email = `${localBase}@${domain}`;
    for (let n = 2; usedEmails.has(email); n++) {
      email = `${localBase}${n}@${domain}`;
    }
    usedEmails.add(email);

    // Unique reserved fictional phone: 07700 900xxx / 020 7946 xxxx.
    // Permuted counters keep numbers unique without looking sequential.
    let phone: string;
    if (rng() < 0.37 && mobileSeq < 960) {
      const suffix = (mobileSeq * 37 + 113) % 1000;
      mobileSeq++;
      phone = `07700 900${String(suffix).padStart(3, "0")}`;
    } else {
      const suffix = (landlineSeq * 7919 + 104729) % 10000;
      landlineSeq++;
      phone = `020 7946 ${String(suffix).padStart(4, "0")}`;
    }

    const receivedDay = weightedDay(rng);
    const month = Number(iso(receivedDay).slice(5, 7));
    const status = weighted(rng, STATUS_BY_MONTH[month] as readonly (readonly [string, number])[]);
    const lag = weighted(rng, [
      [0, 16], [int(rng, 1, 3), 30], [int(rng, 4, 7), 22],
      [int(rng, 8, 14), 16], [int(rng, 15, 30), 10], [int(rng, 31, 60), 6],
    ] as const);
    const updatedDay = Math.min(DEC_31, receivedDay + lag);
    const checkedDay =
      updatedDay > receivedDay
        ? receivedDay + int(rng, 0, Math.min(5, updatedDay - receivedDay))
        : receivedDay;

    drafts.push({
      id: "", // assigned after chronological sort
      category: weighted(rng, CATEGORIES),
      contactName,
      email,
      phone,
      area,
      postcodeDistrict: pick(rng, districts),
      status,
      priority: weighted(rng, [["Low", 30], ["Medium", 52], ["High", 18]] as const),
      sourceChannel: weighted(rng, SOURCE_CHANNELS),
      dateReceived: iso(receivedDay),
      lastUpdated: iso(updatedDay),
      assignedTo: weighted(rng, STAFF),
      documentRef: "", // linked once documents exist
      sourceChecked: true,
      sourceCheckedDate: iso(checkedDay),
      confidentiality: weighted(rng, [
        ["Internal", 62], ["Confidential", 28], ["Restricted", 8], ["Public", 2],
      ] as const),
      nextAction: weighted(rng, NEXT_ACTIONS[status] as readonly (readonly [string, number])[]),
      notes: pick(rng, NOTE_TEMPLATES),
      receivedDay,
      updatedDay,
    });
  }

  // Chronological IDs: RR-0001 is the earliest record received.
  drafts.sort(
    (a, b) => a.receivedDay - b.receivedDay || a.contactName.localeCompare(b.contactName),
  );
  drafts.forEach((d, i) => {
    d.id = `RR-${String(i + 1).padStart(4, "0")}`;
  });

  /* ---- deliberate flaws (~11.5% of records, aligned to R1-R8) --------- */
  const flaws: Flaw[] = [];
  const order = shuffled(rng, drafts.map((_, i) => i));
  let cursor = 0;
  const take = (n: number): Draft[] => {
    const slice = order.slice(cursor, cursor + n).map((i) => drafts[i] as Draft);
    cursor += n;
    return slice;
  };
  const flawedIds = new Set<string>();
  const addFlaw = (d: Draft, flaw: Omit<Flaw, "recordId">): void => {
    flaws.push({ recordId: d.id, ...flaw });
    flawedIds.add(d.id);
  };

  for (const d of take(34)) {
    // R1 missing email
    d.email = "";
    if (d.status !== "Awaiting documents" && d.status !== "Completed" && d.status !== "Closed" && rng() < 0.6) {
      d.nextAction = "Request missing email";
    }
    addFlaw(d, { entryType: "Missing", fieldAffected: "email", severity: "High", ruleId: "R1", actionTaken: "Open — request the email address and check it against the source document." });
  }
  for (const d of take(26)) {
    // R1 missing phone
    d.phone = "";
    if (d.status !== "Awaiting documents" && d.status !== "Completed" && d.status !== "Closed" && rng() < 0.5) {
      d.nextAction = "Request missing phone number";
    }
    addFlaw(d, { entryType: "Missing", fieldAffected: "phone", severity: "High", ruleId: "R1", actionTaken: "Open — request the phone number and check it against the source document." });
  }
  for (const d of take(16)) {
    // R1 missing other required field
    const field = weighted(rng, [["assignedTo", 6], ["nextAction", 5], ["postcodeDistrict", 5]] as const);
    d[field] = "";
    addFlaw(d, { entryType: "Missing", fieldAffected: field, severity: "High", ruleId: "R1", actionTaken: `Open — complete the missing ${field} from the source document.` });
  }
  for (const d of take(30)) {
    // R2 invalid email format (still an example domain, still unique)
    const [local, domain] = d.email.split("@") as [string, string];
    d.email = pick(rng, [
      `${local}.${domain}`, // missing @
      `${local}@@${domain}`, // double @
      `${local} @${domain}`, // space before @
      `${local}@example`, // no top-level domain
      `${local}@${domain.replace(".", " ")}`, // space in domain
    ]);
    addFlaw(d, { entryType: "Invalid format", fieldAffected: "email", severity: "Medium", ruleId: "R2", actionTaken: "Open — correct the email format against the source document." });
  }
  for (const d of take(20)) {
    // R3 invalid phone format (derived from its reserved fictional number)
    const digits = d.phone.replace(/\D/g, "");
    d.phone = pick(rng, [
      d.phone.slice(0, -2), // two digits short (9 digits)
      `${d.phone}${int(rng, 0, 9)}`, // one digit too many (12 digits)
      digits.slice(1), // leading 0 dropped
      `${d.phone.slice(0, -1)}A`, // letter in number
      d.phone.replace(/ /g, "-"), // hyphens instead of spaces
    ]);
    addFlaw(d, { entryType: "Invalid format", fieldAffected: "phone", severity: "Medium", ruleId: "R3", actionTaken: "Open — correct the phone format against the source document." });
  }
  for (const d of take(26)) {
    // R4 invalid postcode district (incl. full postcodes, which must not be stored)
    const district = d.postcodeDistrict;
    d.postcodeDistrict = pick(rng, [
      `${district} ${int(rng, 1, 9)}AB`, // full postcode stored
      `${district}${int(rng, 1, 9)}CD`, // full postcode, no space
      `${district.slice(0, -1)}-${district.slice(-1)}`, // hyphenated
      d.area, // area name instead of a district
      district.split("").reverse().join(""), // reversed
    ]);
    addFlaw(d, { entryType: "Invalid format", fieldAffected: "postcodeDistrict", severity: "Medium", ruleId: "R4", actionTaken: "Open — replace with the outward postcode district only." });
  }
  const duplicateTargets = take(26);
  const duplicatePartners = take(26);
  duplicateTargets.forEach((d, i) => {
    // R6 duplicate: share the partner's email or phone, slight name variation
    const partner = duplicatePartners[i] as Draft;
    const shareEmail = rng() < 0.55;
    if (shareEmail) d.email = partner.email;
    else d.phone = partner.phone;
    d.area = partner.area;
    d.postcodeDistrict = partner.postcodeDistrict;
    const [pFirst, ...pRest] = partner.contactName.split(" ");
    const pLast = pRest.join(" ");
    const swapped =
      pLast.length > 3
        ? `${pLast.slice(0, -2)}${pLast[pLast.length - 1]}${pLast[pLast.length - 2]}`
        : pLast;
    const variations = [
      `${(pFirst as string)[0]}. ${pLast}`,
      `${pFirst} ${swapped}`,
      `${pFirst} ${String.fromCharCode(65 + int(rng, 0, 25))}. ${pLast}`,
    ];
    const areaNames = (namesByArea.get(d.area) ?? []).filter(
      (n) => n !== partner.contactName && n !== d.contactName,
    );
    d.contactName =
      variations.find((v) => !areaNames.some((n) => nearIdentical(n, v))) ??
      (variations[0] as string);
    const basis = shareEmail ? "email address" : "phone number";
    addFlaw(d, { entryType: "Duplicate", fieldAffected: "contactName", severity: "High", ruleId: "R6", actionTaken: `Open — possible duplicate of ${partner.id} (same ${basis}); compare both records before merging.` });
    addFlaw(partner, { entryType: "Duplicate", fieldAffected: "contactName", severity: "High", ruleId: "R6", actionTaken: `Open — possible duplicate of ${d.id} (same ${basis}); compare both records before merging.` });
  });
  for (const d of take(30)) {
    // R7 status / next-action inconsistency (exactly one R7 issue each)
    const variant = weighted(rng, [["closed", 40], ["open", 30], ["awaiting", 18], ["new", 12]] as const);
    let severity = "Medium";
    if (variant === "closed") {
      d.status = pick(rng, ["Completed", "Closed"]);
      d.nextAction = pick(rng, ["Chase outstanding documents", "Verify contact details", "Chase reply"]);
    } else if (variant === "open") {
      d.status = pick(rng, ["In progress", "Awaiting reply", "New"]);
      d.nextAction = "None — closed";
    } else if (variant === "awaiting") {
      d.status = "Awaiting documents";
      d.nextAction = pick(rng, ["Verify contact details", "Review filed documents"]);
      severity = "Low";
    } else {
      d.status = "New";
      d.nextAction = "File and archive";
      severity = "Low";
    }
    addFlaw(d, { entryType: "Inconsistent", fieldAffected: "nextAction", severity, ruleId: "R7", actionTaken: "Open — make the status and next action agree." });
  }
  for (const d of take(22)) {
    // R5 date logic: last updated before the record was received
    d.updatedDay = d.receivedDay - int(rng, 2, 24);
    d.lastUpdated = iso(d.updatedDay);
    if (d.sourceCheckedDate > d.lastUpdated) d.sourceCheckedDate = d.lastUpdated;
    addFlaw(d, { entryType: "Outdated", fieldAffected: "lastUpdated", severity: "High", ruleId: "R5", actionTaken: "Open — confirm the correct received/updated dates from the source." });
  }
  const unchecked = take(32);
  for (const d of unchecked) {
    // R8 source-check process control not yet done
    d.sourceChecked = false;
    d.sourceCheckedDate = "";
    addFlaw(d, { entryType: "Missing", fieldAffected: "sourceChecked", severity: "Low", ruleId: "R8", actionTaken: "Open — check the record against its source document and stamp it." });
  }
  // Secondary flaw on 12 already-flawed records (also not source-checked),
  // taking the open-issue count to exactly 300 without widening the flaw rate.
  const secondaryPool = shuffled(
    rng,
    drafts.filter((d) => flawedIds.has(d.id) && d.sourceChecked),
  ).slice(0, 12);
  for (const d of secondaryPool) {
    d.sourceChecked = false;
    d.sourceCheckedDate = "";
    flaws.push({
      recordId: d.id, entryType: "Missing", fieldAffected: "sourceChecked",
      severity: "Low", ruleId: "R8",
      actionTaken: "Open — check the record against its source document and stamp it.",
    });
  }

  const byId = new Map(drafts.map((d) => [d.id, d]));

  /* ---- documents: exactly 4,200 --------------------------------------- */
  // Per-record counts: 250x0, 900x1, 850x2, 400x3, 100x4 = 4,200.
  // Higher counts go to records likelier to have paperwork (settled,
  // landlord/tenant, older), so the distribution is realistic, not uniform.
  const propensity = drafts.map((d) => {
    let score = rng() * 2;
    if (d.status === "Completed" || d.status === "Closed") score += 1.6;
    if (d.status === "In progress") score += 0.7;
    if (d.status === "Awaiting documents") score -= 0.5;
    if (d.status === "New") score -= 0.9;
    if (d.category === "Landlord" || d.category === "Tenant") score += 0.6;
    if (d.category === "Contractor") score += 0.3;
    score += (DEC_31 - d.receivedDay) / 122; // older records accrue documents
    return score;
  });
  const ranked = drafts
    .map((d, i) => ({ d, score: propensity[i] as number }))
    .sort((a, b) => b.score - a.score);
  const docCount = new Map<string, number>();
  ranked.forEach(({ d }, rank) => {
    docCount.set(d.id, rank < 100 ? 4 : rank < 500 ? 3 : rank < 1350 ? 2 : rank < 2250 ? 1 : 0);
  });

  const DOC_TYPES: Record<string, readonly (readonly [string, number])[]> = {
    Landlord: [["Tenancy agreement", 26], ["Inspection report", 18], ["Safety certificate", 16], ["Correspondence", 16], ["Statement of account", 12], ["Photograph", 12]],
    Tenant: [["Tenancy agreement", 24], ["ID check", 18], ["Proof of address", 16], ["Application form", 16], ["Correspondence", 14], ["Repair request", 12]],
    Applicant: [["Application form", 34], ["ID check", 24], ["Proof of address", 22], ["Reference letter", 12], ["Correspondence", 8]],
    Contractor: [["Invoice", 34], ["Safety certificate", 22], ["Inspection report", 18], ["Correspondence", 14], ["Photograph", 12]],
    Guarantor: [["Guarantor agreement", 38], ["ID check", 26], ["Proof of address", 20], ["Correspondence", 16]],
    "Letting agent": [["Correspondence", 34], ["Tenancy agreement", 24], ["Statement of account", 22], ["Inspection report", 20]],
    Supplier: [["Invoice", 44], ["Correspondence", 30], ["Statement of account", 26]],
    "Referral partner": [["Referral form", 42], ["Correspondence", 34], ["Application form", 24]],
  };
  const FORMATS: readonly (readonly [string, number, number, number])[] = [
    // format, weight, min KB, max KB
    ["PDF", 68, 80, 2400], ["DOCX", 12, 20, 600], ["JPG", 10, 300, 4500],
    ["PNG", 4, 200, 3000], ["XLSX", 4, 15, 900], ["EML", 2, 10, 350],
  ];

  const documents: DocumentRow[] = [];
  const usedFileNames = new Set<string>();
  for (const d of drafts) {
    const count = docCount.get(d.id) ?? 0;
    for (let k = 0; k < count; k++) {
      const documentType = weighted(
        rng,
        DOC_TYPES[d.category] ?? (DOC_TYPES.Tenant as readonly (readonly [string, number])[]),
      );
      const [format, , minKb, maxKb] = weighted(
        rng,
        FORMATS.map((entry) => [entry, entry[1]] as const),
      );
      const docReceived = addCapped(
        d.receivedDay,
        k === 0 ? int(rng, 0, 3) : int(rng, 1, 45),
      );
      const docFiled = Math.min(DEC_31, docReceived + weighted(rng, [[0, 34], [1, 30], [int(rng, 2, 3), 22], [int(rng, 4, 7), 14]] as const));
      const version = weighted(rng, [[1, 78], [2, 17], [3, 5]] as const);
      const typeSlug = documentType.toLowerCase().replace(/[^a-z]+/g, "-");
      let fileName = `${d.id}_${typeSlug}_${iso(docReceived).replace(/-/g, "")}_v${version}.${format.toLowerCase()}`;
      for (let n = 2; usedFileNames.has(fileName); n++) {
        fileName = `${d.id}_${typeSlug}_${iso(docReceived).replace(/-/g, "")}_v${version}-${n}.${format.toLowerCase()}`;
      }
      usedFileNames.add(fileName);
      documents.push({
        id: "", // assigned after chronological sort
        recordId: d.id,
        documentType,
        fileName,
        format,
        sizeKb: Math.round(minKb + Math.pow(rng(), 1.6) * (maxKb - minKb)),
        dateReceived: iso(docReceived),
        dateFiled: iso(docFiled),
        filedBy: weighted(rng, STAFF),
        storagePath: `Records/2026/${iso(docFiled).slice(5, 7)}/${slugPart(d.area) || "unassigned"}/${d.id}/${fileName}`,
        version,
        verificationStatus: d.sourceChecked
          ? weighted(rng, [["Verified", 84], ["Pending", 11], ["Needs review", 4], ["Rejected", 1]] as const)
          : weighted(rng, [["Verified", 38], ["Pending", 42], ["Needs review", 15], ["Rejected", 5]] as const),
        confidentiality: rng() < 0.82 ? d.confidentiality : weighted(rng, [["Internal", 50], ["Confidential", 36], ["Restricted", 14]] as const),
      });
    }
  }
  documents.sort(
    (a, b) =>
      a.dateFiled.localeCompare(b.dateFiled) ||
      a.recordId.localeCompare(b.recordId) ||
      a.fileName.localeCompare(b.fileName),
  );
  documents.forEach((doc, i) => {
    doc.id = `DOC-${String(i + 1).padStart(5, "0")}`;
  });
  // Link each record to its first filed document.
  for (const doc of documents) {
    const record = byId.get(doc.recordId);
    if (record && !record.documentRef) record.documentRef = doc.id;
  }

  /* ---- quality & change log: exactly 650 ------------------------------ */
  const log: QualityLogRow[] = [];

  // 300 open / in-progress entries, one per real injected flaw.
  for (const flaw of flaws) {
    const record = byId.get(flaw.recordId) as Draft;
    const detected = Math.min(
      DEC_31,
      record.receivedDay + weighted(rng, [[int(rng, 1, 7), 40], [int(rng, 8, 21), 36], [int(rng, 22, 45), 24]] as const),
    );
    const inProgress = rng() < 0.15;
    log.push({
      id: "",
      recordId: flaw.recordId,
      entryType: flaw.entryType,
      fieldAffected: flaw.fieldAffected,
      severity: flaw.severity,
      detectedDate: iso(detected),
      detectedBy: weighted(rng, [["M. Ajmal", 52], ["Validation check", 22], ["J. Patterson", 10], ["S. Whitfield", 9], ["D. Osei", 7]] as const),
      ruleId: flaw.ruleId,
      status: inProgress ? "In progress" : "Open",
      resolvedDate: "",
      actionTaken: inProgress
        ? flaw.actionTaken.replace("Open —", "In progress —")
        : flaw.actionTaken,
    });
  }

  // 350 resolved/completed corrections and change entries, on records
  // that are currently clean (the fix is already reflected in the data).
  const cleanRecords = drafts.filter((d) => !flawedIds.has(d.id));
  const RESOLVED_TEMPLATES: readonly (readonly [
    string, string, string, string, string, number,
  ])[] = [
    // entryType, fieldAffected, ruleId, severity, actionTaken, weight
    ["Missing", "email", "R1", "High", "Email added from the source document and re-checked.", 9],
    ["Missing", "phone", "R1", "High", "Phone number added from the source document and re-checked.", 7],
    ["Missing", "assignedTo", "R1", "Medium", "Owner assigned and the record re-checked.", 4],
    ["Missing", "nextAction", "R1", "Medium", "Next action agreed and recorded.", 4],
    ["Invalid format", "email", "R2", "Medium", "Email format corrected against the source document.", 9],
    ["Invalid format", "phone", "R3", "Medium", "Phone format corrected to a dialable UK number.", 6],
    ["Invalid format", "postcodeDistrict", "R4", "Medium", "Full postcode replaced with the outward district only.", 7],
    ["Duplicate", "contactName", "R6", "High", "Duplicate confirmed; records merged and history combined.", 5],
    ["Duplicate", "contactName", "R6", "High", "Checked both records — different contacts, kept separate.", 4],
    ["Inconsistent", "nextAction", "R7", "Medium", "Status and next action made consistent.", 9],
    ["Inconsistent", "status", "R7", "Medium", "Status corrected to match the filed documents.", 6],
    ["Outdated", "lastUpdated", "R5", "Medium", "Dates confirmed from source and corrected.", 6],
    ["Outdated", "dateReceived", "R5", "Medium", "Date received corrected from the source document.", 4],
    ["Updated", "sourceChecked", "R8", "Low", "Record checked against its source document and stamped.", 8],
    ["Updated", "documentRef", "R1", "Low", "Document reference linked to the filed source document.", 5],
    ["Updated", "status", "R7", "Low", "Status updated after follow-up with the contact.", 4],
    ["Updated", "assignedTo", "R1", "Low", "Record reassigned and handover noted.", 3],
  ];
  for (let i = 0; i < 350; i++) {
    const record = pick(rng, cleanRecords);
    const [entryType, fieldAffected, ruleId, severity, actionTaken] = weighted(
      rng,
      RESOLVED_TEMPLATES.map((t) => [t, t[5]] as const),
    );
    const detected = Math.min(
      DEC_31 - 1,
      record.receivedDay + weighted(rng, [[int(rng, 0, 7), 42], [int(rng, 8, 21), 36], [int(rng, 22, 50), 22]] as const),
    );
    const resolved = Math.min(DEC_31, detected + weighted(rng, [[0, 18], [1, 28], [int(rng, 2, 5), 34], [int(rng, 6, 14), 20]] as const));
    log.push({
      id: "",
      recordId: record.id,
      entryType,
      fieldAffected,
      severity,
      detectedDate: iso(detected),
      detectedBy: weighted(rng, [["M. Ajmal", 58], ["Validation check", 18], ["J. Patterson", 9], ["S. Whitfield", 8], ["D. Osei", 7]] as const),
      ruleId,
      status: entryType === "Updated" && rng() < 0.7 ? "Completed" : "Resolved",
      resolvedDate: iso(resolved),
      actionTaken,
    });
  }

  log.sort(
    (a, b) =>
      a.detectedDate.localeCompare(b.detectedDate) ||
      a.recordId.localeCompare(b.recordId) ||
      a.ruleId.localeCompare(b.ruleId),
  );
  log.forEach((entry, i) => {
    entry.id = `Q-${String(i + 1).padStart(4, "0")}`;
  });

  // Strip the internal day-number helpers (documentRef is linked by now).
  const records: CompanyRecord[] = drafts.map(
    ({ receivedDay: _r, updatedDay: _u, ...record }) => record,
  );
  return { records, documents, log };
}
