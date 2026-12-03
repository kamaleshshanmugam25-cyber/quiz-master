import json
import os
import random
import re
import urllib.error
import urllib.request

from .question_image_utils import DEFAULT_QUESTION_IMAGE


def _q(text, correct, distractors, difficulty="medium"):
    return {
        "text": text,
        "correct": correct,
        "distractors": list(distractors),
        "difficulty": difficulty,
    }


CURATED_BANKS = {
    "python": [
        _q("Which keyword is used to define a function in Python?", "def", ["func", "function", "define"], "easy"),
        _q("Which Python data type is ordered, indexed, and immutable?", "tuple", ["list", "set", "dict"], "easy"),
        _q("What does len([10, 20, 30, 40]) return in Python?", "4", ["3", "5", "40"], "easy"),
        _q("Which symbol starts a single-line comment in Python?", "#", ["//", "/*", "--"], "easy"),
        _q("Which built-in function returns a sequence of integers commonly used in for loops?", "range()", ["slice()", "enum()", "seq()"], "easy"),
        _q("How are code blocks (loops, functions, conditionals) delimited in Python?", "Consistent indentation", ["Curly braces {}", "begin/end keywords", "Parentheses ()"], "easy"),
        _q("Which collection in Python automatically removes duplicate elements?", "set", ["list", "tuple", "deque"], "easy"),
        _q("What is the result of 'hello'[1:4] in Python?", "'ell'", ["'hel'", "'ello'", "'llo'"], "medium"),
        _q("Which keyword is used to handle exceptions raised in a try block?", "except", ["catch", "rescue", "handle"], "easy"),
        _q("What does the 'with' statement guarantee when opening a file in Python?", "Automatic closing/cleanup of the resource", ["Async background saving", "Automatic JSON parsing", "Read-only file permissions"], "medium"),
        _q("What is the output type of the expression {k: k**2 for k in range(4)}?", "dict", ["set", "list", "tuple"], "medium"),
        _q("Which Python keyword creates an anonymous inline function?", "lambda", ["anon", "arrow", "inline"], "easy"),
        _q("What is a decorator (@decorator_name) in Python?", "A callable that wraps and extends another function or class", ["A static type annotation", "A compiled C extension", "A docstring formatter"], "medium"),
        _q("Which keyword inside a function turns it into a lazy generator returning values one at a time?", "yield", ["generate", "emit", "stream"], "medium"),
        _q("In Python OOP, what does 'self' represent inside an instance method?", "The current instance of the class", ["The parent superclass", "The module namespace", "A global static object"], "easy"),
        _q("Which built-in Python module handles JSON serialization and deserialization?", "json", ["pickle_json", "serde", "yaml"], "easy"),
        _q("What is the difference between '==' and 'is' in Python?", "'==' compares values while 'is' checks object identity in memory", ["'is' is faster numeric equality", "'==' only works for strings", "They are identical in all cases"], "medium"),
        _q("Which built-in dictionary method safely returns None (or a default) instead of raising KeyError?", "dict.get()", ["dict.popitem()", "dict.find()", "dict.lookup()"], "medium"),
        _q("What is the purpose of virtual environments (venv) in Python projects?", "Isolate project dependencies and package versions cleanly", ["Compile Python to machine code", "Disable the Global Interpreter Lock", "Encrypt source files"], "medium"),
        _q("Which operator performs floor (integer) division in Python 3?", "//", ["/", "%", "div"], "easy"),
        _q("What does the Global Interpreter Lock (GIL) in CPython affect most directly?", "Parallel CPU-bound execution across multiple Python threads", ["Network socket multiplexing", "Multiprocessing worker isolation", "Async I/O event loops"], "hard"),
        _q("Which Python dunder method customizes the human-readable string returned by str(obj)?", "__str__", ["__repr__", "__format__", "__name__"], "hard"),
        _q("In Python, what happens if you modify a mutable default argument like def f(items=[]): items.append(1)?", "The same list object is shared across subsequent calls", ["Python raises a SyntaxError at compile time", "A fresh empty list is allocated each call", "The list becomes immutable automatically"], "hard"),
        _q("Which standard-library module provides dataclass, field, and astype utilities cleanly? Wait — which module defines @dataclass?", "dataclasses", ["collections", "typing", "functools"], "medium"),
        _q("Which Python keyword pauses a coroutine inside an async function until an awaitable completes?", "await", ["yield_async", "defer", "waitfor"], "hard"),
    ],
    "javascript": [
        _q("Which keyword declares a block-scoped variable that cannot be reassigned in JavaScript?", "const", ["var", "let", "static"], "easy"),
        _q("Which operator checks strict equality (both value and type) without coercion in JavaScript?", "===", ["==", "!=", "="], "easy"),
        _q("In React, which Hook manages local component state in a functional component?", "useState", ["useMemo", "useRef", "useReducerContext"], "easy"),
        _q("What does Array.prototype.map() return?", "A new array containing transformed elements of the same length", ["The first matching element", "A Boolean indicating success", "Undefined while mutating in place"], "easy"),
        _q("In React, why should list items include a stable 'key' prop?", "To help React track item identity across re-renders accurately", ["To encrypt DOM attributes", "To apply CSS grid styling automatically", "To bind click handlers"], "medium"),
        _q("What is a closure in JavaScript?", "A function bundled with references to its lexical surrounding scope", ["A self-terminating Web Worker", "A syntax error on unclosed braces", "A JSON serialization method"], "medium"),
        _q("Which method attaches side effects (subscriptions, data fetching) to a React component lifecycle?", "useEffect", ["useCallback", "useState", "useId"], "easy"),
        _q("Which keyword stops event bubbling up through ancestor DOM elements?", "event.stopPropagation()", ["event.preventDefault()", "event.cancelBubbleOnly()", "event.returnValue()"], "medium"),
        _q("What is the value of typeof null in JavaScript?", "'object'", ["'null'", "'undefined'", "'number'"], "medium"),
        _q("How does Promise.all([...]) behave if one input promise rejects?", "It immediately rejects with that first rejection reason", ["It waits and returns null for that item", "It automatically retries the failed promise", "It ignores rejections silently"], "hard"),
        _q("In the JavaScript event loop, which queue runs before the next macrotask (setTimeout)?", "Microtask queue (Promise callbacks)", ["Animation frame queue only", "Network thread pool", "DOM layout queue"], "hard"),
        _q("Which syntax cleanly destructures property 'name' from user with fallback 'Guest'?", "const { name = 'Guest' } = user;", ["const [name = 'Guest'] = user;", "const name := user.name ?? 'Guest';", "const { user.name || 'Guest' };"], "medium"),
    ],
    "sql": [
        _q("Which SQL clause filters rows BEFORE grouping or aggregation occurs?", "WHERE", ["HAVING", "GROUP BY", "ORDER BY"], "easy"),
        _q("Which SQL JOIN returns only rows that have matching keys in both tables?", "INNER JOIN", ["LEFT JOIN", "FULL OUTER JOIN", "CROSS JOIN"], "easy"),
        _q("Which SQL clause filters aggregated groups produced by GROUP BY?", "HAVING", ["WHERE", "FILTER BY", "DISTINCT"], "medium"),
        _q("What is the primary purpose of a database index?", "Speed up query lookup/retrieval at the cost of extra write/storage overhead", ["Encrypt column values at rest", "Prevent duplicate foreign keys only", "Eliminate the need for backups"], "medium"),
        _q("Which SQL constraint enforces uniqueness AND disallows NULL values as a row identifier?", "PRIMARY KEY", ["FOREIGN KEY", "CHECK", "DEFAULT"], "easy"),
        _q("In ACID database properties, what does the 'A' (Atomicity) guarantee?", "A transaction executes completely or rolls back entirely", ["Data is compressed automatically", "Queries run across multiple servers simultaneously", "Tables never require schemas"], "medium"),
        _q("Which SQL statement permanently adds a new column to an existing table?", "ALTER TABLE", ["MODIFY SCHEMA", "UPDATE TABLE", "INSERT COLUMN"], "easy"),
        _q("Which aggregate function returns the total number of non-NULL values in a column?", "COUNT(column_name)", ["SUM(column_name)", "TOTAL(column_name)", "LEN(column_name)"], "easy"),
        _q("What distinguishes UNION ALL from UNION in SQL?", "UNION ALL keeps duplicate rows and avoids the deduplication sort", ["UNION ALL joins columns horizontally", "UNION discards NULL rows", "UNION ALL only works on integer columns"], "hard"),
        _q("What is database normalization primarily intended to reduce?", "Data redundancy and update anomalies", ["Disk encryption key length", "Network latency between clients", "SQL keyword verbosity"], "medium"),
    ],
    "ai": [
        _q("In supervised machine learning, what distinguishes classification from regression?", "Classification predicts discrete categories while regression predicts continuous values", ["Classification needs no labeled training data", "Regression only uses decision trees", "Classification never uses validation splits"], "easy"),
        _q("What happens when a machine learning model overfits the training data?", "It performs strongly on training data but poorly on unseen test data", ["It fails to converge on training examples too", "It runs inference faster on mobile GPUs", "It deletes noisy features automatically"], "easy"),
        _q("In transformer architectures, what mechanism lets tokens attend dynamically to relevant context tokens?", "Self-attention", ["Max pooling", "K-means clustering", "Batch normalization alone"], "medium"),
        _q("Which evaluation metric balances precision and recall via their harmonic mean?", "F1-score", ["R-squared", "Mean Absolute Error", "Silhouette score"], "medium"),
        _q("What is the main purpose of separating a dataset into training, validation, and test sets?", "Tune hyperparameters without leaking unseen test evaluation performance", ["Double total training dataset size", "Convert categorical strings into float32", "Eliminate the need for loss functions"], "easy"),
        _q("In Retrieval-Augmented Generation (RAG), why are external documents retrieved before prompting an LLM?", "Ground responses in up-to-date or private factual context and reduce hallucinations", ["Increase temperature randomness", "Skip tokenization entirely", "Replace backpropagation during inference"], "medium"),
        _q("What do dense vector embeddings capture for text or queries?", "Semantic similarity as proximity in multi-dimensional vector space", ["Exact alphabetical ASCII ordering", "Lossless ZIP compression ratios", "HTTP cache control headers"], "medium"),
        _q("What role does the learning rate play in gradient descent?", "Controls the step size taken opposite the loss gradient on each update", ["Sets the maximum output token length", "Determines batch shuffle seed", "Fixes activation threshold to zero"], "easy"),
        _q("Why is ReLU (max(0, x)) widely used in deep neural networks?", "It avoids severe vanishing gradients on positive inputs and computes cheaply", ["It forces all outputs into probabilities summing to 1", "It requires zero matrix multiplications", "It guarantees convex global optimization"], "hard"),
        _q("When is recall prioritized over precision in a classifier?", "When missing a positive case (false negative) is far costlier than a false alarm", ["When training labels are missing", "When class counts are strictly equal", "When inference latency must stay below 1 microsecond"], "hard"),
    ],
    "powerbi": [
        _q("Which Power BI component transforms and cleans raw data before loading it into the model?", "Power Query Editor", ["DAX Formatter", "Q&A Visual", "Bookmarks Pane"], "easy"),
        _q("What is DAX in Power BI?", "Data Analysis Expressions — the formula language for measures and calculated columns", ["Direct Azure XML — a network protocol", "Database Auto Indexer — a storage engine", "Dynamic Axis Export — a chart renderer"], "easy"),
        _q("Which schema design is Microsoft's recommended best practice for Power BI data models?", "Star schema (central fact tables linked to dimension tables)", ["Single flat wide table for all transactions", "Unrelated disconnected tables", "Circular bidirectional many-to-many graphs"], "medium"),
        _q("Why are DAX measures generally preferred over calculated columns for dynamic aggregations?", "Measures evaluate dynamically under active filter context without inflating model RAM", ["Measures support only text concatenation", "Calculated columns cannot reference tables", "Measures refresh faster than Power Query queries bypass"], "medium"),
        _q("What does the DAX function CALCULATE() allow you to do?", "Evaluate an expression inside a modified filter context", ["Schedule automatic dataset gateway refreshes", "Publish PBIX reports to workspaces", "Merge two CSV files on disk"], "medium"),
        _q("Which Power BI visual best displays progress toward a defined target metric?", "KPI or Gauge visual", ["Treemap", "Scatter chart", "Decomposition tree"], "easy"),
    ],
    "data_analytics": [
        _q("Which measure of central tendency is most resistant to extreme outliers?", "Median", ["Arithmetic Mean", "Range", "Variance"], "easy"),
        _q("What does a high positive correlation coefficient (near +1.0) indicate?", "Two variables tend to increase together linearly (not necessarily causation)", ["One variable directly causes the other", "Zero relationship exists", "Data contains missing nulls"], "easy"),
        _q("What does standard deviation quantify in a dataset?", "How widely values spread around the mean", ["The highest single outlier", "Total row count after deduplication", "Median percentile rank"], "easy"),
        _q("In ETL pipelines, what happens during the 'Transform' stage?", "Data is cleaned, standardized, deduplicated, and reshaped before loading", ["Raw files are archived untouched", "End-user dashboards are emailed", "Database indexes are dropped permanently"], "medium"),
        _q("What is A/B testing primarily designed to measure?", "Statistical difference in outcome between a control and a treatment variant", ["Database storage growth per year", "SQL query compilation speed", "Backup restore reliability"], "medium"),
    ],
    "cybersecurity": [
        _q("What does Multi-Factor Authentication (MFA) require?", "Two or more independent verification factors (knowledge, possession, inherence)", ["Two passwords typed twice", "Changing passwords every 24 hours", "Disabling HTTPS cookies"], "easy"),
        _q("How does hashing differ from symmetric encryption?", "Hashing is a one-way digest whereas encryption can be decrypted with a key", ["Hashing compresses images losslessly", "Symmetric encryption uses no key", "They are identical operations"], "medium"),
        _q("What is SQL Injection?", "Injecting malicious SQL fragments through untrusted inputs to manipulate queries", ["Compressing database backups via gzip", "Encrypting table primary keys", "Indexing varchar columns cleanly"], "easy"),
        _q("What does HTTPS use (via TLS) to protect web traffic?", "Encrypted transport and server identity verification via certificates", ["Plaintext Base64 headers", "Disabled browser caching", "Client-side localStorage tokens"], "easy"),
        _q("What principle limits every user or service to only the minimum permissions needed?", "Principle of Least Privilege", ["Open Perimeter Trust", "Security through Obscurity", "Default Root Access"], "medium"),
    ],
    "web": [
        _q("Which HTTP status code indicates a new resource was successfully created?", "201 Created", ["200 Accepted Only", "302 Found", "404 Not Found"], "easy"),
        _q("In Django, which file maps URL paths to view callables?", "urls.py", ["models.py", "settings.py", "wsgi.py"], "easy"),
        _q("Which HTTP method is designed to retrieve data without side effects?", "GET", ["POST", "DELETE", "PATCH"], "easy"),
        _q("What does CORS control in modern web browsers?", "Which cross-origin domains may read responses from a server API", ["CSS grid column gaps", "SQLite connection pooling", "Service worker cache quota"], "medium"),
        _q("In Django ORM, why use select_related() or prefetch_related()?", "Avoid N+1 query performance bottlenecks when accessing related models", ["Bypass database migrations", "Hash user passwords automatically", "Disable JSON serialization"], "hard"),
    ],
    "general": [
        _q("Which planet in our solar system has the most prominent ring system?", "Saturn", ["Mars", "Mercury", "Venus"], "easy"),
        _q("What is the chemical symbol for Gold on the periodic table?", "Au", ["Ag", "Gd", "Go"], "easy"),
        _q("Which ocean is the largest and deepest on Earth?", "Pacific Ocean", ["Atlantic Ocean", "Indian Ocean", "Arctic Ocean"], "easy"),
        _q("Which gas makes up the largest percentage (~78%) of Earth's atmosphere?", "Nitrogen", ["Oxygen", "Carbon Dioxide", "Argon"], "medium"),
        _q("Who developed the theory of general relativity?", "Albert Einstein", ["Isaac Newton", "Niels Bohr", "Marie Curie"], "easy"),
    ],
}

