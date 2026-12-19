// Academic setup data + sample lecture notes the simulated AI "reads".
// Replace the simulator in ./ai.ts with a real model call later; the shapes here stay the same.

export const STUDY = {
  freeUploads: 3, // free uploads a day (the server's app_config.ai.limits is the real number)
  proPrice: 1500, // ₦ per month
  correctPerSpin: 5, // every 5 correct practice answers = 1 bonus spin
  streakBonusFrom: 3, // practising on a 3+ day streak adds 1 bonus spin that day
  discountFrom: 7, // 7+ day streak unlocks the Genius discount
  discountStake: 800, // Genius stake while discounted (normally ₦1,000)
  reviewDays: 3, // check-in on weak topics after 3 days
  minAnswersForStreak: 5, // answer at least 5 practice questions in a day to keep the streak
};

export const UNIVERSITIES = [
  'University of Lagos (UNILAG)', 'University of Ibadan (UI)', 'Obafemi Awolowo University (OAU)', 'University of Nigeria, Nsukka (UNN)',
  'Ahmadu Bello University (ABU)', 'Lagos State University (LASU)', 'Covenant University', 'University of Benin (UNIBEN)',
  'University of Ilorin (UNILORIN)', 'Federal University of Technology, Akure (FUTA)', 'University of Port Harcourt (UNIPORT)',
  'Nnamdi Azikiwe University (UNIZIK)', 'Bayero University Kano (BUK)', 'Babcock University', 'Pan-Atlantic University',
];

export const DEPARTMENTS = [
  'Computer Science', 'Economics', 'Microbiology', 'Accounting', 'Mass Communication', 'Law', 'Medicine & Surgery',
  'Electrical & Electronics Engineering', 'Biochemistry', 'Business Administration', 'English', 'Political Science',
  'Estate Management', 'Architecture', 'Pharmacy', 'Nursing Science', 'Civil Engineering', 'Psychology', 'Sociology',
];

export const LEVELS = ['100', '200', '300', '400', '500', '600'];
export const SEMESTERS = ['First', 'Second'] as const;

export type Course = { code: string; title: string; custom?: boolean };

