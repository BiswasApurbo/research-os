# ResearchOS Connector Layer V1: Implementation Specification

## 1. Overall Architecture
The Connector Layer is a standalone, purely functional software module designed to bridge the manual Literature Acquisition phase of ResearchOS V1 with the open web. It utilizes a modular, plug-and-play architecture where a central `Orchestrator` receives a Boolean query, dispatches it to multiple asynchronous `Connectors` (APIs), pipes the raw JSON responses through a `Normalizer`, and outputs the strictly formatted `PaperMetadata.csv`.

## 2. Folder Structure
```text
scripts/connector_layer/
├── main.py                  # CLI entry point
├── requirements.txt         # Dependencies (e.g., requests, pydantic)
├── src/
│   ├── orchestrator.py      # Core execution and threading logic
│   ├── connectors/          
│   │   ├── base.py          # Abstract Base Class (ABC)
│   │   ├── openalex.py      # OpenAlex implementation
│   │   ├── semantic.py      # Semantic Scholar implementation
│   │   ├── crossref.py      # Crossref implementation
│   │   └── arxiv.py         # arXiv implementation
│   ├── processors/
│   │   ├── normalizer.py    # JSON to ResearchOS Schema mapper
│   │   └── deduplicator.py  # 3-Pass Deduplication logic
│   └── writers/
│       ├── csv_writer.py    # PaperMetadata.csv append logic
│       └── log_writer.py    # SearchLog.md append logic
└── tests/                   # Pytest suite
```

## 3. Module Breakdown
*   **CLI (`main.py`)**: Accepts `--query`, `--start-year`, and `--output-dir` arguments.
*   **Orchestrator**: Manages the concurrent execution of connectors, handles global timeouts, and passes payloads between processors.
*   **BaseConnector**: Defines the absolute interface that all APIs must adhere to (`authenticate()`, `fetch()`, `paginate()`).
*   **Normalizer**: A strict Pydantic parsing layer that forces idiosyncratic API responses (e.g., Crossref's `title` array vs. Semantic Scholar's `title` string) into the unified 18-field schema.
*   **Deduplicator**: Executes the Phase 15 waterfall merging protocol in-memory before writing to disk.

## 4. Data Flow
`Boolean Query` $\rightarrow$ `Orchestrator` $\rightarrow$ `[Async Connectors]` $\rightarrow$ `Raw JSON Array` $\rightarrow$ `Normalizer` $\rightarrow$ `List[UnifiedRecord]` $\rightarrow$ `Deduplicator` $\rightarrow$ `CSVWriter` $\rightarrow$ `PaperMetadata.csv`

## 5. Connector Interface
All connectors must inherit from `BaseConnector` and implement:
```python
class BaseConnector(ABC):
    @abstractmethod
    def fetch(self, query: str, filters: dict) -> List[dict]:
        """Executes API call, handles pagination, returns raw JSON list."""
        pass
        
    @abstractmethod
    def get_source_name(self) -> str:
        """Returns string identifier (e.g., 'OpenAlex')."""
        pass
```

## 6. Unified Metadata Schema
The software must map API data strictly to the V1 `PaperMetadata.csv` schema:
*   `GlobalID`: Generated via `PPR-[SHA1(DOI)]`
*   `DOI`, `Title`, `Authors`, `Year`, `Venue`, `Publisher`
*   `DatabaseSource`: Appended string (e.g., `"OpenAlex;arXiv"`)
*   `URL`, `PDFStatus` (Default: `Missing`)
*   `Language`, `Keywords`, `CitationCount`
*   `Abstract`, `ResearchDomain` (Derived from OpenAlex concepts if available)
*   `ReviewRelevanceScore`, `ScreeningStatus` (Default: `Unscreened`)
*   `DuplicateStatus`, `Notes`

## 7. Duplicate Handling
Implemented in `deduplicator.py`:
*   **Pass 1**: Group by `DOI`. Merge missing fields. Prioritize OpenAlex/Crossref metadata over arXiv.
*   **Pass 2**: Group by lowercase alphanumeric `Title` + `Year`.
*   **Conflict Resolution**: Append all source names to `DatabaseSource`.

## 8. Rate Limiting
*   **OpenAlex**: Implement the "Polite Pool" by injecting a `mailto:` header. Cap at 10 requests/second.
*   **Semantic Scholar**: Cap at 1 request/second (unauthenticated limit).
*   **Crossref**: Implement polite pool. Cap at 50 requests/second.
*   **arXiv**: Cap at 1 request/3 seconds.
*   *Implementation*: A `RateLimiter` decorator wrapping the `fetch()` method.

## 9. Error Recovery
*   **Transient Errors (502, 503, 429)**: Implement Exponential Backoff (retries: 3, base delay: 2s).
*   **Fatal Errors (400, 401)**: Log error, abort the specific connector, but allow the Orchestrator to continue processing the other successful connectors.
*   **Crash State**: Write intermediate JSON batches to `01_raw_exports/` after every pagination chunk to prevent total data loss during an unhandled exception.

## 10. Logging
*   **System Log**: Output to `scripts/connector_layer/connector.log` (Tracks 200 OKs, pagination progress, 429 warnings).
*   **Operational Log**: The script automatically appends the exact executed query, hit counts, and timestamp to `01_literature/SearchLog.md` in the exact format required by Phase 16.

## 11. Output Format
Internally, data is structured as Pydantic models to guarantee typing validation. If an API returns an integer for a Title, Pydantic throws a validation error and the record is dropped.

## 12. CSV Generation
*   Uses Python's native `csv.DictWriter` (or Pandas if complex merging is preferred).
*   Checks if `PaperMetadata.csv` exists. If yes, appends; if no, writes headers.

## 13. Future Extensibility
To add an `IEEEConnector` in V2, a developer simply inherits `BaseConnector`, implements the `fetch()` method with proxy/API-key authentication, and registers it in `orchestrator.py`. No other code requires changes.

## 14. Testing Strategy
*   **Unit Tests**: `pytest` suite mocking HTTP responses for each connector to ensure the `Normalizer` correctly maps weird edge cases (e.g., missing abstracts, null authors).
*   **Integration Tests**: A dry-run CLI flag (`--dry-run`) that fetches 1 page per API and outputs to stdout without touching the disk.

## 15. Security Considerations
*   No API keys are currently required, but the architecture must support a `.env` file loader for V2.
*   The script must never execute arbitrary strings returned by an API (protection against JSON injection vulnerabilities during CSV serialization).

## 16. How this integrates into ResearchOS V1
This tool completely eliminates the manual CSV downloading friction observed in Session 001. A human operator simply runs:
`python main.py --query "('Differential Privacy' AND 'Adaptive Noise')" --out-dir "../../projects/dynamic-noise-injection-review"`
The script runs for 5 minutes, pulls 1,200 papers from the 4 free sources, perfectly deduplicates them, assigns `PPR-[Hash]` IDs, populates `PaperMetadata.csv`, and signs off the `SearchLog.md`. The human operator then immediately advances to Phase 1 Screening.