TOPIC_ALIASES = {
    "py": "python",
    "python": "python",
    "django": "python",
    "flask": "python",
    "fastapi": "python",
    "pandas": "python",
    "js": "javascript",
    "javascript": "javascript",
    "typescript": "javascript",
    "react": "javascript",
    "node": "javascript",
    "frontend": "javascript",
    "sql": "sql",
    "mysql": "sql",
    "postgres": "sql",
    "postgresql": "sql",
    "database": "sql",
    "databases": "sql",
    "ai": "ai",
    "ml": "ai",
    "machine learning": "ai",
    "deep learning": "ai",
    "llm": "ai",
    "generative ai": "ai",
    "power bi": "powerbi",
    "powerbi": "powerbi",
    "dax": "powerbi",
    "data": "data_analytics",
    "analytics": "data_analytics",
    "data analytics": "data_analytics",
    "data science": "data_analytics",
    "security": "cybersecurity",
    "cybersecurity": "cybersecurity",
    "cyber security": "cybersecurity",
    "web": "web",
    "html": "web",
    "css": "web",
    "http": "web",
    "api": "web",
    "rest": "web",
    "gk": "general",
    "general": "general",
    "general knowledge": "general",
    "science": "general",
}

ADAPTIVE_BLUEPRINTS = [
    (
        "Which foundational practice best improves reliability when working with {topic}?",
        "Validating inputs, isolating responsibilities, and testing core edge cases",
        [
            "Skipping error handling so workflows run without checks",
            "Duplicating configuration across every component manually",
            "Ignoring edge-case inputs during design and review",
        ],
        "easy",
    ),
    (
        "When designing a real-world {topic} workflow, what should be verified first?",
        "Clear requirements, expected inputs/outputs, and measurable success criteria",
        [
            "Visual polish before defining core behavior or constraints",
            "Maximum complexity regardless of maintainability",
            "Skipping documentation and baseline validation altogether",
        ],
        "easy",
    ),
    (
        "What is the primary benefit of modularizing components in {topic}?",
        "Easier testing, cleaner reuse, and lower risk when updating individual parts",
        [
            "Forcing every component to share mutable global state",
            "Making defects harder to isolate during debugging",
            "Eliminating the need for version control or reviews",
        ],
        "medium",
    ),
    (
        "When troubleshooting an unexpected issue in {topic}, which approach isolates the root cause fastest?",
        "Reproducing with minimal inputs and inspecting state/logs step by step",
        [
            "Changing multiple unrelated components simultaneously without testing",
            "Suppressing error messages so failures stay hidden",
            "Restarting from scratch before identifying what changed",
        ],
        "medium",
    ),
    (
        "How should performance bottlenecks in {topic} be addressed?",
        "Measure/profile actual bottlenecks first, then optimize the slowest stage",
        [
            "Rewrite working code blindly without measuring impact",
            "Remove validation checks everywhere for marginal gains",
            "Ignore scalability until production outages occur",
        ],
        "medium",
    ),
    (
        "Which documentation habit makes a {topic} project easiest for a team to maintain?",
        "Recording design decisions, assumptions, setup steps, and non-obvious why-comments",
        [
            "Restating trivial line-by-line syntax instead of explaining intent",
            "Keeping setup instructions only in private chat history",
            "Never updating docs when architecture changes",
        ],
        "easy",
    ),
    (
        "What makes automated tests especially valuable in {topic} systems?",
        "They verify critical behaviors consistently and catch regressions early",
        [
            "They guarantee zero requirements misunderstandings without review",
            "They replace monitoring and runtime validation completely",
            "They prevent teams from refactoring shared helpers",
        ],
        "medium",
    ),
    (
        "In collaborative {topic} workflows, what reduces integration conflicts most?",
        "Small focused changes, clear contracts, and automated checks before merging",
        [
            "Long-lived unmerged branches diverged for months",
            "Ad-hoc undocumented schema edits directly in production",
            "Sharing a single global configuration with no review",
        ],
        "hard",
    ),
    (
        "Why is observability (structured logging and metrics) important in {topic}?",
        "It helps diagnose failures quickly and track system health over time",
        [
            "It increases payload latency deliberately for throttling",
            "It replaces all input validation and authentication controls",
            "It prevents users from configuring custom preferences",
        ],
        "medium",
    ),
    (
        "What indicates a well-structured architecture choice in {topic}?",
        "High cohesion within modules, clear interfaces, and minimal unnecessary coupling",
        [
            "Tightly coupling UI, persistence, and network code into one block",
            "Hardcoding environment-specific secrets inside source files",
            "Reinventing existing tested utilities in every file",
        ],
        "hard",
    ),
    (
        "When handling sensitive data in {topic}, what is an essential baseline safeguard?",
        "Validate untrusted input, protect credentials outside source control, and apply least privilege",
        [
            "Embed admin credentials directly in client-side code",
            "Trust all client-supplied parameters without server validation",
            "Log raw secrets in plaintext debug responses",
        ],
        "hard",
    ),
    (
        "What is the best strategy for scaling a {topic} solution safely over time?",
        "Keep data flows clean, monitor bottlenecks, and evolve interfaces backward-compatibly",
        [
            "Break existing consumers abruptly on every minor release",
            "Skip schema migrations when changing persistent structures",
            "Disable error reporting under peak traffic",
        ],
        "hard",
    ),
]