// Suggested course lists (typical first-year curricula — codes differ between schools, so students confirm or edit).
const GST1: Course[] = [{ code: 'GST 111', title: 'Communication in English' }];
const GST2: Course[] = [{ code: 'GST 112', title: 'Nigerian Peoples and Culture' }];
const SUGGEST: Record<string, Course[]> = {
  'Computer Science|100|First': [{ code: 'CSC 101', title: 'Introduction to Computer Science' }, { code: 'MTH 101', title: 'Elementary Mathematics I' }, { code: 'PHY 101', title: 'General Physics I' }, { code: 'CHM 101', title: 'General Chemistry I' }, ...GST1],
  'Computer Science|100|Second': [{ code: 'CSC 102', title: 'Introduction to Problem Solving' }, { code: 'MTH 102', title: 'Elementary Mathematics II' }, { code: 'PHY 102', title: 'General Physics II' }, ...GST2],
  'Computer Science|200|First': [{ code: 'CSC 201', title: 'Computer Programming I' }, { code: 'CSC 203', title: 'Discrete Structures' }, { code: 'MTH 201', title: 'Mathematical Methods I' }, { code: 'STA 201', title: 'Statistics for Physical Sciences' }],
  'Economics|100|First': [{ code: 'ECO 101', title: 'Principles of Economics I' }, { code: 'MTH 101', title: 'Elementary Mathematics I' }, { code: 'ACC 101', title: 'Introduction to Accounting' }, { code: 'SOC 101', title: 'Introduction to Sociology' }, ...GST1],
  'Economics|100|Second': [{ code: 'ECO 102', title: 'Principles of Economics II' }, { code: 'MTH 102', title: 'Elementary Mathematics II' }, ...GST2],
  'Microbiology|100|First': [{ code: 'MCB 101', title: 'Introductory Microbiology' }, { code: 'BIO 101', title: 'General Biology I' }, { code: 'CHM 101', title: 'General Chemistry I' }, { code: 'PHY 101', title: 'General Physics I' }, ...GST1],
  'Accounting|100|First': [{ code: 'ACC 101', title: 'Principles of Accounting I' }, { code: 'ECO 101', title: 'Principles of Economics I' }, { code: 'BUS 101', title: 'Introduction to Business' }, { code: 'MTH 101', title: 'Elementary Mathematics I' }, ...GST1],
  'Mass Communication|100|First': [{ code: 'MAC 101', title: 'Introduction to Mass Communication' }, { code: 'MAC 103', title: 'History of the Nigerian Media' }, { code: 'POL 101', title: 'Introduction to Political Science' }, ...GST1],
};
// Core topics per programme: [course-code prefix, six core subjects in roughly the order they're taught]
const PROGRAMMES: Record<string, [string, string[]]> = {
  'Computer Science': ['CSC', ['Introduction to Computer Science', 'Problem Solving', 'Computer Programming', 'Data Structures', 'Operating Systems', 'Software Engineering']],
  Economics: ['ECO', ['Principles of Economics', 'Mathematics for Economists', 'Microeconomic Theory', 'Macroeconomic Theory', 'Statistics for Economists', 'Development Economics']],
  Microbiology: ['MCB', ['Introductory Microbiology', 'Microbial Physiology', 'Bacteriology', 'Virology', 'Immunology', 'Industrial Microbiology']],
  Accounting: ['ACC', ['Principles of Accounting', 'Cost Accounting', 'Financial Accounting', 'Management Accounting', 'Auditing', 'Taxation']],
  'Mass Communication': ['MAC', ['Introduction to Mass Communication', 'News Writing', 'Broadcasting', 'Public Relations', 'Media Law and Ethics', 'Advertising']],
  Law: ['LAW', ['Legal Methods', 'Nigerian Legal System', 'Constitutional Law', 'Law of Contract', 'Criminal Law', 'Law of Torts']],
  'Medicine & Surgery': ['MED', ['Human Anatomy', 'Human Physiology', 'Medical Biochemistry', 'Pathology', 'Pharmacology', 'Community Health']],
  'Electrical & Electronics Engineering': ['EEE', ['Applied Electricity', 'Circuit Theory', 'Electronics', 'Electromagnetic Fields', 'Signals and Systems', 'Power Systems']],
  Biochemistry: ['BCH', ['General Biochemistry', 'Biomolecules', 'Enzymology', 'Metabolism', 'Molecular Biology', 'Clinical Biochemistry']],
  'Business Administration': ['BUS', ['Introduction to Business', 'Principles of Management', 'Business Communication', 'Principles of Marketing', 'Organisational Behaviour', 'Strategic Management']],
  English: ['ENG', ['Introduction to English Studies', 'Phonetics and Phonology', 'English Grammar', 'Literary Appreciation', 'African Literature', 'Stylistics']],
  'Political Science': ['POL', ['Introduction to Political Science', 'Nigerian Government and Politics', 'Political Theory', 'Comparative Politics', 'International Relations', 'Public Administration']],
  'Estate Management': ['ESM', ['Introduction to Estate Management', 'Land Economics', 'Building Construction', 'Property Valuation', 'Property Management', 'Land Law']],
  Architecture: ['ARC', ['Introduction to Architecture', 'Architectural Graphics', 'Building Materials', 'Architectural Design', 'History of Architecture', 'Environmental Control']],
  Pharmacy: ['PCH', ['Introduction to Pharmacy', 'Pharmaceutical Chemistry', 'Pharmaceutics', 'Pharmacology', 'Pharmacognosy', 'Clinical Pharmacy']],
  'Nursing Science': ['NSC', ['Foundations of Nursing', 'Anatomy for Nurses', 'Medical-Surgical Nursing', 'Maternal and Child Health', 'Community Health Nursing', 'Mental Health Nursing']],
  'Civil Engineering': ['CVE', ['Engineering Drawing', 'Strength of Materials', 'Surveying', 'Structural Analysis', 'Fluid Mechanics', 'Geotechnical Engineering']],
  Psychology: ['PSY', ['Introduction to Psychology', 'Developmental Psychology', 'Social Psychology', 'Research Methods in Psychology', 'Abnormal Psychology', 'Cognitive Psychology']],
  Sociology: ['SOC', ['Introduction to Sociology', 'Social Problems', 'Sociological Theory', 'Research Methods in Sociology', 'Industrial Sociology', 'Sociology of Development']],
};
const SUPPORT: Record<string, Course[]> = {
  '100|First': [{ code: 'MTH 101', title: 'Elementary Mathematics I' }, ...GST1],
  '100|Second': [{ code: 'MTH 102', title: 'Elementary Mathematics II' }, ...GST2],
  '200|First': [{ code: 'GST 211', title: 'Entrepreneurship and Innovation' }],
  '200|Second': [{ code: 'GST 212', title: 'Philosophy, Logic and Human Existence' }],
};

