import { Injectable } from "@angular/core";

/**
 * AiMockDataService
 * -----------------
 * Dummy data source for the Phase 1.5 Configuration Layer UI prototype.
 * Everything here is static / in-memory. No backend calls. It exists so the
 * admin screens described in ReconMaster_AI_Architecture.md section 10.10 can
 * be reviewed visually before the real config APIs exist.
 */

export type IndexProfileStatus =
  | "DRAFT"
  | "BUILDING"
  | "VERIFYING"
  | "ACTIVE"
  | "RETIRED"
  | "FAILED";

export interface IndexProfile {
  id: string;
  name: string;
  status: IndexProfileStatus;
  embeddingProvider: string;
  embeddingModel: string;
  dimension: number;
  chunkingStrategy: string;
  vectorTable: string;
  chunkCount: number;
  createdBy: string;
  createdAt: string;
  promotedAt?: string;
}

export interface KbDocument {
  id: string;
  fileName: string;
  docId: string;
  module: string;
  feature: string;
  docType: string;
  source: "PRODUCT" | "CLIENT";
  version: number;
  chunkCount: number;
  lastIngested: string;
  status: "INDEXED" | "PENDING" | "FAILED" | "DRAFT";
}

@Injectable({ providedIn: "root" })
export class AiMockDataService {
  // ---- Overview -----------------------------------------------------------
  overview = {
    activeProfileName: "Gemini 1536 / heading split",
    activeProfileStatus: "ACTIVE" as IndexProfileStatus,
    chunkCount: 4182,
    documentCount: 63,
    lastIngestion: "2026-08-25 06:12",
    questionsLast7Days: 1287,
    belowFloorPct: 9.4,
    chatProvider: { name: "Gemini", model: "gemini-2.5-flash", connected: true, latencyMs: 412 },
    embeddingProvider: { name: "Gemini", model: "gemini-embedding-001", connected: true, latencyMs: 233 },
    rebuildInFlight: {
      active: true,
      profileName: "bge-m3 1024 / recursive (data residency)",
      status: "BUILDING" as IndexProfileStatus,
      progressPct: 47,
      chunksDone: 1965,
      chunksTotal: 4182,
      startedBy: "j.mwangi",
      etaMinutes: 7,
    },
  };

  // ---- Index profiles (ingest-time, destructive) --------------------------
  indexProfiles: IndexProfile[] = [
    {
      id: "p1",
      name: "Gemini 1536 / heading split",
      status: "ACTIVE",
      embeddingProvider: "GEMINI",
      embeddingModel: "gemini-embedding-001",
      dimension: 1536,
      chunkingStrategy: "HEADING",
      vectorTable: "kb_vectors_p1",
      chunkCount: 4182,
      createdBy: "system",
      createdAt: "2026-07-02 09:14",
      promotedAt: "2026-07-02 10:01",
    },
    {
      id: "p2",
      name: "bge-m3 1024 / recursive (data residency)",
      status: "BUILDING",
      embeddingProvider: "OLLAMA",
      embeddingModel: "bge-m3",
      dimension: 1024,
      chunkingStrategy: "RECURSIVE",
      vectorTable: "kb_vectors_p2",
      chunkCount: 1965,
      createdBy: "j.mwangi",
      createdAt: "2026-08-26 05:40",
    },
    {
      id: "p3",
      name: "Gemini 3072 / heading split (legacy)",
      status: "RETIRED",
      embeddingProvider: "GEMINI",
      embeddingModel: "gemini-embedding-001",
      dimension: 3072,
      chunkingStrategy: "HEADING",
      vectorTable: "kb_vectors_p0",
      chunkCount: 4020,
      createdBy: "system",
      createdAt: "2026-05-11 11:20",
      promotedAt: "2026-05-11 12:00",
    },
    {
      id: "p4",
      name: "OpenAI 1536 / fixed length (trial)",
      status: "FAILED",
      embeddingProvider: "OPENAI",
      embeddingModel: "text-embedding-3-small",
      dimension: 1536,
      chunkingStrategy: "FIXED_LENGTH",
      vectorTable: "kb_vectors_p4",
      chunkCount: 0,
      createdBy: "a.otieno",
      createdAt: "2026-08-20 15:02",
    },
  ];

