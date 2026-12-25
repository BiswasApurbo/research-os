# Identifier Specification

This document defines the universal identifier system for ResearchOS. Every object in the operating system must possess one immutable, deterministic, and globally unique ID. This standard guarantees stable traceability through V1 manual workflows, V2 LLM assistance, and V3 autonomous generation.

## Format Rules
*   **Structure**: `[PREFIX]-[Key]`
*   **Prefix**: Strictly 3 uppercase characters defining the entity class.
*   **Key**: A deterministic hash, semantic slug, or UUIDv4, depending on the entity's need for cryptographic verification vs human readability.

## 1. Project & Governance IDs
*   **Project**: `PRJ-[SemanticSlug]` 
    *   *Example*: `PRJ-LLM-Safety`
*   **Protocol**: `PRO-[PRJ-ID]-v[SemVer]` 
    *   *Example*: `PRO-LLM-Safety-v1.2`
*   **Workflow**: `WRK-[UUID]` (Identifies a specific instance/run of the pipeline).
*   **Approval**: `APP-[UUID]` (The cryptographically signed human gate lock).
*   **Decision**: `DEC-[UUID]` (A human or agent's discrete choice, e.g., in screening).
*   **Memory Entry**: `MEM-[UUID]` (Historical logs, rationales, and context notes).

## 2. Literature Intake IDs
*   **Search Session**: `SRC-[YYYYMMDD]-[UUID]`
    *   *Example*: `SRC-20260730-8f3a...`
*   **Paper**: `PPR-[SHA1(DOI)]` or `PPR-[AuthorYYYY]` (if DOI is missing).
    *   *Example*: `PPR-10.1038/s41586-023-00000-0` (hashed).
*   **PDF**: `PDF-[SHA256(FileBlob)]` 
    *   *Example*: `PDF-a2b8...` (Ensures binary file integrity).

## 3. Knowledge Engine IDs
*   **Extraction Record**: `EXT-[PPR-ID]-[UUID]` 
    *   *Example*: `EXT-PPR-10.1038...-4b21...`
*   **Concept**: `CPT-[SHA1(NormalizedName)]` 
    *   *Example*: `CPT-large-language-model`
*   **Method**: `MTH-[SHA1(NormalizedName)]`
*   **Dataset**: `DAT-[SHA1(NormalizedName)]`
*   **Metric**: `MTC-[SHA1(NormalizedName)]`
*   **Taxonomy Node**: `TAX-[UUID]` (Hierarchical class assigned by the author).

## 4. Provenance & Synthesis IDs
*   **Claim**: `CLM-[UUID]` (The synthesized thesis statement).
*   **Evidence**: `EVD-[UUID]` (The join-node bridging `CLM` to `EXT`).
*   **Citation**: `CIT-[EVD-ID]` (The formatted manuscript string representing the Evidence).

## 5. Output & Feedback IDs
*   **Revision**: `REV-[PRJ-ID]-v[SemVer]`
    *   *Example*: `REV-LLM-Safety-v0.9` (Draft manuscript versions).
*   **Reviewer Report**: `REP-[REV-ID]-[UUID]` (Feedback tied to a specific manuscript revision).
*   **Journal**: `JRN-[ISSN]` 
    *   *Example*: `JRN-0004-3702` (Global target venue identifier).

## Immutability & Stability (V1 → V3)
These identifiers are designed to never change. In V1, a human researcher manually tags an extraction as `EXT-001`. In V3, an autonomous agent dynamically generates `EXT-[UUID]`. Because the schema remains constant, the downstream Synthesis and Writing engines never break, allowing legacy V1 projects to be seamlessly upgraded and audited by V3 systems.