function programme(dept: string): [string, string[]] {
  if (PROGRAMMES[dept]) return PROGRAMMES[dept];
  const pre = (dept.replace(/[^A-Za-z]/g, '').slice(0, 3) || 'GEN').toUpperCase();
  return [pre, [`Introduction to ${dept}`, `Principles of ${dept}`, `${dept} Practice`, 'Research Methods', `Contemporary Issues in ${dept}`, `Advanced ${dept}`]];
}

// Courses for one programme, level and semester: 3 core courses plus university-wide ones.
function generated(dept: string, level: string, sem: string): Course[] {
  const [pre, topics] = programme(dept);
  const n = Math.max(1, Math.min(6, Number(level) / 100 || 1));
  const second = sem === 'Second';
  const core = [0, 1, 2].map((k) => {
    const topic = topics[(n - 1 + k) % topics.length];
    const num = n * 100 + k * 2 + (second ? 2 : 1);
    const roman = n <= 2 ? (second ? ' II' : ' I') : '';
    return { code: `${pre} ${num}`, title: topic + roman };
  });
  const extra: Course[] = n >= 4 && second ? [{ code: `${pre} ${n}99`, title: 'Research Project' }] : n >= 3 ? [{ code: `${pre} ${n}0${second ? 8 : 7}`, title: 'Research Methods' }] : [];
  return [...core, ...extra, ...(SUPPORT[`${level}|${sem}`] ?? [])];
}

export function suggestCourses(dept: string, level: string, sem: string): Course[] {
  const curated = SUGGEST[`${dept}|${level}|${sem}`];
  if (curated && curated.length >= 4) return curated;
  const all = [...(curated ?? []), ...generated(dept, level, sem)];
  return all.filter((c, i) => all.findIndex((x) => x.code === c.code) === i);
}

// Everything we know about, for suggestions while typing a course in.
export function courseCatalog(dept?: string): Course[] {
  const out: Course[] = [];
  const add = (c: Course) => { if (!out.some((x) => x.code === c.code)) out.push(c); };
  const levels = ['100', '200', '300', '400', '500'];
  if (dept) for (const l of levels) for (const s of ['First', 'Second']) suggestCourses(dept, l, s).forEach(add);
  Object.values(SUGGEST).flat().forEach(add);
  for (const d of Object.keys(PROGRAMMES)) for (const l of levels.slice(0, 3)) for (const s of ['First', 'Second']) generated(d, l, s).forEach(add);
  return out;
}

// ---------- Sample notes (what the simulated AI reads) ----------
export type Page = { title: string; topic: string; lines: string[] };
export type Qn = { topic: string; page: number; q: string; o: string[]; a: number; why: string };
export type Template = { id: string; label: string; topics: string[]; pages: Page[]; questions: Qn[]; review: Record<string, Qn> };