  // ---- Documents ----------------------------------------------------------
  documents: KbDocument[] = [
    { id: "d1", fileName: "global-file-reader.user-guide.md", docId: "gfr-user-guide", module: "Global File Reader", feature: "File Reader", docType: "User Guide", source: "PRODUCT", version: 4, chunkCount: 62, lastIngested: "2026-08-25 06:12", status: "INDEXED" },
    { id: "d2", fileName: "gl-onboarding.user-guide.md", docId: "gl-onboarding-guide", module: "GL Maintenance", feature: "GL Onboarding", docType: "User Guide", source: "PRODUCT", version: 7, chunkCount: 88, lastIngested: "2026-08-25 06:12", status: "INDEXED" },
    { id: "d3", fileName: "matching-rules.reference.md", docId: "matching-rules-ref", module: "Matching", feature: "Matching Rules", docType: "Reference", source: "PRODUCT", version: 3, chunkCount: 51, lastIngested: "2026-08-25 06:12", status: "INDEXED" },
    { id: "d4", fileName: "centenary-naming-conventions.docx", docId: "cen-naming", module: "GL Maintenance", feature: "Naming", docType: "Policy", source: "CLIENT", version: 2, chunkCount: 19, lastIngested: "2026-08-24 14:38", status: "INDEXED" },
    { id: "d5", fileName: "centenary-eod-procedure.pdf", docId: "cen-eod", module: "Reconciliation", feature: "EOD", docType: "Procedure", source: "CLIENT", version: 1, chunkCount: 34, lastIngested: "2026-08-24 14:38", status: "INDEXED" },
    { id: "d6", fileName: "exceptions-onboarding.user-guide.md", docId: "exc-onboarding", module: "Recon Engine", feature: "Exceptions Onboarding", docType: "User Guide", source: "PRODUCT", version: 2, chunkCount: 40, lastIngested: "2026-08-25 06:12", status: "INDEXED" },
    { id: "d7", fileName: "centenary-branch-mapping.xlsx", docId: "cen-branch-map", module: "Branches", feature: "Branch Mapping", docType: "Reference", source: "CLIENT", version: 5, chunkCount: 0, lastIngested: "2026-08-26 05:41", status: "PENDING" },
    { id: "d8", fileName: "scheduler-setup.reference.md", docId: "sched-setup", module: "Scheduler", feature: "File Scheduler", docType: "Reference", source: "PRODUCT", version: 1, chunkCount: 0, lastIngested: "2026-08-22 09:03", status: "FAILED" },
  ];

  // ---- Behaviour (query-time runtime profile) -----------------------------
  behaviour = {
    version: 12,
    topK: 8,
    similarityFloor: 0.62,
    rerankEnabled: true,
    rerankModel: "bge-reranker-v2-m3",
    citationsEnabled: true,
    historyDepth: 6,
    rateLimitPerUser: 30,
    dataResidencyLocalOnly: false,
    noAnswerMessage:
      "I couldn't find that in the ReconMaster knowledge base. Try rephrasing, or contact your administrator to add this to the documentation.",
    systemPrompt:
      "You are the ReconMaster assistant. Answer only from the provided context. " +
      "Cite the source section for every claim. If the context does not contain the answer, " +
      "say so plainly rather than guessing. Never invent configuration steps.",
    changedBy: "s.kariuki",
    changedAt: "2026-08-23 11:47",
  };