def _format_question_payload(raw_q, timer_seconds=20):
    correct_text = str(raw_q["correct"]).strip()
    distractors = [str(d).strip() for d in raw_q.get("distractors", []) if str(d).strip()][:3]
    options = [{"text": correct_text, "is_correct": True}] + [
        {"text": d, "is_correct": False} for d in distractors
    ]
    random.shuffle(options)
    return {
        "text": str(raw_q["text"]).strip(),
        "timer_seconds": timer_seconds,
        "image": DEFAULT_QUESTION_IMAGE,
        "choices": options,
    }


def _match_curated_bank(topic: str):
    lower = re.sub(r"[^a-z0-9\s]+", " ", topic.lower()).strip()
    if lower in TOPIC_ALIASES:
        return CURATED_BANKS.get(TOPIC_ALIASES[lower], [])

    tokens = lower.split()
    for alias, bank_key in TOPIC_ALIASES.items():
        if alias in lower or alias in tokens:
            return CURATED_BANKS.get(bank_key, [])
    return []


def _parse_llm_json(raw_text: str):
    text = (raw_text or "").strip()
    if not text:
        return []
    # Strip optional markdown code fence
    fence_match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text)
    if fence_match:
        text = fence_match.group(1).strip()

    data = json.loads(text)
    if isinstance(data, dict) and isinstance(data.get("questions"), list):
        items = data["questions"]
    elif isinstance(data, list):
        items = data
    else:
        return []

    parsed = []
    for item in items:
        if not isinstance(item, dict):
            continue
        q_text = str(item.get("text") or item.get("question") or "").strip()
        raw_choices = item.get("choices") or []
        if not q_text or not isinstance(raw_choices, list) or len(raw_choices) < 2:
            continue

        cleaned_choices = []
        correct_seen = False
        for c in raw_choices[:4]:
            if isinstance(c, dict):
                c_text = str(c.get("text") or "").strip()
                is_corr = bool(c.get("is_correct"))
            else:
                c_text = str(c).strip()
                is_corr = False
            if not c_text:
                continue
            if is_corr:
                if correct_seen:
                    is_corr = False
                else:
                    correct_seen = True
            cleaned_choices.append({"text": c_text, "is_correct": is_corr})

        if len(cleaned_choices) < 2:
            continue
        if not correct_seen:
            cleaned_choices[0]["is_correct"] = True

        parsed.append({
            "text": q_text,
            "choices": cleaned_choices,
        })
    return parsed