const CSC: Template = {
  id: 'csc', label: 'CSC 101 · Introduction to Computer Science',
  topics: ['Number systems', 'Computer hardware', 'Algorithms & flowcharts', 'Programming languages'],
  pages: [
    { title: 'What is a computer?', topic: 'Computer hardware', lines: ['A computer is an electronic device that accepts data (input), processes it using stored instructions, stores it, and produces information (output).', 'Hardware is the physical parts; software is the set of programs that tell the hardware what to do.'] },
    { title: 'Number systems', topic: 'Number systems', lines: ['Computers work in binary (base 2), using only the digits 0 and 1.', 'Decimal is base 10, octal is base 8, and hexadecimal is base 16 — it uses 0–9 and A–F.'] },
    { title: 'Binary to decimal', topic: 'Number systems', lines: ['Multiply each bit by its place value (a power of 2) and add the results.', 'Example: 1011₂ = 8 + 0 + 2 + 1 = 11₁₀.'] },
    { title: 'The CPU', topic: 'Computer hardware', lines: ['The Central Processing Unit has an Arithmetic and Logic Unit (ALU) that performs calculations and comparisons.', 'The Control Unit directs the flow of operations; registers hold data temporarily.'] },
    { title: 'Memory', topic: 'Computer hardware', lines: ['RAM is volatile: it loses its contents when power is switched off.', 'ROM is non-volatile and holds start-up instructions. Hard disks and SSDs are secondary storage.'] },
    { title: 'Algorithms', topic: 'Algorithms & flowcharts', lines: ['An algorithm is a finite, ordered set of well-defined steps for solving a problem.', 'Properties: finiteness (it ends), definiteness (each step is clear), input, output and effectiveness.'] },
    { title: 'Flowcharts', topic: 'Algorithms & flowcharts', lines: ['Oval = start/end (terminal). Parallelogram = input/output.', 'Rectangle = process. Diamond = decision (yes/no).'] },
    { title: 'Programming languages', topic: 'Programming languages', lines: ['Machine language is binary; assembly language uses mnemonics and needs an assembler.', 'High-level languages (Python, Java, C) need a compiler, which translates the whole program first, or an interpreter, which runs it line by line.'] },
  ],
  questions: [
    { topic: 'Number systems', page: 3, q: 'What is the binary number 1011 in decimal?', o: ['9', '11', '13', '10'], a: 1, why: '1011₂ = 8 + 0 + 2 + 1 = 11. Each bit is multiplied by its power of 2.' },
    { topic: 'Number systems', page: 2, q: 'Hexadecimal is a base-___ number system.', o: ['8', '10', '16', '2'], a: 2, why: 'Hexadecimal uses 16 symbols: 0–9 and A–F.' },
    { topic: 'Computer hardware', page: 4, q: 'Which part of the CPU performs arithmetic and logical operations?', o: ['Control Unit', 'ALU', 'Register', 'RAM'], a: 1, why: 'The Arithmetic and Logic Unit (ALU) does calculations and comparisons; the Control Unit directs operations.' },
    { topic: 'Computer hardware', page: 5, q: 'Which memory loses its contents when the power is switched off?', o: ['ROM', 'SSD', 'RAM', 'Hard disk'], a: 2, why: 'RAM is volatile. ROM, SSDs and hard disks keep their data without power.' },
    { topic: 'Algorithms & flowcharts', page: 7, q: 'Which flowchart symbol represents a decision?', o: ['Oval', 'Rectangle', 'Diamond', 'Parallelogram'], a: 2, why: 'A diamond shows a decision with yes/no branches.' },
    { topic: 'Algorithms & flowcharts', page: 6, q: 'An algorithm must stop after a limited number of steps. This property is called…', o: ['Definiteness', 'Finiteness', 'Effectiveness', 'Input'], a: 1, why: 'Finiteness means the algorithm always ends after a finite number of steps.' },
    { topic: 'Programming languages', page: 8, q: 'Which translates an entire high-level program before it runs?', o: ['Interpreter', 'Assembler', 'Compiler', 'Loader'], a: 2, why: 'A compiler translates the whole program first; an interpreter works line by line.' },
    { topic: 'Programming languages', page: 8, q: 'Assembly language is translated into machine code by…', o: ['a compiler', 'an assembler', 'an interpreter', 'the ALU'], a: 1, why: 'An assembler converts assembly mnemonics into machine code.' },
  ],
  review: {
    'Number systems': { topic: 'Number systems', page: 3, q: 'What is the decimal value of binary 110?', o: ['5', '6', '7', '3'], a: 1, why: '110₂ = 4 + 2 + 0 = 6.' },
    'Computer hardware': { topic: 'Computer hardware', page: 4, q: 'Which component directs the flow of operations inside the CPU?', o: ['ALU', 'Control Unit', 'ROM', 'SSD'], a: 1, why: 'The Control Unit coordinates and directs operations.' },
    'Algorithms & flowcharts': { topic: 'Algorithms & flowcharts', page: 7, q: 'In a flowchart, a parallelogram represents…', o: ['a decision', 'a process', 'input/output', 'start/end'], a: 2, why: 'Parallelograms are for input and output.' },
    'Programming languages': { topic: 'Programming languages', page: 8, q: 'Which translates and runs a program one line at a time?', o: ['Compiler', 'Interpreter', 'Assembler', 'Linker'], a: 1, why: 'An interpreter executes code line by line.' },
  },
};

