# ResearchOS Governance

This document defines the kernel rules and governing philosophy of ResearchOS. These principles form the absolute, non-negotiable foundation that all current workflows and future automated engines must obey.

## 1. Purpose
The purpose of the Governance Layer is to act as the mathematical and logical conscience of the operating system. It ensures that the final manuscript is not merely a collection of text, but a verifiable compilation of evidence. 

## 2. Evidence First Principle
Claims do not generate evidence; evidence generates claims. The operating system forbids top-down drafting where a thesis is written and citations are found post-hoc to support it. All synthesis must flow bottom-up from extracted literature.

## 3. No Unsupported Claims Rule
A compilation safeguard: The Writing Engine (or human user) cannot promote a factual assertion into the manuscript unless it carries an explicit, unbroken pointer resolving back to an `Evidence` node. Claims without pointers will cause the manuscript compilation to halt.

## 4. Human Approval Gates
Irreversible state transitions (e.g., finalizing the search corpus, approving the protocol) are protected by mechanical locks. These gates require explicit, cryptographically recorded human sign-off. AI agents in V2 and V3 may propose decisions, but only human operators possess the authority to unlock a gate.

## 5. Project Isolation
ResearchOS prevents cross-contamination. While a global ontology of concepts (e.g., `Method: ResNet-50`) exists, a Project acts as a strictly isolated namespace. If a project redefines or annotates a global concept, it executes a "copy-on-write," ensuring other concurrent projects are not corrupted by unauthorized semantic drift.

## 6. Version Control Philosophy
ResearchOS treats state like a Git repository. Entities are strictly immutable. Nothing is ever overwritten or deleted. When a paper's extraction is updated, a new entity is spawned, and the old entity is gracefully transitioned to a `SUPERSEDED` state, preserving the exact state of the project at any given timestamp.

## 7. Auditability
Every action that modifies the project state—every Boolean search run, every PDF downloaded, every exclusion decision—is written to an append-only ledger. An external auditor must be able to reconstruct the entire history of the manuscript from these logs.

## 8. Reproducibility
If Researcher B instantiates a new ResearchOS project and inputs Researcher A's exact `ReviewProtocol.md` and `SearchLog.md` timestamps, the Literature Engine must deterministically yield the exact same initial raw corpus.

## 9. Data Integrity
Ground truth is secured via cryptography. The foundational artifact of the system—the PDF—is hashed via SHA256 upon intake. All subsequent `Extraction Records` point to this hash. If the binary file is altered, the hash breaks, and the OS flags the extraction as tainted.

## 10. Memory Integrity
ResearchOS does not just store *what* was decided; it stores *why*. Every human override, exclusion decision, or contradiction resolution requires a rationale payload. The system preserves the "chain of thought" of the human operator.

## 11. Rule Hierarchy
When conflicts arise, the OS obeys a strict hierarchy of authority:
1.  **Project Protocol** (`ReviewProtocol.md`): Absolute authority for the specific project.
2.  **OS Workflow** (`Workflow.md`): The canonical state machine.
3.  **OS Defaults**: Base system configurations.

## 12. Failure Handling
The system fails safely. If an anomaly is detected (e.g., a missing PDF, an orphaned Evidence node, an unauthorized state transition by an agent), the system immediately halts the pipeline and refuses to advance the project state until the anomaly is resolved.

## 13. Recovery Principles
If a critical flaw is discovered late in the pipeline (e.g., realizing in the Synthesis phase that a vital database was excluded), the system enforces a strict **Rollback**. The user must revert the project state back to the `Protocol` phase, update the protocol, and re-run the downstream engines. Silent patching is strictly prohibited.

## 14. Future Automation Compatibility
All governance rules apply identically to human users and AI agents. When autonomous engines are introduced in V3, they will interface with the exact same Approval Gates, Identifiers, and State Validation Rules. The governance kernel ensures that AI cannot bypass academic rigor.