def _try_external_llm(topic: str, count: int, difficulty: str, timer_seconds: int):
    prompt = (
        f"Generate {count} distinct, accurate multiple-choice quiz questions on the topic '{topic}' "
        f"(difficulty: {difficulty}). Return ONLY valid JSON matching: "
        '{"questions":[{"text":"...","choices":[{"text":"...","is_correct":true},'
        '{"text":"...","is_correct":false},{"text":"...","is_correct":false},'
        '{"text":"...","is_correct":false}]}]} with exactly 4 choices and 1 correct choice per question.'
    )

    openai_key = os.getenv("OPENAI_API_KEY", "").strip()
    groq_key = os.getenv("GROQ_API_KEY", "").strip()
    gemini_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()

    if openai_key or groq_key:
        is_groq = bool(groq_key and not openai_key)
        api_key = groq_key if is_groq else openai_key
        endpoint = (
            "https://api.groq.com/openai/v1/chat/completions"
            if is_groq
            else "https://api.openai.com/v1/chat/completions"
        )
        model = (
            os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
            if is_groq
            else os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        )
        body = json.dumps({
            "model": model,
            "messages": [
                {"role": "system", "content": "You output strict JSON quiz questions only."},
                {"role": "user", "content": prompt},
            ],
            "temperature": 0.6,
        }).encode("utf-8")
        req = urllib.request.Request(
            endpoint,
            data=body,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        content = payload["choices"][0]["message"]["content"]
        items = _parse_llm_json(content)
        if items:
            return [
                {
                    "text": item["text"],
                    "timer_seconds": timer_seconds,
                    "image": DEFAULT_QUESTION_IMAGE,
                    "choices": item["choices"],
                }
                for item in items[:count]
            ], ("groq" if is_groq else "openai")

    if gemini_key:
        model = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")
        endpoint = (
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}"
            f":generateContent?key={gemini_key}"
        )
        body = json.dumps({
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.6},
        }).encode("utf-8")
        req = urllib.request.Request(
            endpoint,
            data=body,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        content = payload["candidates"][0]["content"]["parts"][0]["text"]
        items = _parse_llm_json(content)
        if items:
            return [
                {
                    "text": item["text"],
                    "timer_seconds": timer_seconds,
                    "image": DEFAULT_QUESTION_IMAGE,
                    "choices": item["choices"],
                }
                for item in items[:count]
            ], "gemini"

    return None, None


def generate_questions_for_topic(topic: str, count: int = 5, difficulty: str = "mixed", timer_seconds: int = 20):
    clean_topic = " ".join(str(topic or "").split()).strip()[:120]
    count = max(1, min(30, int(count)))
    timer_seconds = max(5, min(300, int(timer_seconds)))
    difficulty_norm = str(difficulty or "mixed").strip().lower()
    if difficulty_norm not in {"easy", "medium", "hard", "mixed"}:
        difficulty_norm = "mixed"

    try:
        llm_questions, provider = _try_external_llm(clean_topic, count, difficulty_norm, timer_seconds)
        if llm_questions:
            return {
                "title": f"{clean_topic} Quiz",
                "topic": clean_topic,
                "count": len(llm_questions),
                "source": provider,
                "questions": llm_questions,
            }
    except (urllib.error.URLError, TimeoutError, KeyError, IndexError, ValueError, json.JSONDecodeError):
        pass

    bank = _match_curated_bank(clean_topic)
    if difficulty_norm != "mixed" and bank:
        filtered = [q for q in bank if q.get("difficulty") == difficulty_norm]
        remainder = [q for q in bank if q.get("difficulty") != difficulty_norm]
        random.shuffle(filtered)
        random.shuffle(remainder)
        ordered_bank = filtered + remainder
    else:
        ordered_bank = list(bank)
        random.shuffle(ordered_bank)

    selected = ordered_bank[:count]
    formatted = [_format_question_payload(q, timer_seconds) for q in selected]

    if len(formatted) < count:
        blueprints = list(ADAPTIVE_BLUEPRINTS)
        if difficulty_norm != "mixed":
            match_bp = [b for b in blueprints if b[3] == difficulty_norm]
            rest_bp = [b for b in blueprints if b[3] != difficulty_norm]
            random.shuffle(match_bp)
            random.shuffle(rest_bp)
            blueprints = match_bp + rest_bp
        else:
            random.shuffle(blueprints)

        seen_texts = {item["text"].lower() for item in formatted}
        idx = 0
        while len(formatted) < count:
            stem, corr, dists, _diff = blueprints[idx % len(blueprints)]
            cycle = idx // len(blueprints)
            suffix = "" if cycle == 0 else f" (Scenario #{cycle + 1})"
            q_text = f"{stem.format(topic=clean_topic)}{suffix}"
            if q_text.lower() not in seen_texts:
                seen_texts.add(q_text.lower())
                formatted.append(
                    _format_question_payload(
                        {"text": q_text, "correct": corr, "distractors": dists},
                        timer_seconds=timer_seconds,
                    )
                )
            idx += 1

    return {
        "title": f"{clean_topic} Quiz",
        "topic": clean_topic,
        "count": len(formatted),
        "source": "built-in-ai",
        "questions": formatted,
    }