const ECO: Template = {
  id: 'eco', label: 'ECO 101 · Principles of Economics I',
  topics: ['Scarcity & opportunity cost', 'Demand & supply', 'Elasticity', 'Market structures'],
  pages: [
    { title: 'What is economics?', topic: 'Scarcity & opportunity cost', lines: ['Economics studies how people allocate scarce resources to satisfy unlimited wants.', 'Because resources are scarce, every choice involves a trade-off.'] },
    { title: 'Opportunity cost', topic: 'Scarcity & opportunity cost', lines: ['Opportunity cost is the value of the next best alternative given up.', 'If you spend ₦2,000 on a textbook instead of data, the data is your opportunity cost.'] },
    { title: 'The law of demand', topic: 'Demand & supply', lines: ['Other things being equal, as price rises, quantity demanded falls.', 'The demand curve slopes downward from left to right.'] },
    { title: 'The law of supply', topic: 'Demand & supply', lines: ['As price rises, quantity supplied rises; the supply curve slopes upward.', 'Equilibrium is where quantity demanded equals quantity supplied.'] },
    { title: 'Movements vs shifts', topic: 'Demand & supply', lines: ['A change in the good’s own price causes a movement along the demand curve.', 'Changes in income, tastes or the prices of related goods shift the whole curve.'] },
    { title: 'Price elasticity of demand', topic: 'Elasticity', lines: ['PED = % change in quantity demanded ÷ % change in price.', 'If |PED| > 1 demand is elastic; if |PED| < 1 it is inelastic; = 1 is unit elastic.'] },
    { title: 'Elasticity in practice', topic: 'Elasticity', lines: ['Necessities with few substitutes, such as salt, tend to be inelastic.', 'Goods with many close substitutes tend to be elastic.'] },
    { title: 'Market structures', topic: 'Market structures', lines: ['Perfect competition: many sellers, identical products. Monopoly: one seller, high barriers to entry.', 'Oligopoly: a few large firms. Monopolistic competition: many sellers with differentiated products.'] },
  ],
  questions: [
    { topic: 'Scarcity & opportunity cost', page: 2, q: 'The value of the next best alternative given up is called…', o: ['marginal cost', 'opportunity cost', 'sunk cost', 'fixed cost'], a: 1, why: 'Opportunity cost is what you give up by choosing one option over the next best one.' },
    { topic: 'Scarcity & opportunity cost', page: 1, q: 'Economics exists mainly because resources are…', o: ['unlimited', 'free', 'scarce', 'evenly shared'], a: 2, why: 'Scarcity forces choices — that is the core problem economics studies.' },
    { topic: 'Demand & supply', page: 3, q: 'By the law of demand, when price rises, quantity demanded…', o: ['rises', 'falls', 'stays the same', 'doubles'], a: 1, why: 'Price and quantity demanded move in opposite directions, other things being equal.' },
    { topic: 'Demand & supply', page: 5, q: 'A rise in consumers’ income causes…', o: ['a movement along the demand curve', 'a shift of the demand curve', 'a fall in supply', 'no change'], a: 1, why: 'Income is a non-price factor, so the whole demand curve shifts.' },
    { topic: 'Elasticity', page: 6, q: 'Price rises 10% and quantity demanded falls 20%. Demand is…', o: ['inelastic', 'unit elastic', 'elastic', 'perfectly inelastic'], a: 2, why: 'PED = 20 ÷ 10 = 2, which is greater than 1, so demand is elastic.' },
    { topic: 'Elasticity', page: 7, q: 'Demand for a necessity with few substitutes is usually…', o: ['elastic', 'inelastic', 'unit elastic', 'perfectly elastic'], a: 1, why: 'People keep buying necessities even when price rises, so demand is inelastic.' },
    { topic: 'Market structures', page: 8, q: 'A market with a single seller and high barriers to entry is a…', o: ['oligopoly', 'monopoly', 'perfect competition', 'monopolistic competition'], a: 1, why: 'One seller plus high barriers to entry defines a monopoly.' },
    { topic: 'Market structures', page: 8, q: 'Many sellers offering slightly different products describes…', o: ['perfect competition', 'monopoly', 'monopolistic competition', 'oligopoly'], a: 2, why: 'Differentiated products from many sellers is monopolistic competition.' },
  ],
  review: {
    'Scarcity & opportunity cost': { topic: 'Scarcity & opportunity cost', page: 2, q: 'You study on Saturday instead of working a ₦5,000 shift. Your opportunity cost is…', o: ['₦0', 'the study time', 'the ₦5,000 shift', 'your textbook'], a: 2, why: 'The shift was the next best alternative you gave up.' },
    'Demand & supply': { topic: 'Demand & supply', page: 5, q: 'A change in the good’s own price causes…', o: ['a shift of demand', 'a movement along the demand curve', 'a shift of supply', 'nothing'], a: 1, why: 'Own-price changes move you along the existing curve.' },
    Elasticity: { topic: 'Elasticity', page: 6, q: 'A PED of 0.4 means demand is…', o: ['elastic', 'inelastic', 'unit elastic', 'perfectly elastic'], a: 1, why: '0.4 is less than 1, so demand is inelastic.' },
    'Market structures': { topic: 'Market structures', page: 8, q: 'A few large firms dominating a market is called…', o: ['monopoly', 'oligopoly', 'perfect competition', 'monopsony'], a: 1, why: 'Oligopoly means a market led by a few large firms.' },
  },
};

