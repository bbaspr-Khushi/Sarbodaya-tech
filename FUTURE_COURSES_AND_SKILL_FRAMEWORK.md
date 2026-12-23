# Sarbodaya Tech – Ai Sikau: Universal Course & Skill Expansion Framework

## 1. Executive Summary
This document establishes the official architectural and curriculum specification for **Sarbodaya Tech – Ai Sikau**, outlining how the platform's modular course engine, 5-stage pedagogical pipeline (`Learn -> Watch -> Practice -> Test -> Apply`), bilingual support (Nepali & English), adaptive 15-question mixed quizzes, and certificate verification systems seamlessly scale to support emerging technology tracks including **Web3**, **Vibe Coding**, **AI Agent Orchestration**, and more.

---

## 2. Universal Course Architecture & Pipeline
Every course level in Ai Sikau operates on a unified, modular, and extensible architecture:

```
┌────────────────────────────────────────────────────────┐
│ Course Level Definition (LevelId)                      │
│ - Metadata (ID, Code, Nepali/English Titles, Capstone) │
│ - Array of Modules (0..N)                              │
│ - Practical Outcome & Audience Notes                   │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│ 5-Stage Pedagogical Pipeline per Lesson / Module       │
│ 1. Learn (Rich Notes, Demos, Core Concepts)            │
│ 2. Watch (Curated Multimedia & Video Companion)        │
│ 3. Practice (Interactive Sandbox & Labs)               │
│ 4. Test (15 Mixed Assessment: MCQ, T/F, Multi-Select)  │
│ 5. Apply (Real-World Workshop Task & Verified Checklist)│
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│ Verification & Certification Portal                    │
│ - 30-Question Master Certificate Exam                  │
│ - Secure Hash Generation & Public QR Verification      │
└────────────────────────────────────────────────────────┘
```

---

## 3. Current Curriculum Tracks
1. **Basic (तह ०१) — AI Literacy & Practical Use**
   - Focus: Foundational AI concepts, daily productivity tools, prompt engineering basics, and responsible AI practices.
2. **Intermediate (तह ०२) — AI Productivity & Professional Skills**
   - Focus: Advanced prompting, document & research automation, spreadsheet data analysis, and multimedia workflows.
3. **Advanced (तह ०३) — AI Reasoning, Concept Automation & Innovation (Educator Focus)**
   - Focus: NotebookLM, RAG systems, lesson planning, slide/video generation, assessment question banks, and educational automation.

---

## 4. Future Expansion Tracks (Web3, Vibe Coding & Beyond)

### Track A: Web3 & Decentralized Technologies (वेब ३ र विकेंद्रित प्रविधि)
- **Target Audience**: Developers, entrepreneurs, and tech professionals exploring blockchain, smart contracts, and decentralized identity.
- **Modules Blueprint**:
  1. *Introduction to Blockchain & Cryptography*: Decentralization, consensus mechanisms, and cryptographic proofs.
  2. *Smart Contracts & Solidity Basics*: Writing, testing, and deploying immutable decentralized logic.
  3. *Web3 Wallets & DApp Integration*: Connecting user identity, signing transactions securely, and interacting with smart contracts.
  4. *Decentralized Finance (DeFi) & Security*: Understanding liquidity pools, tokenomics, and common smart contract vulnerabilities.
  5. *Capstone Project*: Building and deploying a secure decentralized application (DApp) with bilingual guides.

### Track B: Vibe Coding & Natural Language Software Creation (भाइब कोडिङ र प्राकृतिक भाषा सफ्टवेयर विकास)
- **Target Audience**: Creators, non-technical founders, and builders who want to create fully functioning web applications entirely through natural language orchestration and AI agents.
- **Modules Blueprint**:
  1. *The Paradigm Shift of Vibe Coding*: Transitioning from manual syntax writing to prompt-driven system architecture.
  2. *Prompt Architecture for Full-Stack Systems*: Structuring PRDs, data models, and component hierarchies for AI agents.
  3. *Iterative Refinement & State Management*: Guiding AI through component wiring, persistence layers, and error recovery.
  4. *Security & Production Readiness*: Hardening AI-generated code, input validation, and security review guardrails.
  5. *Capstone Project*: Publishing a production-grade web application from a conversational prompt brief.

---

## 5. Integration Guidelines for Adding New Courses
When adding a new course to the platform (`src/data/platformContent.ts`, CMS, and quiz fixtures):
1. **Define Course Level Metadata**: Assign a unique `LevelId` (e.g. `'web3'`, `'vibe_coding'`), code (`'तह ०४'`), Nepali and English titles, and accent tones.
2. **Structure Modules & Topics**: Provide 4–8 structured modules with clear learning objectives and practical outcomes.
3. **Configure Assessment Fixtures**: Add 15-question mixed module quizzes (Single MCQ, True/False, Multiple Select with partial credit, and Scenario) in the quiz engine.
4. **Enable CMS Override**: Ensure the Admin CMS (`AdminCmsPanel.tsx`) can dynamically merge and publish new course levels and lessons without breaking existing learner progress.