  systemPromptHistory = [
    { version: 12, changedBy: "s.kariuki", changedAt: "2026-08-23 11:47", note: "Tightened citation requirement" },
    { version: 11, changedBy: "s.kariuki", changedAt: "2026-08-10 08:22", note: "Added no-guessing clause" },
    { version: 10, changedBy: "admin", changedAt: "2026-07-30 16:05", note: "Initial production prompt" },
  ];

  // ---- Models -------------------------------------------------------------
  chatModel = {
    provider: "GEMINI",
    model: "gemini-2.5-flash",
    baseUrl: "",
    temperature: 0.2,
    maxOutputTokens: 2048,
    timeoutMs: 30000,
    contextWindow: 1000000,
    supportsTools: true,
    supportsJsonSchema: true,
    supportsStreaming: true,
    keyRef: "env:GEMINI_API_KEY",
  };

  embeddingModel = {
    provider: "GEMINI",
    model: "gemini-embedding-001",
    baseUrl: "",
    dimension: 1536,
    batchSize: 100,
    keyRef: "env:GEMINI_API_KEY",
  };

  providerOptions = [
    "GEMINI",
    "OPENAI",
    "ANTHROPIC",
    "OPENAI_COMPATIBLE",
    "OLLAMA",
  ];

  chunkingStrategies = [
    { value: "HEADING", label: "Heading split", desc: "Our own docs. The default." },
    { value: "FIXED_LENGTH", label: "Fixed length", desc: "Unstructured exports, plain text" },
    { value: "DELIMITER", label: "Delimiter / regex", desc: "Client docs with their own separators" },
    { value: "RECURSIVE", label: "Recursive", desc: "Mixed-structure fallback" },
  ];

  // ---- Testing: chunk preview ---------------------------------------------
  chunkPreview = [
    { section: "1. Overview", breadcrumb: "GFR › Overview", chars: 612, tokens: 154 },
    { section: "2. Registering a file source", breadcrumb: "GFR › Setup › File source", chars: 884, tokens: 221 },
    { section: "2.1 Connection settings", breadcrumb: "GFR › Setup › Connection", chars: 741, tokens: 185 },
    { section: "3. Column mapping", breadcrumb: "GFR › Mapping", chars: 933, tokens: 233 },
    { section: "3.1 Balance extraction", breadcrumb: "GFR › Mapping › Balances", chars: 705, tokens: 176 },
  ];

  // ---- Testing: retrieval playground --------------------------------------
  retrievalResults = [
    { rank: 1, section: "3.1 Balance extraction", doc: "global-file-reader.user-guide.md", score: 0.87, passedFloor: true },
    { rank: 2, section: "3. Column mapping", doc: "global-file-reader.user-guide.md", score: 0.79, passedFloor: true },
    { rank: 3, section: "2.1 Connection settings", doc: "global-file-reader.user-guide.md", score: 0.71, passedFloor: true },
    { rank: 4, section: "Naming conventions", doc: "centenary-naming-conventions.docx", score: 0.66, passedFloor: true },
    { rank: 5, section: "1. Overview", doc: "global-file-reader.user-guide.md", score: 0.58, passedFloor: false },
  ];

  // ---- Testing: golden set ------------------------------------------------
  goldenSet = {
    name: "Centenary go-live set",
    questionCount: 42,
    lastRun: "2026-08-25 18:20",
    recallAtK: 0.91,
    mrr: 0.84,
    questions: [
      { id: "q1", question: "How do I register an SFTP file source?", expected: "2. Registering a file source", recall: true, rank: 1 },
      { id: "q2", question: "Where do I map the debit and credit columns?", expected: "3. Column mapping", recall: true, rank: 1 },
      { id: "q3", question: "What naming convention does Centenary use for GLs?", expected: "Naming conventions", recall: true, rank: 2 },
      { id: "q4", question: "How do I schedule a nightly file pull?", expected: "Scheduler setup", recall: false, rank: null },
      { id: "q5", question: "How are exceptions promoted to matched?", expected: "Exceptions onboarding", recall: true, rank: 1 },
    ],
  };