const BIO: Template = {
  id: 'bio', label: 'BIO 101 · General Biology I',
  topics: ['Cell structure', 'Cell division', 'Microscopy', 'Classification'],
  pages: [
    { title: 'The cell theory', topic: 'Cell structure', lines: ['All living things are made of cells, and the cell is the basic unit of life.', 'New cells come only from pre-existing cells.'] },
    { title: 'Prokaryotes and eukaryotes', topic: 'Cell structure', lines: ['Prokaryotic cells, such as bacteria, have no true nucleus and no membrane-bound organelles.', 'Eukaryotic cells have a nucleus and membrane-bound organelles.'] },
    { title: 'Organelles', topic: 'Cell structure', lines: ['Mitochondria are the site of aerobic respiration, producing ATP. Ribosomes make proteins.', 'Chloroplasts carry out photosynthesis; the nucleus holds the DNA.'] },
    { title: 'Plant vs animal cells', topic: 'Cell structure', lines: ['Plant cells have a cellulose cell wall, a large permanent vacuole and chloroplasts.', 'Animal cells have none of these.'] },
    { title: 'Mitosis', topic: 'Cell division', lines: ['Mitosis produces two genetically identical daughter cells.', 'Stages: prophase, metaphase, anaphase, telophase.'] },
    { title: 'Meiosis', topic: 'Cell division', lines: ['Meiosis produces four haploid cells (gametes).', 'Crossing over during meiosis creates genetic variation.'] },
    { title: 'Microscopy', topic: 'Microscopy', lines: ['Magnification = image size ÷ actual size.', 'Electron microscopes give far higher resolution than light microscopes.'] },
    { title: 'Classification', topic: 'Classification', lines: ['Kingdom → Phylum → Class → Order → Family → Genus → Species.', 'Binomial nomenclature names an organism by genus and species, e.g. Homo sapiens.'] },
  ],
  questions: [
    { topic: 'Cell structure', page: 3, q: 'Which organelle is the site of aerobic respiration?', o: ['Ribosome', 'Mitochondrion', 'Golgi body', 'Nucleus'], a: 1, why: 'Mitochondria carry out aerobic respiration and release energy as ATP.' },
    { topic: 'Cell structure', page: 2, q: 'Prokaryotic cells lack…', o: ['a cell membrane', 'ribosomes', 'a true nucleus', 'DNA'], a: 2, why: 'Prokaryotes have DNA and ribosomes but no membrane-bound nucleus.' },
    { topic: 'Cell division', page: 5, q: 'Mitosis produces…', o: ['four haploid cells', 'two identical cells', 'gametes only', 'one cell'], a: 1, why: 'Mitosis gives two genetically identical daughter cells.' },
    { topic: 'Cell division', page: 6, q: 'Crossing over, which creates variation, happens during…', o: ['mitosis', 'meiosis', 'binary fission', 'osmosis'], a: 1, why: 'Crossing over happens in meiosis, mixing genes between chromosomes.' },
    { topic: 'Microscopy', page: 7, q: 'Magnification equals…', o: ['actual size ÷ image size', 'image size ÷ actual size', 'image size × actual size', 'lens power ÷ 10'], a: 1, why: 'Magnification = image size ÷ actual size.' },
    { topic: 'Microscopy', page: 7, q: 'Which microscope gives the highest resolution?', o: ['Hand lens', 'Light microscope', 'Electron microscope', 'Dissecting microscope'], a: 2, why: 'Electron microscopes resolve far smaller detail than light microscopes.' },
    { topic: 'Classification', page: 8, q: 'In Homo sapiens, “Homo” is the…', o: ['species', 'family', 'genus', 'order'], a: 2, why: 'The first name in binomial nomenclature is the genus.' },
    { topic: 'Classification', page: 8, q: 'Which order runs from broadest to narrowest?', o: ['Kingdom → Phylum → Class', 'Class → Phylum → Kingdom', 'Genus → Family → Order', 'Species → Genus → Kingdom'], a: 0, why: 'Kingdom is the broadest rank; species is the narrowest.' },
  ],
  review: {
    'Cell structure': { topic: 'Cell structure', page: 4, q: 'Which structure is found in plant cells but not animal cells?', o: ['Cell membrane', 'Cell wall', 'Mitochondrion', 'Ribosome'], a: 1, why: 'Only plant cells have a cellulose cell wall.' },
    'Cell division': { topic: 'Cell division', page: 6, q: 'How many daughter cells does meiosis produce?', o: ['1', '2', '4', '8'], a: 2, why: 'Meiosis produces four haploid cells.' },
    Microscopy: { topic: 'Microscopy', page: 7, q: 'An image is 20 mm long and the real object is 0.5 mm. The magnification is…', o: ['10×', '40×', '100×', '0.025×'], a: 1, why: '20 ÷ 0.5 = 40, so the magnification is 40×.' },
    Classification: { topic: 'Classification', page: 8, q: 'Binomial nomenclature names an organism by its…', o: ['kingdom and phylum', 'genus and species', 'family and order', 'class and species'], a: 1, why: 'Two names: genus, then species.' },
  },
};

