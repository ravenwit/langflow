import { DialogueTurn, ScaffoldingConfig, WordCard, SentencePart } from "@/lib/scenario/types";
import { AnalyticStep, BreakdownResult } from "./types";

const PAUSE_PER_WORD_MS = 1500;

interface LinguisticProfile {
  lemma: string;
  meaning: string;
  pos: string;
  role: string;
  morphology: string;
  rule: string;
}

// Core German Lexicon & Morphosyntactic Knowledge Base for High-Precision Analysis
const LEXICON_DATABASE: Record<string, LinguisticProfile> = {
  // Pronouns & Demonstratives
  das: {
    lemma: "das",
    meaning: "that / this / the",
    pos: "Demonstrative / Pronoun",
    role: "SUBJ",
    morphology: "Nom./Akk. Sg. Neut.",
    rule: "Functions as a demonstrative pronoun acting as subject or object in neuter singular.",
  },
  dies: {
    lemma: "dies",
    meaning: "this",
    pos: "Demonstrative Pronoun",
    role: "SUBJ",
    morphology: "Nom. Sg. Neut.",
    rule: "Demonstrative pronoun pointing to an immediate concept or object.",
  },
  ich: {
    lemma: "ich",
    meaning: "I",
    pos: "Personal Pronoun",
    role: "SUBJ",
    morphology: "1st Person Sg. Nominative",
    rule: "Subject pronoun triggering 1st-person singular verb conjugation (e.g., -e ending).",
  },
  du: {
    lemma: "du",
    meaning: "you (informal sg.)",
    pos: "Personal Pronoun",
    role: "SUBJ",
    morphology: "2nd Person Sg. Nominative",
    rule: "Informal singular subject pronoun triggering -st verb conjugation.",
  },
  er: {
    lemma: "er",
    meaning: "he",
    pos: "Personal Pronoun",
    role: "SUBJ",
    morphology: "3rd Person Sg. Masc. Nominative",
    rule: "Masculine 3rd-person subject pronoun.",
  },
  sie: {
    lemma: "sie",
    meaning: "she / they",
    pos: "Personal Pronoun",
    role: "SUBJ",
    morphology: "3rd Person Sg./Pl. Nominative",
    rule: "Personal pronoun (she / they / formal you).",
  },
  wir: {
    lemma: "wir",
    meaning: "we",
    pos: "Personal Pronoun",
    role: "SUBJ",
    morphology: "1st Person Pl. Nominative",
    rule: "1st-person plural subject pronoun triggering -en verb ending.",
  },

  // Verbs & Copulas
  ist: {
    lemma: "sein",
    meaning: "is",
    pos: "Copula Verb (Linking)",
    role: "VERB",
    morphology: "3rd Person Sg. Present Indicative",
    rule: "Conjugated form of irregular copula 'sein'. Occupies Position 2 in main declarative clauses and connects subject to predicate adjective/noun.",
  },
  sind: {
    lemma: "sein",
    meaning: "are",
    pos: "Copula Verb",
    role: "VERB",
    morphology: "1st/3rd Person Pl. Present Indicative",
    rule: "Plural conjugated form of 'sein'. Occupies Position 2 in main clauses.",
  },
  bin: {
    lemma: "sein",
    meaning: "am",
    pos: "Copula Verb",
    role: "VERB",
    morphology: "1st Person Sg. Present Indicative",
    rule: "1st-person singular form of 'sein' (Ich bin).",
  },
  bist: {
    lemma: "sein",
    meaning: "are",
    pos: "Copula Verb",
    role: "VERB",
    morphology: "2nd Person Sg. Present Indicative",
    rule: "2nd-person singular informal form of 'sein' (Du bist).",
  },
  war: {
    lemma: "sein",
    meaning: "was",
    pos: "Copula Verb (Präteritum)",
    role: "VERB",
    morphology: "1st/3rd Person Sg. Simple Past",
    rule: "Past tense of 'sein'.",
  },
  habe: {
    lemma: "haben",
    meaning: "have",
    pos: "Auxiliary / Transitive Verb",
    role: "VERB",
    morphology: "1st Person Sg. Present Indicative",
    rule: "Position 2 finite auxiliary verb forming Perfekt compound past tense with end-bracket past participle.",
  },
  hat: {
    lemma: "haben",
    meaning: "has",
    pos: "Auxiliary / Transitive Verb",
    role: "VERB",
    morphology: "3rd Person Sg. Present Indicative",
    rule: "3rd-person singular auxiliary verb in Position 2.",
  },
  haben: {
    lemma: "haben",
    meaning: "have / to have",
    pos: "Auxiliary / Infinitive",
    role: "VERB",
    morphology: "1st/3rd Person Pl. Present or Infinitive",
    rule: "Finite auxiliary verb or base infinitive.",
  },
  lernen: {
    lemma: "lernen",
    meaning: "to learn / learning",
    pos: "Verb (Infinitive / Subject Clause)",
    role: "INF-SUBJ",
    morphology: "Infinitive",
    rule: "Infinitive verb acting as the subject of the clause ('Deutsch lernen' = 'Learning German').",
  },
  lerne: {
    lemma: "lernen",
    meaning: "learn / am learning",
    pos: "Main Verb",
    role: "VERB",
    morphology: "1st Person Sg. Present",
    rule: "Regular verb inflected for 1st-person singular subject.",
  },
  lernt: {
    lemma: "lernen",
    meaning: "learns",
    pos: "Main Verb",
    role: "VERB",
    morphology: "3rd Person Sg. Present",
    rule: "Regular 3rd-person singular present form.",
  },
  optimiere: {
    lemma: "optimieren",
    meaning: "optimize / am optimizing",
    pos: "Main Verb",
    role: "VERB",
    morphology: "1st Person Sg. Present",
    rule: "Regular transitive verb in Position 2 taking an Accusative direct object.",
  },
  optimiert: {
    lemma: "optimieren",
    meaning: "optimizes / optimized",
    pos: "Main Verb / Participle",
    role: "VERB",
    morphology: "3rd Person Sg. or Past Participle",
    rule: "Conjugated 3rd person singular present or past participle form.",
  },
  gestartet: {
    lemma: "starten",
    meaning: "started / launched",
    pos: "Past Participle (Partizip II)",
    role: "VERB-PART",
    morphology: "Partizip II (ge-start-et)",
    rule: "Past participle placed at the sentence end-bracket (Satzklammer) in German Perfekt tense.",
  },
  geprüft: {
    lemma: "prüfen",
    meaning: "checked / verified / tested",
    pos: "Past Participle (Partizip II)",
    role: "VERB-PART",
    morphology: "Partizip II (ge-prüf-t)",
    rule: "Past participle closing the verbal bracket at the final position of the clause.",
  },
  übe: {
    lemma: "üben",
    meaning: "practice",
    pos: "Main Verb",
    role: "VERB",
    morphology: "1st Person Sg. Present",
    rule: "Conjugated main verb in Position 2.",
  },
  beginnen: {
    lemma: "beginnen",
    meaning: "to begin / start",
    pos: "Main Verb (Infinitive)",
    role: "VERB-INF",
    morphology: "Infinitive",
    rule: "Base infinitive placed at the end of the clause following modal or auxiliary construction.",
  },
  machst: {
    lemma: "machen",
    meaning: "do / make",
    pos: "Main Verb",
    role: "VERB",
    morphology: "2nd Person Sg. Present",
    rule: "Conjugated verb in Position 2 of an open question (W-Frage).",
  },
  lass: {
    lemma: "lassen",
    meaning: "let",
    pos: "Imperative / Modal",
    role: "VERB",
    morphology: "Imperative Sg.",
    rule: "Imperative verb in Position 1 forming the hortative construction 'Lass uns...' (Let's...).",
  },

  // Adjectives & Adverbs
  toll: {
    lemma: "toll",
    meaning: "great / fantastic / awesome",
    pos: "Predicate Adjective",
    role: "PRED-ADJ",
    morphology: "Base Form (Uninflected)",
    rule: "In German, predicate adjectives following 'sein' do NOT take adjective declension endings (unlike attributive adjectives preceding nouns).",
  },
  interessant: {
    lemma: "interessant",
    meaning: "interesting",
    pos: "Predicate Adjective",
    role: "PRED-ADJ",
    morphology: "Base Form (Uninflected)",
    rule: "Predicate adjective modifying the subject clause 'Deutsch lernen'. Stays uninflected after copula verb 'sein'.",
  },
  gut: {
    lemma: "gut",
    meaning: "good / well",
    pos: "Adjective / Adverb",
    role: "PRED-ADJ",
    morphology: "Base Form",
    rule: "Uninflected predicate adjective or adverb of manner.",
  },
  schön: {
    lemma: "schön",
    meaning: "beautiful / nice",
    pos: "Adjective",
    role: "PRED-ADJ",
    morphology: "Base Form",
    rule: "Uninflected predicate adjective.",
  },
  einfachen: {
    lemma: "einfach",
    meaning: "simple / easy",
    pos: "Attributive Adjective",
    role: "ADJ-ATTR",
    morphology: "Dative Fem. Sg. Weak Declension (-en)",
    rule: "Attributive adjective preceding noun 'Frage' after preposition 'mit' (governs Dative case).",
  },
  bereit: {
    lemma: "bereit",
    meaning: "ready",
    pos: "Predicate Adjective",
    role: "PRED-ADJ",
    morphology: "Base Form (Uninflected)",
    rule: "Predicate adjective expressing state ('Ich bin bereit').",
  },
  sehr: {
    lemma: "sehr",
    meaning: "very",
    pos: "Adverb of Degree",
    role: "ADV-DEGREE",
    morphology: "Invariable",
    rule: "Adverb of degree qualifying the adjective 'interessant' to amplify intensity.",
  },
  gerne: {
    lemma: "gern / gerne",
    meaning: "gladly / with pleasure (likes to)",
    pos: "Adverb of Attitude",
    role: "ADV-MODAL",
    morphology: "Invariable",
    rule: "Modal adverb used with verbs to express preference or enjoyment ('Ich lerne gerne' = 'I like to learn').",
  },
  gern: {
    lemma: "gern",
    meaning: "gladly / like to",
    pos: "Adverb of Attitude",
    role: "ADV-MODAL",
    morphology: "Invariable",
    rule: "Modal adverb indicating enjoyment of an activity.",
  },
  bereits: {
    lemma: "bereits",
    meaning: "already",
    pos: "Temporal Adverb",
    role: "ADV-TIME",
    morphology: "Invariable",
    rule: "Temporal adverb indicating prior completion of the action.",
  },
  heute: {
    lemma: "heute",
    meaning: "today",
    pos: "Temporal Adverb",
    role: "ADV-TIME",
    morphology: "Invariable",
    rule: "Temporal adverb indicating present time frame.",
  },
  wunderbar: {
    lemma: "wunderbar",
    meaning: "wonderful / wonderfully",
    pos: "Adjective / Interjection",
    role: "DISCOURSE",
    morphology: "Invariable Discourse Marker",
    rule: "Discourse particle / conversational conversational affirmative marker.",
  },
  hallo: {
    lemma: "hallo",
    meaning: "hello",
    pos: "Interjection / Greeting",
    role: "GREETING",
    morphology: "Invariable",
    rule: "Conversational salutation formula.",
  },
  ja: {
    lemma: "ja",
    meaning: "yes",
    pos: "Affirmative Particle",
    role: "PARTICLE",
    morphology: "Invariable",
    rule: "Sentence-initial affirmative discourse marker.",
  },
  nein: {
    lemma: "nein",
    meaning: "no",
    pos: "Negative Particle",
    role: "PARTICLE",
    morphology: "Invariable",
    rule: "Sentence-initial negative response particle.",
  },

  // Nouns & Technical Entities
  deutsch: {
    lemma: "Deutsch",
    meaning: "German (language)",
    pos: "Proper Noun (Neuter)",
    role: "NOUN-OBJ",
    morphology: "Neuter Sg. (Zero Article)",
    rule: "Name of the language used without article as object of the infinitive 'lernen'.",
  },
  simulation: {
    lemma: "Simulation",
    meaning: "simulation",
    pos: "Noun (Feminine)",
    role: "AKK-OBJ",
    morphology: "Fem. Sg. Accusative (die Simulation)",
    rule: "Feminine direct object receiving the action of 'gestartet'.",
  },
  modell: {
    lemma: "Modell",
    meaning: "model",
    pos: "Noun (Neuter)",
    role: "PREP-OBJ",
    morphology: "Neut. Sg. Accusative (das Modell)",
    rule: "Object of the preposition 'für' (which strictly demands Accusative case).",
  },
  ergebnis: {
    lemma: "Ergebnis",
    meaning: "result / output",
    pos: "Noun (Neuter)",
    role: "AKK-OBJ",
    morphology: "Neut. Sg. Accusative (das Ergebnis)",
    rule: "Neuter noun in Accusative case acting as direct object of 'geprüft'.",
  },
  übung: {
    lemma: "Übung",
    meaning: "exercise / practice",
    pos: "Noun (Feminine)",
    role: "DAT-OBJ",
    morphology: "Fem. Sg. Dative (bei der Übung)",
    rule: "Object of preposition 'bei' (which strictly requires Dative case).",
  },
  thema: {
    lemma: "Thema",
    meaning: "topic / theme",
    pos: "Noun (Neuter)",
    role: "DAT-OBJ",
    morphology: "Neut. Sg. Dative (zum Thema = zu dem Thema)",
    rule: "Object of contracted preposition 'zum' (zu + dem, governing Dative).",
  },
  frage: {
    lemma: "Frage",
    meaning: "question",
    pos: "Noun (Feminine)",
    role: "DAT-OBJ",
    morphology: "Fem. Sg. Dative (mit einer Frage)",
    rule: "Object of preposition 'mit' (governs Dative case; indefinite article: 'einer').",
  },
  tag: {
    lemma: "Tag",
    meaning: "day",
    pos: "Noun (Masculine)",
    role: "AKK-TIME",
    morphology: "Masc. Sg. Accusative (jeden Tag)",
    rule: "Adverbial accusative phrase of time expressing daily frequency.",
  },

  // Articles & Determiners
  die: {
    lemma: "der/die/das",
    meaning: "the",
    pos: "Definite Article",
    role: "ART",
    morphology: "Fem. Sg. Nom./Akk. or Plural",
    rule: "Definite article agreeing in gender, number, and case with the following noun.",
  },
  der: {
    lemma: "der/die/das",
    meaning: "the",
    pos: "Definite Article",
    role: "ART",
    morphology: "Masc. Sg. Nom. or Fem. Dative",
    rule: "Definite article inflected for masculine Nominative or feminine Dative/Genitive.",
  },
  dem: {
    lemma: "der/die/das",
    meaning: "the",
    pos: "Definite Article",
    role: "ART",
    morphology: "Masc./Neut. Sg. Dative",
    rule: "Dative masculine or neuter definite article.",
  },
  den: {
    lemma: "der/die/das",
    meaning: "the",
    pos: "Definite Article",
    role: "ART",
    morphology: "Masc. Sg. Accusative or Plural Dative",
    rule: "Accusative masculine singular or Dative plural definite article.",
  },
  einer: {
    lemma: "ein",
    meaning: "a / an",
    pos: "Indefinite Article",
    role: "ART",
    morphology: "Fem. Sg. Dative",
    rule: "Indefinite article showing feminine Dative case ending (-er) after 'mit'.",
  },
  einen: {
    lemma: "ein",
    meaning: "a / an",
    pos: "Indefinite Article",
    role: "ART",
    morphology: "Masc. Sg. Accusative",
    rule: "Indefinite article showing masculine Accusative case ending (-en).",
  },
  ein: {
    lemma: "ein",
    meaning: "a / an",
    pos: "Indefinite Article",
    role: "ART",
    morphology: "Neut./Masc. Sg. Nominative",
    rule: "Base indefinite article for neuter/masculine nominative.",
  },
  uns: {
    lemma: "wir",
    meaning: "us",
    pos: "Reflexive / Personal Pronoun",
    role: "AKK-OBJ",
    morphology: "1st Person Pl. Accusative",
    rule: "Object pronoun in the hortative construction 'Lass uns...'.",
  },
  unserer: {
    lemma: "unser",
    meaning: "our",
    pos: "Possessive Determiner",
    role: "POSS-DET",
    morphology: "Fem. Sg. Dative",
    rule: "Possessive determiner agreeing with feminine Dative noun 'Übung' after 'bei'.",
  },
  jeden: {
    lemma: "jeder",
    meaning: "every",
    pos: "Indefinite Determiner",
    role: "DET-TIME",
    morphology: "Masc. Sg. Accusative",
    rule: "Determiner inflected with masculine Accusative ending (-en) for time expression 'jeden Tag'.",
  },

  // Prepositions & Connectors
  für: {
    lemma: "für",
    meaning: "for",
    pos: "Preposition (Accusative)",
    role: "PREP",
    morphology: "Accusative Preposition",
    rule: "Strictly governs the ACCUSATIVE case (DOGFU preposition: durch, ohne, gegen, für, um).",
  },
  bei: {
    lemma: "bei",
    meaning: "at / during / with",
    pos: "Preposition (Dative)",
    role: "PREP",
    morphology: "Dative Preposition",
    rule: "Strictly governs the DATIVE case (aus, bei, mit, nach, seit, von, zu).",
  },
  zum: {
    lemma: "zu + dem",
    meaning: "to the / on the",
    pos: "Contracted Preposition",
    role: "PREP-ART",
    morphology: "Dative (zu + dem)",
    rule: "Contraction of Dative preposition 'zu' and neuter definite article 'dem'.",
  },
  mit: {
    lemma: "mit",
    meaning: "with",
    pos: "Preposition (Dative)",
    role: "PREP",
    morphology: "Dative Preposition",
    rule: "Preposition strictly requiring the Dative case for its following noun phrase.",
  },
  willkommen: {
    lemma: "willkommen",
    meaning: "welcome",
    pos: "Adjective / Greeting",
    role: "GREETING",
    morphology: "Invariable",
    rule: "Greeting formula welcoming the learner.",
  },
  was: {
    lemma: "was",
    meaning: "what",
    pos: "Interrogative Pronoun",
    role: "W-FRAGE",
    morphology: "Neuter Question Word",
    rule: "Interrogative pronoun in clause-initial Position 1, triggering verb in Position 2.",
  },
};