  // ---- Insights: conversations --------------------------------------------
  conversations = [
    { id: "c1", user: "teller.042", question: "How do I add a new GL to onboarding?", rating: "up", answered: true, when: "2026-08-26 08:41", topScore: 0.88 },
    { id: "c2", user: "recon.ops", question: "Why did my file source fail overnight?", rating: "down", answered: true, when: "2026-08-26 08:12", topScore: 0.64 },
    { id: "c3", user: "supervisor.01", question: "What is the float branch threshold?", rating: null, answered: false, when: "2026-08-26 07:55", topScore: 0.41 },
    { id: "c4", user: "teller.117", question: "How do I export a summary sheet?", rating: "up", answered: true, when: "2026-08-25 17:30", topScore: 0.81 },
    { id: "c5", user: "recon.ops", question: "Can I re-run a single reconciliation?", rating: "up", answered: true, when: "2026-08-25 16:03", topScore: 0.77 },
  ];

  // ---- Insights: unanswered -----------------------------------------------
  unanswered = [
    { id: "u1", question: "How do I configure SWIFT MT940 parsing?", count: 14, topScore: 0.44, lastAsked: "2026-08-26 08:31" },
    { id: "u2", question: "What is the float branch threshold?", count: 9, topScore: 0.41, lastAsked: "2026-08-26 07:55" },
    { id: "u3", question: "How do I bulk delete manual balances?", count: 7, topScore: 0.38, lastAsked: "2026-08-25 13:10" },
    { id: "u4", question: "Does ReconMaster support ISO 20022?", count: 5, topScore: 0.29, lastAsked: "2026-08-24 09:44" },
    { id: "u5", question: "How do I reset a scheduler that is stuck?", count: 4, topScore: 0.47, lastAsked: "2026-08-23 19:02" },
  ];

  // ---- Insights: usage & cost ---------------------------------------------
  usageCost = {
    todayTokens: 1_842_000,
    todayCostUsd: 3.41,
    monthTokens: 41_260_000,
    monthCostUsd: 78.9,
    byDay: [
      { day: "Aug 20", tokens: 1.6, cost: 2.9 },
      { day: "Aug 21", tokens: 2.1, cost: 3.8 },
      { day: "Aug 22", tokens: 1.9, cost: 3.4 },
      { day: "Aug 23", tokens: 2.4, cost: 4.3 },
      { day: "Aug 24", tokens: 1.2, cost: 2.2 },
      { day: "Aug 25", tokens: 2.6, cost: 4.7 },
      { day: "Aug 26", tokens: 1.8, cost: 3.4 },
    ],
    byModel: [
      { model: "gemini-2.5-flash (chat)", tokens: 33_100_000, cost: 61.2 },
      { model: "gemini-embedding-001 (embed)", tokens: 8_160_000, cost: 17.7 },
    ],
  };

  // ---- Audit log ----------------------------------------------------------
  auditLog = [
    { id: "a1", actor: "s.kariuki", action: "Updated runtime profile", detail: "similarity_floor 0.60 → 0.62", when: "2026-08-23 11:47" },
    { id: "a2", actor: "j.mwangi", action: "Started index rebuild", detail: "profile: bge-m3 1024 / recursive", when: "2026-08-26 05:40" },
    { id: "a3", actor: "a.otieno", action: "Uploaded documents", detail: "2 client files (centenary-*)", when: "2026-08-24 14:35" },
    { id: "a4", actor: "s.kariuki", action: "Edited system prompt", detail: "v11 → v12", when: "2026-08-23 11:47" },
    { id: "a5", actor: "admin", action: "Changed chat model", detail: "gemini-2.5-pro → gemini-2.5-flash", when: "2026-08-18 10:12" },
    { id: "a6", actor: "a.otieno", action: "Created index profile", detail: "OpenAI 1536 / fixed length (trial)", when: "2026-08-20 15:02" },
  ];
}