const GST: Template = {
  id: 'gst', label: 'GST 111 · Communication in English',
  topics: ['Parts of speech', 'Sentence types', 'Concord', 'Punctuation'],
  pages: [
    { title: 'Communication', topic: 'Parts of speech', lines: ['Communication is the process of sharing meaning.', 'Its elements are sender, message, channel, receiver and feedback.'] },
    { title: 'Parts of speech', topic: 'Parts of speech', lines: ['Noun, pronoun, verb, adjective, adverb, preposition, conjunction and interjection.', 'Conjunctions such as and, but and because join words or clauses.'] },
    { title: 'Adjectives and adverbs', topic: 'Parts of speech', lines: ['Adjectives describe nouns: a quick reply.', 'Adverbs modify verbs, adjectives or other adverbs, and often end in -ly: she sang beautifully.'] },
    { title: 'Sentences by structure', topic: 'Sentence types', lines: ['Simple: one independent clause. Compound: two independent clauses joined by a coordinating conjunction.', 'Complex: an independent clause plus at least one dependent clause.'] },
    { title: 'Sentences by function', topic: 'Sentence types', lines: ['Declarative (statement), interrogative (question), imperative (command or request), exclamatory (strong feeling).'] },
    { title: 'Subject–verb concord', topic: 'Concord', lines: ['A singular subject takes a singular verb: Each of the students has a book.', 'With neither…nor, the verb agrees with the nearer subject: Neither the lecturer nor the students are ready.'] },
    { title: 'Punctuation I', topic: 'Punctuation', lines: ['A semicolon can join two closely related independent clauses without a conjunction.', 'A comma alone cannot do this (that is a comma splice).'] },
    { title: 'Punctuation II', topic: 'Punctuation', lines: ['An apostrophe shows possession or a missing letter.', '“Its” is possessive; “it’s” means “it is”.'] },
  ],
  questions: [
    { topic: 'Parts of speech', page: 3, q: 'In “She sang beautifully”, “beautifully” is…', o: ['an adjective', 'an adverb', 'a noun', 'a preposition'], a: 1, why: 'It describes how she sang, so it modifies the verb — an adverb.' },
    { topic: 'Parts of speech', page: 2, q: 'Which word is a conjunction?', o: ['quickly', 'under', 'because', 'happy'], a: 2, why: '“Because” joins clauses; it is a conjunction.' },
    { topic: 'Sentence types', page: 5, q: '“Close the door.” is what type of sentence?', o: ['Declarative', 'Interrogative', 'Imperative', 'Exclamatory'], a: 2, why: 'It gives a command, so it is imperative.' },
    { topic: 'Sentence types', page: 4, q: '“I was tired, but I finished the essay.” is…', o: ['simple', 'compound', 'complex', 'a fragment'], a: 1, why: 'Two independent clauses joined by “but” make a compound sentence.' },
    { topic: 'Concord', page: 6, q: 'Each of the students ___ a laptop.', o: ['have', 'has', 'are having', 'were having'], a: 1, why: '“Each” is singular, so it takes “has”.' },
    { topic: 'Concord', page: 6, q: 'Neither the lecturer nor the students ___ ready.', o: ['is', 'was', 'are', 'has'], a: 2, why: 'With neither…nor, agree with the nearer subject — “students” is plural.' },
    { topic: 'Punctuation', page: 7, q: 'Which mark can join two independent clauses without a conjunction?', o: ['Comma', 'Semicolon', 'Apostrophe', 'Hyphen'], a: 1, why: 'A semicolon can link related independent clauses; a comma cannot.' },
    { topic: 'Punctuation', page: 8, q: 'Choose the correct sentence.', o: ['The dog wagged it’s tail.', 'The dog wagged its tail.', 'The dog wagged its’ tail.', 'The dog wagged it tail.'], a: 1, why: '“Its” (no apostrophe) is the possessive form.' },
  ],
  review: {
    'Parts of speech': { topic: 'Parts of speech', page: 3, q: 'In “a quick reply”, “quick” is…', o: ['an adverb', 'an adjective', 'a verb', 'a pronoun'], a: 1, why: 'It describes the noun “reply”, so it is an adjective.' },
    'Sentence types': { topic: 'Sentence types', page: 4, q: '“When it rains, the road floods.” is a…', o: ['simple sentence', 'compound sentence', 'complex sentence', 'question'], a: 2, why: '“When it rains” is a dependent clause, making it complex.' },
    Concord: { topic: 'Concord', page: 6, q: 'Every student ___ to register before Friday.', o: ['need', 'needs', 'are needing', 'have'], a: 1, why: '“Every student” is singular, so it takes “needs”.' },
    Punctuation: { topic: 'Punctuation', page: 8, q: 'In “It’s raining”, the apostrophe shows…', o: ['possession', 'a missing letter', 'a plural', 'nothing'], a: 1, why: '“It’s” is short for “it is” — the apostrophe replaces the missing “i”.' },
  },
};

export const TEMPLATES: Record<string, Template> = { csc: CSC, eco: ECO, bio: BIO, gst: GST };

export function templateFor(code: string): { tpl: Template; matched: boolean } {
  const p = code.replace(/\s/g, '').slice(0, 3).toUpperCase();
  if (['CSC', 'CIT', 'COS', 'CMP'].includes(p)) return { tpl: CSC, matched: true };
  if (['ECO', 'ECN'].includes(p)) return { tpl: ECO, matched: true };
  if (['BIO', 'MCB', 'ZOO', 'BOT', 'BCH'].includes(p)) return { tpl: BIO, matched: true };
  if (['GST', 'ENG', 'GNS'].includes(p)) return { tpl: GST, matched: true };
  return { tpl: CSC, matched: false };
}
