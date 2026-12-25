# Project State Specification

This document defines the universal project state model. It dictates the allowed phases of a project, how it transitions between them, and the strict mechanics of the human approval gates that secure those transitions.

## 1. Project Lifecycle
The project exists as a finite state machine, progressing linearly:
`INIT` → `TOPIC` → `PROTOCOL` → `LITERATURE` → `EXTRACTION` → `EVIDENCE` → `SYNTHESIS` → `WRITING` → `REVIEW` → `SUBMISSION` → `TERMINAL`.

## 2. Allowed States
At any given moment, the Project is locked into exactly one active stage.
*   `PHASE_1_TOPIC_ACTIVE`
*   `PHASE_2_PROTOCOL_ACTIVE`
*   `PHASE_3_LITERATURE_ACTIVE`
*   `PHASE_4_EXTRACTION_ACTIVE`
*   `PHASE_5_EVIDENCE_ACTIVE`
*   `PHASE_6_SYNTHESIS_ACTIVE`
*   `PHASE_7_WRITING_ACTIVE`
*   `PHASE_8_REVIEW_ACTIVE`
*   `PHASE_9_SUBMISSION_ACTIVE`

## 3. Allowed Transitions
Transitions are strictly unidirectional under normal operation: `PHASE_N` → `PHASE_N+1`. 
*   A transition to `PHASE_N+1` is impossible unless the associated Approval Gate for `PHASE_N` is locked.
*   Transitions backwards (`PHASE_N` → `PHASE_N-1`) are allowed only via explicit Rollback.

## 4. Required Approval Gates
The locks between phases:
1.  **Topic Gate**: Clears `TOPIC` → `PROTOCOL`.
2.  **Protocol Lock**: Clears `PROTOCOL` → `LITERATURE`. (Locks the `ReviewProtocol.md`).
3.  **Search Lock**: Milestone within `LITERATURE`. Confirms all DBs queried.
4.  **Corpus Lock**: Clears `LITERATURE` → `EXTRACTION`. (Locks the accepted PDF corpus).
5.  **Extraction Lock**: Clears `EXTRACTION` → `EVIDENCE`. (All accepted papers have approved extraction records).
6.  **Evidence Lock**: Clears `EVIDENCE` → `SYNTHESIS`.
7.  **Taxonomy Lock**: Milestone within `SYNTHESIS`. (Approves structural scaffold).
8.  **Synthesis Lock**: Clears `SYNTHESIS` → `WRITING`. (Approves matrices and gaps).
9.  **Draft Lock**: Clears `WRITING` → `REVIEW`.
10. **Review Lock**: Clears `REVIEW` → `SUBMISSION`.

## 5. Rollback Behavior
If an error requires returning to an earlier phase (e.g., from `SYNTHESIS` back to `LITERATURE` to add 10 missing papers):
*   The active state reverts to `PHASE_3_LITERATURE_ACTIVE`.
*   All downstream gates (`Corpus Lock`, `Extraction Lock`, `Evidence Lock`) are instantly **Voided**.
*   The system preserves all work done, but forces the operator to manually re-verify and re-lock every gate moving forward, ensuring the newly injected data is properly assimilated.

## 6. Required Metadata
Every project must maintain a central manifest containing:
*   `ProjectID`
*   `CurrentPhase`
*   `ActiveProtocolVersion`
*   `LastGateLocked`

## 7. Required Timestamps
Every state transition and Gate Lock must record an ISO-8601 UTC timestamp. 

## 8. Approval Records
When a gate is locked, an `Approval Record` is generated containing:
*   `ApprovalID`
*   `GateName`
*   `ApproverIdentity` (Human Name/ID)
*   `Timestamp`
*   `StateHash` (A cryptographic snapshot of the directory state at the moment of approval).

## 9. Locked States
Once a gate is passed, the artifacts generated in that phase are `LOCKED`. Attempting to modify a locked file (e.g., editing `ReviewProtocol.md` while in the `WRITING` phase) triggers a file-system or OS-level rejection.

## 10. Terminal States
*   `PUBLISHED`: Successfully completed the lifecycle. Read-only.
*   `ARCHIVED`: Stored for reference, inactive.
*   `ABANDONED`: Explicitly killed mid-lifecycle.

## 11. State Validation Rules
Before a gate can be locked, the OS runs mechanical checks. Example:
*   *Rule `VAL-04`*: To lock the `Corpus Lock`, `Count(Candidate_Papers)` must equal `Count(Screening_Decisions)`.
*   *Rule `VAL-07`*: To lock the `Draft Lock`, every `Claim` in the manuscript must resolve to an `Evidence` ID.

## 12. Human Override Policy
In extreme edge cases, a human operator can bypass a State Validation Rule. This requires the generation of a specific `OVERRIDE` approval record, mandating a written rationale (e.g., *"Rule VAL-04 bypassed because 3 papers are permanently inaccessible behind a physical paywall, treating as excluded."*)

## 13. Future Machine-Readable Representation
The ultimate implementation of this model will be a strictly typed `project_state.yaml` or JSON schema residing in the project root, acting as the ground-truth read/write target for all V2 and V3 automated agents.