/**
 * Analyzes an individual German token in its syntactic context and returns a complete,
 * pedagogically rich WordCard constituent with base lemma, English meaning, POS, morphology,
 * and explicit German grammar rule.
 */
export function analyzeGermanConstituent(
  rawWord: string,
  index: number,
  sentenceWords: string[],
  fullSentenceDe?: string
): WordCard {
  const cleanWord = rawWord.replace(/[.,!?;:"'«»()]/g, "").trim();
  const lower = cleanWord.toLowerCase();

  // 1. Direct database match
  const profile = LEXICON_DATABASE[lower];
  if (profile) {
    return {
      word_de: cleanWord,
      grammatical_role: profile.role,
      correct_position: index,
      lemma_de: profile.lemma,
      meaning_l1: profile.meaning,
      part_of_speech: profile.pos,
      morphology: profile.morphology,
      rule_explanation: profile.rule,
    };
  }

  // 2. Intelligent Morphosyntactic Inference Heuristics
  const isCapitalized = /^[A-ZÄÖÜ]/.test(cleanWord);
  const isVerbEnding = /(en|st|te|ten|et)$/.test(cleanWord);
  const isGeParticiple = /^ge[a-zäöü]+(t|en)$/.test(lower);

  // Capitalized word not at sentence start is likely a Noun
  if (isCapitalized && index > 0) {
    return {
      word_de: cleanWord,
      grammatical_role: "NOUN",
      correct_position: index,
      lemma_de: cleanWord,
      meaning_l1: `${cleanWord} (noun)`,
      part_of_speech: "German Noun",
      morphology: "Capitalized Noun",
      rule_explanation: `German nouns are always capitalized. In sentence structure, nouns function as subjects, direct accusative objects, or dative recipients depending on the verb and preposition.`,
    };
  }

  // Participle heuristic
  if (isGeParticiple) {
    return {
      word_de: cleanWord,
      grammatical_role: "VERB-PART",
      correct_position: index,
      lemma_de: cleanWord.replace(/^ge/, "").replace(/(t|en)$/, "en"),
      meaning_l1: `${cleanWord} (past participle)`,
      part_of_speech: "Past Participle (Partizip II)",
      morphology: "Partizip II Form",
      rule_explanation: `Past participles are placed in sentence-final position (Satzklammer) when paired with auxiliary verbs 'haben' or 'sein' in the Perfekt tense.`,
    };
  }

  // Position 1 / Position 2 Verb Heuristic
  if (index === 1 || (index === 0 && !isCapitalized)) {
    return {
      word_de: cleanWord,
      grammatical_role: "VERB",
      correct_position: index,
      lemma_de: cleanWord,
      meaning_l1: `${cleanWord} (verb)`,
      part_of_speech: "Finite Verb",
      morphology: "Conjugated Verb Form",
      rule_explanation: `In standard German declarative main clauses, the finite conjugated verb strictly occupies Position 2 (V2 word order).`,
    };
  }

  // Adjective / Adverb fallback
  return {
    word_de: cleanWord,
    grammatical_role: "MODIFIER",
    correct_position: index,
    lemma_de: cleanWord,
    meaning_l1: `${cleanWord}`,
    part_of_speech: isVerbEnding ? "Verb / Modifier" : "Adjective / Adverb",
    morphology: "Modifier Form",
    rule_explanation: `Constituent providing semantic description, temporal/spatial modification, or syntactic linkage in the clause.`,
  };
}

/**
 * Builds the comprehensive list of AnalyticSteps for a dialogue turn.
 * Follows strict contract: returns empty array if annotated_parts is undefined or empty.
 */
export function buildAnalyticSteps(turn: DialogueTurn): AnalyticStep[] {
  if (!turn.annotated_parts || turn.annotated_parts.length === 0) {
    return [];
  }

  return turn.annotated_parts.map((part) => {
    const step: AnalyticStep = {
      part_text: part.text,
      grammatical_role: part.grammatical_role,
      explanation: part.rule_explanation || `[${part.grammatical_role}] ${part.text}`,
      pause_ms: PAUSE_PER_WORD_MS,
    };
    if (part.lemma_de) step.lemma_de = part.lemma_de;
    if (part.meaning_l1) step.meaning_l1 = part.meaning_l1;
    if (part.part_of_speech) step.part_of_speech = part.part_of_speech;
    if (part.morphology) step.morphology = part.morphology;
    if (part.rule_explanation) step.rule_explanation = part.rule_explanation;
    return step;
  });
}

/**
 * Builds the synthetic reconstruction state with scrambled or presorted word cards
 * enriched with full linguistic metadata.
 */
export function buildSyntheticReconstruction(turn: DialogueTurn, scaffolding: ScaffoldingConfig): BreakdownResult {
  const wordCardSet: WordCard[] =
    turn.word_card_set && turn.word_card_set.length > 0
      ? turn.word_card_set.map((c, i) => {
          const analysis = analyzeGermanConstituent(c.word_de, i, turn.word_card_set!.map((x) => x.word_de), turn.text_de);
          return {
            ...c,
            lemma_de: c.lemma_de || analysis.lemma_de,
            meaning_l1: c.meaning_l1 || analysis.meaning_l1,
            part_of_speech: c.part_of_speech || analysis.part_of_speech,
            morphology: c.morphology || analysis.morphology,
            rule_explanation: c.rule_explanation || analysis.rule_explanation,
          };
        })
      : buildFallbackWordCards(turn.text_de);

  if (scaffolding.word_cards_presorted) {
    wordCardSet.sort((a, b) => a.correct_position - b.correct_position);
  } else {
    for (let i = wordCardSet.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [wordCardSet[i], wordCardSet[j]] = [wordCardSet[j], wordCardSet[i]];
    }
  }

  return {
    analytic_steps: buildAnalyticSteps(turn),
    synthetic_word_cards: wordCardSet,
    synthetic_presorted: scaffolding.word_cards_presorted,
  };
}

export function buildFallbackWordCards(text: string): WordCard[] {
  const words = (text || "").split(/\s+/).filter((w) => w.length > 0);
  return words.map((word, index) => {
    const analysis = analyzeGermanConstituent(word, index, words, text);
    return {
      word_de: word,
      grammatical_role: "UNKNOWN",
      correct_position: index + 1,
      lemma_de: analysis.lemma_de,
      meaning_l1: analysis.meaning_l1,
      part_of_speech: analysis.part_of_speech,
      morphology: analysis.morphology,
      rule_explanation: analysis.rule_explanation,
    };
  });
}