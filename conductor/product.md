# StartupSetu — Product Definition

**Problem Statement:** SIH 2026 (PS SIH26136) GovTech prototype.

## Overview
StartupSetu is a GovTech procurement and pilot-execution platform connecting **Government Officers** (across 2 departments, e.g., MoHUA, Ministry of Jal Shakti), **Startups**, **Evaluators**, and **Validators** through a structured challenge-to-scale workflow:
1. **Entry & Demo Access:** Opens on a Welcome / Role Selection screen with 4 roles (Government Officer, Startup, Evaluator, Validator) and persona selection, backed by signed HMAC demo session tokens (`POST /api/demo/session`). Admin is removed.
2. **Challenge → Selection:** Officers publish challenges (with AI Challenge Builder); Startups apply with documents; rule-based eligibility (including DPIIT exemption paths) filters proposals; two-stage AI + rubric matching ranks applicants; Evaluators score with COI checks; Officers shortlist and select (with override justification rules) to auto-create pilots.
3. **Pilot Execution → Validation → Payments:** Startups upload milestone evidence (server SHA-256) and KPI readings/CSV; Validators verify evidence hashes, per-KPI reviews, and checklists before validation; Officers release payments only after validation or terminate pilots.
4. **Decision → Scale Catalog → Audit:** Data-driven decision packs recommend Scale / Extend / Do-not-scale; scaled pilots enter the Scale Catalog for cross-department adoption; hash-chained audit logs support integrity verification.
