/* Generated catalogue data: categories and topics. Edit freely; no build step. */
window.Syslab = window.Syslab || {};
Syslab.CATS = [
 {
  "id": "foundations",
  "title": "Foundations",
  "blurb": "How a request travels, and how big the system has to be."
 },
 {
  "id": "scale",
  "title": "Scaling data",
  "blurb": "Caches, load balancers, shards and replicas."
 },
 {
  "id": "async",
  "title": "Async and streaming",
  "blurb": "Queues, logs and pushing updates to users."
 },
 {
  "id": "edge",
  "title": "Edge and reliability",
  "blurb": "Gateways, limits and surviving failures."
 },
 {
  "id": "apis",
  "title": "Networking and APIs",
  "blurb": "Designing the API and getting users to it: REST, GraphQL and gRPC, pagination, HTTP caching, webhooks and global routing."
 },
 {
  "id": "testing",
  "title": "Testing and reliability",
  "blurb": "Finding the flaws before users do: the test pyramid, load tests, chaos experiments, contract tests and safe testing in production."
 },
 {
  "id": "ai",
  "title": "AI and LLM systems",
  "blurb": "How large language models work and how to build with them: tokens, vector search, RAG, GPU serving, cost and rate limits."
 },
 {
  "id": "devops",
  "title": "DevOps and cloud",
  "blurb": "Shipping and running software: pipelines, containers, Kubernetes, autoscaling and alerts."
 },
 {
  "id": "observability",
  "title": "Observability",
  "blurb": "Seeing inside a running system: metrics, logs, traces, sampling and the cost of labels."
 },
 {
  "id": "dataplat",
  "title": "Data platform",
  "blurb": "Moving and storing data for analytics: batch and stream jobs, change data capture, lakes and warehouses, delivery guarantees and backfills."
 },
 {
  "id": "dbint",
  "title": "Database internals",
  "blurb": "What happens inside the database: storage engines, the write-ahead log, MVCC snapshots and row vs column layouts."
 },
 {
  "id": "patterns",
  "title": "Distributed patterns",
  "blurb": "Patterns that keep many machines in agreement: CDN caching, event sourcing, the outbox, gossip and CRDTs."
 },
 {
  "id": "security",
  "title": "Security and auth",
  "blurb": "Signing users in and keeping attackers out: OAuth, tokens, TLS, password storage, secrets and edge defences."
 },
 {
  "id": "payments",
  "title": "Payments",
  "blurb": "How money moves: authorise, capture, ledgers, UPI and reconciliation."
 },
 {
  "id": "designs",
  "title": "Design interviews",
  "blurb": "Classic \"design X\" questions, built from the pieces above."
 },
 {
  "id": "overview",
  "title": "Big picture",
  "blurb": "Everything working together."
 }
];
Syslab.TOPICS = [
 {
  "key": "3d",
  "id": "site-3d-architecture",
  "slug": "architecture-3d",
  "title": "The whole system in 3D",
  "short": "3D architecture",
  "cat": "overview",
  "level": "Beginner",
  "mins": 6,
  "desc": "Orbit a full web backend and watch requests hit the CDN, load balancer, cache, replicas and workers.",
  "tags": [
   "cdn",
   "architecture",
   "replicas",
   "workers"
  ]
 },
 {
  "key": "cap",
  "id": "site-capacity-planning",
  "slug": "capacity",
  "title": "Back-of-the-envelope capacity planning",
  "short": "Capacity planning",
  "cat": "foundations",
  "level": "Beginner",
  "mins": 8,
  "desc": "Turn daily users into requests per second, storage, bandwidth and a server count, with every step shown.",
  "tags": [
   "estimation",
   "qps",
   "storage",
   "interview"
  ]
 },
 {
  "key": "net",
  "id": "site-networking",
  "slug": "networking",
  "title": "Everything before the first byte",
  "short": "Networking",
  "cat": "foundations",
  "level": "Beginner",
  "mins": 6,
  "desc": "DNS, TCP, TLS and HTTP packet by packet. Compare HTTP/1.1, HTTP/2 and HTTP/3 across the world.",
  "tags": [
   "dns",
   "tcp",
   "tls",
   "http",
   "quic",
   "latency"
  ]
 },
 {
  "key": "sc",
  "id": "site-load-balancing",
  "slug": "load-balancing",
  "title": "Servers behind a load balancer",
  "short": "Load balancing",
  "cat": "scale",
  "level": "Beginner",
  "mins": 7,
  "desc": "Round robin vs least connections, health checks, crashes, traffic spikes and auto-scaling.",
  "tags": [
   "load balancer",
   "autoscaling",
   "health check"
  ]
 },
 {
  "key": "be",
  "id": "site-caching",
  "slug": "caching",
  "title": "A cache in front of a database",
  "short": "Caching",
  "cat": "scale",
  "level": "Beginner",
  "mins": 6,
  "desc": "Cache-aside with Redis: hit rate, TTL, cold starts and what happens to the database without it.",
  "tags": [
   "redis",
   "cache-aside",
   "ttl",
   "stampede"
  ]
 },
 {
  "key": "pool",
  "id": "site-connection-pooling",
  "slug": "connection-pooling",
  "title": "Connection pooling",
  "short": "Connection pooling",
  "cat": "scale",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Borrow database connections instead of opening one per request. Size the pool, watch the queue, and hit the database limit.",
  "tags": [
   "connection pool",
   "hikaricp",
   "pgbouncer",
   "database"
  ]
 },
 {
  "key": "ev",
  "id": "site-cache-eviction",
  "slug": "cache-eviction",
  "title": "Cache eviction policies",
  "short": "Cache eviction",
  "cat": "scale",
  "level": "Intermediate",
  "mins": 5,
  "desc": "LRU, LFU, FIFO and Random race on the same traffic. Scans and shifting trends pick the winner.",
  "tags": [
   "lru",
   "lfu",
   "fifo",
   "cache"
  ]
 },
 {
  "key": "sh",
  "id": "site-sharding",
  "slug": "sharding",
  "title": "Sharding: splitting data across servers",
  "short": "Sharding",
  "cat": "scale",
  "level": "Intermediate",
  "mins": 12,
  "desc": "Ranges vs hash mod N vs consistent hashing, hot ranges and celebrity keys, keys that move, and queries that must ask every shard.",
  "tags": [
   "consistent hashing",
   "partitioning",
   "virtual nodes",
   "range sharding",
   "shard key",
   "hot key",
   "scatter-gather"
  ]
 },
 {
  "key": "rep",
  "id": "site-replication",
  "slug": "replication",
  "title": "Replication and quorums",
  "short": "Replication",
  "cat": "scale",
  "level": "Advanced",
  "mins": 8,
  "desc": "Pick N, W and R. Watch stale reads appear and vanish, and what a failed replica does to availability.",
  "tags": [
   "quorum",
   "consistency",
   "cap",
   "dynamo"
  ]
 },
 {
  "key": "raft",
  "id": "site-raft-consensus",
  "slug": "raft-consensus",
  "title": "Leader election and Raft consensus",
  "short": "Raft consensus",
  "cat": "scale",
  "level": "Advanced",
  "mins": 8,
  "desc": "Crash the leader and watch a new one win by majority vote. Writes commit only when most servers have them.",
  "tags": [
   "raft",
   "leader election",
   "consensus",
   "etcd",
   "zookeeper"
  ]
 },
 {
  "key": "capt",
  "id": "site-cap-theorem",
  "slug": "cap-theorem",
  "title": "CAP theorem: a partition forces a choice",
  "short": "CAP theorem",
  "cat": "scale",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Cut the link between two regions. CP refuses requests on the minority side; AP keeps answering and loses writes when the link heals.",
  "tags": [
   "cap",
   "partition",
   "consistency",
   "availability",
   "pacelc"
  ]
 },
 {
  "key": "sqln",
  "id": "site-sql-vs-nosql",
  "slug": "sql-vs-nosql",
  "title": "SQL vs NoSQL: same workload, two databases",
  "short": "SQL vs NoSQL",
  "cat": "scale",
  "level": "Beginner",
  "mins": 5,
  "desc": "Push load and change the share of joins and transactions. SQL hits its primary’s ceiling; NoSQL scales out but pays for joins and loses atomicity.",
  "tags": [
   "sql",
   "nosql",
   "relational",
   "dynamodb",
   "mongodb",
   "postgres",
   "database choice"
  ]
 },
 {
  "key": "qplan",
  "id": "site-query-plans",
  "slug": "query-optimization",
  "title": "Query optimization: reading an execution plan",
  "short": "Query plans",
  "cat": "scale",
  "level": "Intermediate",
  "mins": 5,
  "desc": "One query, three indexes. Watch a full table scan become an index seek that skips the sort and stops after 20 rows.",
  "tags": [
   "query optimization",
   "explain",
   "execution plan",
   "index",
   "composite index",
   "sql performance"
  ]
 },
 {
  "key": "es",
  "id": "site-elasticsearch",
  "slug": "elasticsearch-inverted-index",
  "title": "Elasticsearch: how an inverted index finds things",
  "short": "Elasticsearch",
  "cat": "scale",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Type a search over a product catalogue. See terms, stemming and posting lists find what SQL LIKE misses, while reading far less.",
  "tags": [
   "elasticsearch",
   "inverted index",
   "full-text search",
   "stemming",
   "tf-idf",
   "opensearch"
  ]
 },
 {
  "key": "dlock",
  "id": "site-database-deadlock",
  "slug": "database-deadlock",
  "title": "Database deadlocks: two transfers, two rows, stuck",
  "short": "Database deadlock",
  "cat": "scale",
  "level": "Advanced",
  "mins": 5,
  "desc": "Transfers lock two account rows each. Watch a wait-for cycle form, the detector kill a victim, and lock ordering make deadlocks impossible.",
  "tags": [
   "deadlock",
   "row lock",
   "wait-for graph",
   "transactions",
   "postgres",
   "mysql",
   "lock ordering"
  ]
 },
 {
  "key": "txn",
  "id": "site-transactions",
  "slug": "database-transactions",
  "title": "Database transactions: commit, rollback, and pulling the plug",
  "short": "Transactions",
  "cat": "scale",
  "level": "Beginner",
  "mins": 5,
  "desc": "Crash the server mid-transfer. Without a transaction money vanishes; with one it rolls back. Then see why commits must reach the disk.",
  "tags": [
   "transactions",
   "acid",
   "commit",
   "rollback",
   "durability",
   "wal",
   "fsync"
  ]
 },
 {
  "key": "q",
  "id": "site-queues",
  "slug": "queues",
  "title": "A message queue between services",
  "short": "Queues",
  "cat": "async",
  "level": "Beginner",
  "mins": 6,
  "desc": "Backlog, consumer capacity, retries and dead letters. See why queues absorb bursts but not overload.",
  "tags": [
   "rabbitmq",
   "sqs",
   "dlq",
   "backpressure"
  ]
 },
 {
  "key": "k",
  "id": "site-kafka",
  "slug": "kafka",
  "title": "Kafka: a log, not a queue",
  "short": "Kafka",
  "cat": "async",
  "level": "Intermediate",
  "mins": 9,
  "desc": "Partitions, keys, consumer groups, lag, rebalancing and replay, in seven guided steps.",
  "tags": [
   "kafka",
   "partitions",
   "consumer groups",
   "streaming"
  ]
 },
 {
  "key": "rt",
  "id": "site-real-time-updates",
  "slug": "realtime",
  "title": "Polling, long polling, SSE or WebSockets",
  "short": "Real-time updates",
  "cat": "async",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Four ways to push updates to a browser, on the same events: delay, requests and connections compared.",
  "tags": [
   "websocket",
   "sse",
   "polling",
   "push"
  ]
 },
 {
  "key": "stream",
  "id": "site-real-time-analytics",
  "slug": "realtime-analytics",
  "title": "Real-time analytics: windows and watermarks",
  "short": "Real-time analytics",
  "cat": "async",
  "level": "Advanced",
  "mins": 6,
  "desc": "Count clicks in 10-second windows as they stream in. The watermark trades complete counts against how fast results appear.",
  "tags": [
   "stream processing",
   "window",
   "watermark",
   "late events",
   "flink",
   "kafka streams"
  ]
 },
 {
  "key": "gw",
  "id": "site-api-gateway",
  "slug": "api-gateway",
  "title": "API gateway with Nginx",
  "short": "API gateway",
  "cat": "edge",
  "level": "Intermediate",
  "mins": 9,
  "desc": "Routing, TLS, JWT auth, rate limits, caching and failover, with a live nginx.conf you can copy.",
  "tags": [
   "nginx",
   "reverse proxy",
   "jwt",
   "gateway"
  ]
 },
 {
  "key": "rl",
  "id": "site-rate-limiting",
  "slug": "rate-limiting",
  "title": "Rate limiting: who gets a 429",
  "short": "Rate limiting",
  "cat": "edge",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Token bucket, fixed window and sliding window under steady, bursty and window-edge traffic.",
  "tags": [
   "token bucket",
   "429",
   "throttling"
  ]
 },
 {
  "key": "res",
  "id": "site-resilience",
  "slug": "resilience",
  "title": "Timeouts, retries and circuit breakers",
  "short": "Resilience",
  "cat": "edge",
  "level": "Advanced",
  "mins": 7,
  "desc": "Watch retries turn a slow dependency into a retry storm, and a circuit breaker stop it.",
  "tags": [
   "circuit breaker",
   "retry",
   "backoff",
   "jitter",
   "timeout"
  ]
 },
 {
  "key": "fover",
  "id": "site-region-failover",
  "slug": "multi-region-failover",
  "title": "Multi-region failover: when a whole region goes dark",
  "short": "Region failover",
  "cat": "edge",
  "level": "Advanced",
  "mins": 6,
  "desc": "Kill the primary region and time the outage: health checks, replica promotion and DNS TTL. Async loses writes, sync costs latency.",
  "tags": [
   "failover",
   "multi-region",
   "rto",
   "rpo",
   "dns ttl",
   "disaster recovery",
   "high availability"
  ]
 },
 {
  "key": "dep",
  "id": "site-deployment-strategies",
  "slug": "deployment-strategies",
  "title": "Deployments: rolling, blue-green and canary",
  "short": "Deployment strategies",
  "cat": "devops",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Ship v2 three ways. Batch size, double fleets and canary steps decide how many users a bad release hurts before the health gate rolls it back.",
  "tags": [
   "deployment",
   "ci/cd",
   "devops",
   "rolling update",
   "blue-green",
   "canary",
   "rollback",
   "kubernetes"
  ]
 },
 {
  "key": "cicd",
  "id": "site-ci-cd-pipeline",
  "slug": "ci-cd-pipeline",
  "title": "CI/CD pipeline: build, test, ship",
  "short": "CI/CD pipeline",
  "cat": "devops",
  "level": "Beginner",
  "mins": 6,
  "desc": "Commits flow through lint, tests, build and deploy. Add runners, parallel stages and caching, or skip tests, and watch lead time and escaped bugs.",
  "tags": [
   "ci/cd",
   "pipeline",
   "github actions",
   "gitlab ci",
   "jenkins",
   "devops",
   "lead time",
   "testing"
  ]
 },
 {
  "key": "dock",
  "id": "site-docker-layers",
  "slug": "docker-image-layers",
  "title": "Docker images: layers and the build cache",
  "short": "Docker layers",
  "cat": "devops",
  "level": "Beginner",
  "mins": 5,
  "desc": "Edit code and see which image layers rebuild. Dockerfile order, slim base images and multi-stage builds cut build time and image size.",
  "tags": [
   "docker",
   "container",
   "dockerfile",
   "layer cache",
   "multi-stage build",
   "image size",
   "devops"
  ]
 },
 {
  "key": "k8s",
  "id": "site-kubernetes",
  "slug": "kubernetes-scheduling",
  "title": "Kubernetes: scheduling pods and self-healing",
  "short": "Kubernetes",
  "cat": "devops",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Place pods on nodes by CPU request, then kill a node. Spread or bin-pack, Pending pods and failure detection decide how much capacity you lose.",
  "tags": [
   "kubernetes",
   "k8s",
   "pod",
   "scheduler",
   "node failure",
   "self-healing",
   "replicaset",
   "devops"
  ]
 },
 {
  "key": "asc",
  "id": "site-autoscaling",
  "slug": "autoscaling",
  "title": "Autoscaling: adding servers before users notice",
  "short": "Autoscaling",
  "cat": "devops",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Traffic spikes; the autoscaler adds servers by CPU target. Boot time, target CPU and cooldown trade dropped requests against cost.",
  "tags": [
   "autoscaling",
   "hpa",
   "auto scaling group",
   "target tracking",
   "cooldown",
   "elasticity",
   "cloud",
   "devops"
  ]
 },
 {
  "key": "slo",
  "id": "site-slos-and-alerting",
  "slug": "slo-alerting",
  "title": "Monitoring: SLOs, error budgets and burn-rate alerts",
  "short": "SLOs and alerting",
  "cat": "devops",
  "level": "Advanced",
  "mins": 6,
  "desc": "A 99.9% SLO leaves an error budget. Static alerts page for blips and miss slow leaks; burn-rate alerts page on what really matters.",
  "tags": [
   "slo",
   "sli",
   "error budget",
   "burn rate",
   "alerting",
   "monitoring",
   "sre",
   "on-call",
   "observability"
  ]
 },
 {
  "key": "iac",
  "id": "site-infrastructure-as-code",
  "slug": "infrastructure-as-code",
  "title": "Infrastructure as code: plan, apply and drift",
  "short": "Infrastructure as code",
  "cat": "devops",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Change Terraform-style code and read the plan. Console clicks cause drift, engine changes replace databases, and no state lock makes duplicates.",
  "tags": [
   "infrastructure as code",
   "terraform",
   "iac",
   "drift",
   "state lock",
   "plan",
   "apply",
   "devops",
   "cloud"
  ]
 },
 {
  "key": "mlt",
  "id": "site-metrics-logs-traces",
  "slug": "metrics-logs-traces",
  "title": "Metrics vs logs vs traces: which one finds the problem?",
  "short": "Metrics, logs, traces",
  "cat": "observability",
  "level": "Beginner",
  "mins": 5,
  "desc": "Pick an incident and the signals you pay for. Metrics alert fast, traces point at the slow span, logs find one customer, and the bill grows with logs.",
  "tags": [
   "observability",
   "metrics",
   "logs",
   "traces",
   "three pillars",
   "monitoring",
   "opentelemetry",
   "prometheus"
  ]
 },
 {
  "key": "trace",
  "id": "site-distributed-tracing",
  "slug": "distributed-tracing",
  "title": "Distributed tracing: spans, waterfalls and the critical path",
  "short": "Distributed tracing",
  "cat": "observability",
  "level": "Intermediate",
  "mins": 5,
  "desc": "A checkout request as a trace waterfall. Slow down the database or payments, call services in parallel, and lose the trace header to break the trace.",
  "tags": [
   "distributed tracing",
   "tracing",
   "span",
   "opentelemetry",
   "jaeger",
   "traceparent",
   "critical path",
   "observability"
  ]
 },
 {
  "key": "samp",
  "id": "site-trace-sampling",
  "slug": "trace-sampling",
  "title": "Trace sampling: head vs tail and the errors you lose",
  "short": "Trace sampling",
  "cat": "observability",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Keep 1% of traces with a coin flip and you lose 99% of the errors. Tail sampling keeps every error and slow request but needs collector memory.",
  "tags": [
   "trace sampling",
   "head sampling",
   "tail sampling",
   "opentelemetry collector",
   "tracing",
   "observability"
  ]
 },
 {
  "key": "card",
  "id": "site-metric-cardinality",
  "slug": "metric-cardinality",
  "title": "Metric cardinality: the label that breaks Prometheus",
  "short": "Metric cardinality",
  "cat": "observability",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Labels multiply time series. Method, route and status are fine; add a user id or raw URL path and watch series, memory and query time explode.",
  "tags": [
   "cardinality",
   "metric cardinality",
   "prometheus",
   "time series",
   "labels",
   "high cardinality",
   "monitoring",
   "observability"
  ]
 },
 {
  "key": "bvs",
  "id": "site-batch-vs-stream",
  "slug": "batch-vs-stream",
  "title": "Batch vs stream processing: freshness, cost and late events",
  "short": "Batch vs stream",
  "cat": "dataplat",
  "level": "Beginner",
  "mins": 5,
  "desc": "Hourly batch, micro-batch or a stream processor: see how old the dashboard number is, what the cluster costs, and how a watermark drops late events.",
  "tags": [
   "batch processing",
   "stream processing",
   "flink",
   "spark",
   "kafka streams",
   "watermark",
   "late events",
   "data engineering"
  ]
 },
 {
  "key": "cdc",
  "id": "site-change-data-capture",
  "slug": "change-data-capture",
  "title": "Change data capture: syncing search with the database",
  "short": "Change data capture",
  "cat": "dataplat",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Dual writes drift on crashes, polling is late and misses deletes, and CDC from the write-ahead log (Debezium) keeps the search index in sync.",
  "tags": [
   "change data capture",
   "cdc",
   "debezium",
   "write-ahead log",
   "dual write",
   "elasticsearch sync",
   "outbox",
   "data engineering"
  ]
 },
 {
  "key": "lake",
  "id": "site-lake-vs-warehouse",
  "slug": "data-lake-vs-warehouse",
  "title": "Data lake vs warehouse vs lakehouse: cost, speed and raw data",
  "short": "Lake vs warehouse",
  "cat": "dataplat",
  "level": "Beginner",
  "mins": 5,
  "desc": "Compare a data lake, a warehouse and a lakehouse on your data size: monthly bill, dashboard query time, raw data for ML and safe concurrent writes.",
  "tags": [
   "data lake",
   "data warehouse",
   "lakehouse",
   "snowflake",
   "bigquery",
   "iceberg",
   "delta lake",
   "data engineering"
  ]
 },
 {
  "key": "eo",
  "id": "site-exactly-once",
  "slug": "exactly-once-processing",
  "title": "Exactly-once processing: at-most, at-least and idempotent",
  "short": "Exactly-once",
  "cat": "dataplat",
  "level": "Intermediate",
  "mins": 5,
  "desc": "A worker charges cards from a queue and crashes. Commit first and orders are lost, charge first and some are billed twice, idempotency keys fix it.",
  "tags": [
   "exactly once",
   "at least once",
   "at most once",
   "kafka",
   "idempotency",
   "offset commit",
   "delivery guarantees",
   "data engineering"
  ]
 },
 {
  "key": "bf",
  "id": "site-backfills",
  "slug": "backfills",
  "title": "Backfills: recomputing history safely after a bug fix",
  "short": "Backfills",
  "cat": "dataplat",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Rerun 90 days of a broken job. Parallelism finishes sooner, throttling protects production, overwrite partitions and checkpoints make reruns safe.",
  "tags": [
   "backfill",
   "reprocessing",
   "airflow",
   "partitions",
   "idempotent",
   "data pipeline",
   "checkpoint",
   "data engineering"
  ]
 },
 {
  "key": "lsm",
  "id": "site-b-tree-vs-lsm",
  "slug": "btree-vs-lsm-tree",
  "title": "B-tree vs LSM tree: how databases store rows on disk",
  "short": "B-tree vs LSM",
  "cat": "dbint",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Slide the write share and compare a B-tree with an LSM tree: random page writes vs sequential files, compaction levels and Bloom filters.",
  "tags": [
   "b-tree",
   "lsm tree",
   "rocksdb",
   "cassandra",
   "compaction",
   "bloom filter",
   "storage engine",
   "database internals"
  ]
 },
 {
  "key": "wal",
  "id": "site-write-ahead-log",
  "slug": "write-ahead-log",
  "title": "Write-ahead log: fsync, group commit and crash recovery",
  "short": "Write-ahead log",
  "cat": "dbint",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Commit with an fsync each time, share fsyncs with group commit, or go async, then pull the power cord and see which commits survive.",
  "tags": [
   "write-ahead log",
   "wal",
   "fsync",
   "group commit",
   "crash recovery",
   "durability",
   "postgres",
   "database internals"
  ]
 },
 {
  "key": "mvcc",
  "id": "site-mvcc",
  "slug": "mvcc",
  "title": "MVCC: snapshots, locks and table bloat",
  "short": "MVCC",
  "cat": "dbint",
  "level": "Advanced",
  "mins": 5,
  "desc": "Run a long report while orders arrive. Read locks make writers wait; MVCC snapshots let both run but keep old row versions until vacuum.",
  "tags": [
   "mvcc",
   "multi-version concurrency control",
   "snapshot isolation",
   "vacuum",
   "table bloat",
   "postgres",
   "locks",
   "database internals"
  ]
 },
 {
  "key": "colstore",
  "id": "site-row-vs-column-store",
  "slug": "row-vs-column-store",
  "title": "Row store vs column store: OLTP vs analytics queries",
  "short": "Row vs column store",
  "cat": "dbint",
  "level": "Beginner",
  "mins": 5,
  "desc": "The same table stored by row and by column. Load one order or sum revenue over 100 million rows and see how many bytes each layout reads.",
  "tags": [
   "column store",
   "row store",
   "columnar database",
   "olap",
   "oltp",
   "parquet",
   "clickhouse",
   "database internals"
  ]
 },
 {
  "key": "apis",
  "id": "site-rest-vs-graphql-vs-grpc",
  "slug": "rest-vs-graphql-vs-grpc",
  "title": "REST vs GraphQL vs gRPC: requests, payloads and N+1",
  "short": "REST vs GraphQL vs gRPC",
  "cat": "apis",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Load one phone screen three ways. Count requests, round trips and wasted bytes, then watch GraphQL hit the database N+1 times until DataLoader batches it.",
  "tags": [
   "rest",
   "graphql",
   "grpc",
   "api design",
   "n+1 problem",
   "dataloader",
   "protobuf",
   "over-fetching",
   "networking and apis"
  ]
 },
 {
  "key": "pagin",
  "id": "site-api-pagination",
  "slug": "api-pagination",
  "title": "API pagination: offset vs cursor (keyset)",
  "short": "API pagination",
  "cat": "apis",
  "level": "Beginner",
  "mins": 5,
  "desc": "Page through 10 million rows. Deep offsets read a million rows for 20 results and repeat items when new rows arrive; cursors stay fast and exact.",
  "tags": [
   "pagination",
   "offset pagination",
   "cursor pagination",
   "keyset pagination",
   "limit offset",
   "infinite scroll",
   "api design",
   "networking and apis"
  ]
 },
 {
  "key": "hcache",
  "id": "site-http-caching",
  "slug": "http-caching-etag",
  "title": "HTTP caching: Cache-Control, ETag and 304 Not Modified",
  "short": "HTTP caching",
  "cat": "apis",
  "level": "Beginner",
  "mins": 5,
  "desc": "Switch between no-store, no-cache and max-age, toggle the ETag and watch each visit: served from cache, a tiny 304, a full download or a stale copy.",
  "tags": [
   "http caching",
   "cache-control",
   "etag",
   "304 not modified",
   "max-age",
   "no-cache",
   "browser cache",
   "networking and apis"
  ]
 },
 {
  "key": "hooks",
  "id": "site-webhooks",
  "slug": "webhooks",
  "title": "Webhooks: retries, backoff, duplicates and signatures",
  "short": "Webhooks",
  "cat": "apis",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Take your webhook receiver down for an hour. See which retry schedule loses events, which floods you on recovery, and why handlers need dedupe and HMAC.",
  "tags": [
   "webhooks",
   "retries",
   "exponential backoff",
   "jitter",
   "idempotency",
   "hmac signature",
   "stripe webhooks",
   "networking and apis"
  ]
 },
 {
  "key": "geo",
  "id": "site-geodns-vs-anycast",
  "slug": "geodns-vs-anycast",
  "title": "GeoDNS vs anycast: routing users to the nearest region",
  "short": "GeoDNS vs anycast",
  "cat": "apis",
  "level": "Advanced",
  "mins": 5,
  "desc": "Serve India, Europe and the US from three regions, then take one down. GeoDNS waits for TTLs to expire; anycast moves traffic in seconds via BGP.",
  "tags": [
   "geodns",
   "anycast",
   "dns ttl",
   "bgp",
   "multi-region",
   "latency-based routing",
   "route 53",
   "networking and apis"
  ]
 },
 {
  "key": "tpyr",
  "id": "site-test-pyramid",
  "slug": "test-pyramid",
  "title": "Test pyramid: unit vs integration vs end-to-end tests",
  "short": "Test pyramid",
  "cat": "testing",
  "level": "Beginner",
  "mins": 5,
  "desc": "Choose how many unit, integration and end-to-end tests to write. See suite time, flaky runs and which bugs still reach users.",
  "tags": [
   "test pyramid",
   "unit tests",
   "integration tests",
   "end-to-end tests",
   "flaky tests",
   "qa",
   "software testing",
   "testing and reliability"
  ]
 },
 {
  "key": "ltest",
  "id": "site-load-testing",
  "slug": "load-testing",
  "title": "Load testing: ramp, spike and soak tests, find the knee",
  "short": "Load testing",
  "cat": "testing",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Ramp traffic until p95 jumps, spike to a sale-day peak and soak for a day to catch a memory leak. Find whether CPU or the DB pool breaks first.",
  "tags": [
   "load testing",
   "stress testing",
   "soak test",
   "spike test",
   "performance testing",
   "k6",
   "jmeter",
   "capacity",
   "testing and reliability"
  ]
 },
 {
  "key": "chaos",
  "id": "site-chaos-engineering",
  "slug": "chaos-engineering",
  "title": "Chaos engineering: inject faults, test the steady state",
  "short": "Chaos engineering",
  "cat": "testing",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Kill an instance, slow a dependency or take it down. See which missing timeout, retry, circuit breaker or fallback turns one fault into an outage.",
  "tags": [
   "chaos engineering",
   "fault injection",
   "chaos monkey",
   "steady state hypothesis",
   "blast radius",
   "resilience testing",
   "circuit breaker",
   "testing and reliability"
  ]
 },
 {
  "key": "ctest",
  "id": "site-contract-testing",
  "slug": "contract-testing",
  "title": "Contract testing: catch breaking API changes in the build",
  "short": "Contract testing",
  "cat": "testing",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Rename, retype or remove an API field. Without contract tests consumers break in production; with them the provider build fails first.",
  "tags": [
   "contract testing",
   "consumer-driven contracts",
   "pact",
   "api versioning",
   "breaking changes",
   "microservices testing",
   "testing and reliability"
  ]
 },
 {
  "key": "tprod",
  "id": "site-testing-in-production",
  "slug": "testing-in-production",
  "title": "Testing in production: feature flags, dark launch, shadow traffic",
  "short": "Testing in production",
  "cat": "testing",
  "level": "Advanced",
  "mins": 5,
  "desc": "Ship a version with a hidden bug four ways. Count users hurt with a big-bang release, a feature flag, a dark launch and mirrored shadow traffic.",
  "tags": [
   "testing in production",
   "feature flags",
   "dark launch",
   "shadow traffic",
   "traffic mirroring",
   "kill switch",
   "progressive delivery",
   "testing and reliability"
  ]
 },
 {
  "key": "llm",
  "id": "site-how-llms-work",
  "slug": "how-llms-work",
  "title": "How LLMs work: tokens, context window and temperature",
  "short": "How LLMs work",
  "cat": "ai",
  "level": "Beginner",
  "mins": 5,
  "desc": "See text cut into tokens, old tokens fall out of the context window, and temperature change which next word an LLM picks.",
  "tags": [
   "llm",
   "large language model",
   "tokens",
   "tokenizer",
   "context window",
   "temperature",
   "next token prediction",
   "ai concepts",
   "generative ai"
  ]
 },
 {
  "key": "vsrch",
  "id": "site-vector-search",
  "slug": "vector-search-embeddings",
  "title": "Vector search: embeddings, nearest neighbours, IVF index",
  "short": "Vector search",
  "cat": "ai",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Embeddings put similar meanings close together. Compare exact search with an IVF index: vectors compared, recall and search time up to 100 million.",
  "tags": [
   "vector search",
   "embeddings",
   "vector database",
   "nearest neighbour",
   "ann",
   "ivf",
   "hnsw",
   "semantic search",
   "ai concepts"
  ]
 },
 {
  "key": "rag",
  "id": "site-rag",
  "slug": "rag-retrieval-augmented-generation",
  "title": "RAG: retrieval-augmented generation, chunks and top k",
  "short": "RAG",
  "cat": "ai",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Ground an LLM in your documents. Tune chunk size and top k, switch retrieval off or let the index go stale, and watch correct and made-up answers change.",
  "tags": [
   "rag",
   "retrieval augmented generation",
   "llm",
   "hallucination",
   "chunking",
   "top k",
   "vector database",
   "grounding",
   "ai concepts"
  ]
 },
 {
  "key": "llmsv",
  "id": "site-llm-serving",
  "slug": "llm-serving-batching-kv-cache",
  "title": "LLM serving: GPU memory, KV cache, batching, streaming",
  "short": "LLM serving",
  "cat": "ai",
  "level": "Advanced",
  "mins": 6,
  "desc": "Serve an LLM on one GPU. See how batching multiplies capacity, how long prompts fill memory with KV cache, and why streaming feels fast.",
  "tags": [
   "llm serving",
   "inference",
   "kv cache",
   "batching",
   "continuous batching",
   "gpu memory",
   "time to first token",
   "streaming",
   "ai concepts"
  ]
 },
 {
  "key": "aicost",
  "id": "site-ai-cost-and-limits",
  "slug": "llm-rate-limits-cost",
  "title": "AI cost and rate limits: tokens, quotas, caching, routing",
  "short": "AI cost and limits",
  "cat": "ai",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Price an AI feature per token. Hit the tokens-per-minute limit, stop an abuser with a quota, and cut the bill with caching and a small model.",
  "tags": [
   "llm cost",
   "token pricing",
   "rate limit",
   "tokens per minute",
   "429",
   "quota",
   "semantic cache",
   "model routing",
   "ai concepts"
  ]
 },
 {
  "key": "agent",
  "id": "site-ai-agents",
  "slug": "ai-agents-tool-calling",
  "title": "AI agents: tool calling, step limits, retries and cost",
  "short": "AI agents",
  "cat": "ai",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Run an LLM agent that calls tools step by step. See small step errors compound, retries and self-checks rescue it, and tokens grow with every step.",
  "tags": [
   "ai agents",
   "tool calling",
   "function calling",
   "agentic ai",
   "llm agent",
   "react agent",
   "step limit",
   "ai concepts"
  ]
 },
 {
  "key": "semc",
  "id": "site-semantic-caching",
  "slug": "semantic-caching-llm",
  "title": "Semantic caching for LLMs: similarity threshold vs wrong answers",
  "short": "Semantic caching",
  "cat": "ai",
  "level": "Intermediate",
  "mins": 4,
  "desc": "Reuse answers for questions that mean the same. Move the similarity threshold and trade cache hits and cost against serving the wrong answer.",
  "tags": [
   "semantic cache",
   "llm cache",
   "embedding cache",
   "similarity threshold",
   "gptcache",
   "llm cost",
   "ai concepts"
  ]
 },
 {
  "key": "guard",
  "id": "site-guardrails",
  "slug": "llm-guardrails-prompt-injection",
  "title": "LLM guardrails: prompt injection and layered defences",
  "short": "Guardrails",
  "cat": "ai",
  "level": "Advanced",
  "mins": 5,
  "desc": "Stack defences against jailbreaks, hidden instructions and data theft: input filter, data marking, least-privilege tools, output check, human approval.",
  "tags": [
   "prompt injection",
   "llm security",
   "guardrails",
   "jailbreak",
   "indirect prompt injection",
   "least privilege",
   "owasp llm",
   "ai concepts"
  ]
 },
 {
  "key": "evals",
  "id": "site-llm-evals",
  "slug": "llm-evaluation-evals",
  "title": "LLM evaluation: eval sets, LLM as judge, catching regressions",
  "short": "LLM evals",
  "cat": "ai",
  "level": "Intermediate",
  "mins": 5,
  "desc": "How many test cases catch a quality drop after a prompt change? Compare exact match, an LLM judge and human graders on accuracy and cost.",
  "tags": [
   "llm evaluation",
   "evals",
   "llm as judge",
   "regression testing",
   "eval set",
   "prompt testing",
   "ai quality",
   "ai concepts"
  ]
 },
 {
  "key": "ftune",
  "id": "site-fine-tune-vs-rag",
  "slug": "fine-tuning-vs-rag-vs-prompting",
  "title": "Fine-tuning vs RAG vs prompting: which to use when",
  "short": "Fine-tune vs RAG",
  "cat": "ai",
  "level": "Beginner",
  "mins": 4,
  "desc": "Pick the right way to adapt an LLM. Missing facts or missing style, how often it changes and how many examples you have decide it.",
  "tags": [
   "fine-tuning",
   "rag vs fine-tuning",
   "prompt engineering",
   "lora",
   "model customization",
   "llm",
   "ai concepts"
  ]
 },
 {
  "key": "cdn",
  "id": "site-cdn-caching",
  "slug": "cdn-edge-caching",
  "title": "CDN edge caching: TTL, cache keys, purge and stale content",
  "short": "CDN caching",
  "cat": "patterns",
  "level": "Beginner",
  "mins": 5,
  "desc": "Tune the TTL, break the cache key with cookies, purge on deploy and turn on stale-while-revalidate. Watch hit ratio, origin load and staleness.",
  "tags": [
   "cdn",
   "edge cache",
   "ttl",
   "cache key",
   "purge",
   "stale-while-revalidate",
   "cloudflare",
   "distributed patterns"
  ]
 },
 {
  "key": "evsrc",
  "id": "site-event-sourcing",
  "slug": "event-sourcing-cqrs",
  "title": "Event sourcing and CQRS: replay the log, rebuild read models",
  "short": "Event sourcing",
  "cat": "patterns",
  "level": "Advanced",
  "mins": 5,
  "desc": "Store every change as an event, build read models from the log, ship a bug and rebuild. Compare with CRUD, watch projection lag and snapshots.",
  "tags": [
   "event sourcing",
   "cqrs",
   "read model",
   "projection",
   "snapshot",
   "event store",
   "audit log",
   "distributed patterns"
  ]
 },
 {
  "key": "outbox",
  "id": "site-outbox-pattern",
  "slug": "transactional-outbox",
  "title": "Transactional outbox: no lost events, no dual writes",
  "short": "Outbox pattern",
  "cat": "patterns",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Kill the order service between the DB write and the Kafka publish. Dual writes lose events; the outbox and CDC never do, but send some twice.",
  "tags": [
   "transactional outbox",
   "dual write",
   "kafka",
   "debezium",
   "cdc",
   "idempotent consumer",
   "microservices",
   "distributed patterns"
  ]
 },
 {
  "key": "gossip",
  "id": "site-gossip-protocol",
  "slug": "gossip-failure-detection",
  "title": "Gossip protocol and failure detection: heartbeats and timeouts",
  "short": "Gossip protocol",
  "cat": "patterns",
  "level": "Advanced",
  "mins": 5,
  "desc": "Kill a node and watch the news spread. Compare a central monitor, all-to-all heartbeats and gossip, and see short timeouts flag healthy nodes.",
  "tags": [
   "gossip protocol",
   "failure detection",
   "heartbeat",
   "phi accrual",
   "cassandra",
   "consul",
   "membership",
   "distributed patterns"
  ]
 },
 {
  "key": "crdt",
  "id": "site-crdts-and-conflicts",
  "slug": "crdt-conflict-resolution",
  "title": "CRDTs vs last-write-wins: resolving conflicting writes",
  "short": "CRDTs and conflicts",
  "cat": "patterns",
  "level": "Advanced",
  "mins": 5,
  "desc": "Split two regions, keep counting likes on both sides, then heal. Last-write-wins loses likes, vector clocks need merge code, CRDTs merge themselves.",
  "tags": [
   "crdt",
   "last write wins",
   "vector clock",
   "conflict resolution",
   "eventual consistency",
   "multi-leader",
   "offline sync",
   "distributed patterns"
  ]
 },
 {
  "key": "oauth",
  "id": "site-oauth-and-oidc",
  "slug": "oauth-oidc-login",
  "title": "OAuth 2 and OpenID Connect: Sign in with Google",
  "short": "OAuth and OIDC",
  "cat": "security",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Step through the authorization code flow, then add an attacker. PKCE stops stolen codes, state stops login CSRF, and the implicit flow leaks tokens.",
  "tags": [
   "oauth",
   "oauth 2.0",
   "openid connect",
   "oidc",
   "pkce",
   "sso",
   "sign in with google",
   "authorization code",
   "security"
  ]
 },
 {
  "key": "jwt",
  "id": "site-jwt-vs-sessions",
  "slug": "jwt-vs-sessions",
  "title": "Sessions vs JWTs: stateless tokens and logout",
  "short": "JWT vs sessions",
  "cat": "security",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Ban a user and see how long their token still works. Sessions revoke at once but need a store; JWTs skip the lookup but live until they expire.",
  "tags": [
   "jwt",
   "json web token",
   "session",
   "cookie",
   "authentication",
   "revocation",
   "refresh token",
   "stateless",
   "security"
  ]
 },
 {
  "key": "tls",
  "id": "site-tls-handshake",
  "slug": "tls-handshake",
  "title": "TLS handshake: HTTPS, round trips and certificates",
  "short": "TLS handshake",
  "cat": "security",
  "level": "Beginner",
  "mins": 5,
  "desc": "Count the round trips before the first byte with TLS 1.2, TLS 1.3, QUIC and 0-RTT resumption, and break the certificate to see the browser stop.",
  "tags": [
   "tls",
   "https",
   "ssl",
   "tls 1.3",
   "handshake",
   "quic",
   "http/3",
   "certificate",
   "0-rtt",
   "security"
  ]
 },
 {
  "key": "pwd",
  "id": "site-password-hashing",
  "slug": "password-hashing",
  "title": "Password hashing: bcrypt, salts and a leaked database",
  "short": "Password hashing",
  "cat": "security",
  "level": "Beginner",
  "mins": 5,
  "desc": "An attacker has your users table. MD5, SHA-256, bcrypt or Argon2, salt or no salt: watch how fast 10,000 passwords fall on GPUs.",
  "tags": [
   "password hashing",
   "bcrypt",
   "argon2",
   "salt",
   "md5",
   "sha-256",
   "rainbow table",
   "brute force",
   "security"
  ]
 },
 {
  "key": "sec",
  "id": "site-secrets-rotation",
  "slug": "secrets-rotation",
  "title": "Secrets rotation: changing passwords without downtime",
  "short": "Secrets rotation",
  "cat": "security",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Rotate a database password used by four apps. Naive changes break them, overlapping passwords do not, and a vault makes leaked credentials expire.",
  "tags": [
   "secrets management",
   "secret rotation",
   "vault",
   "credentials",
   "dynamic secrets",
   "leak",
   "devops",
   "security"
  ]
 },
 {
  "key": "waf",
  "id": "site-ddos-and-waf",
  "slug": "waf-ddos-protection",
  "title": "DDoS and WAF: CDN, rate limits and bot challenges",
  "short": "DDoS and WAF",
  "cat": "security",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Hit the origin with a bandwidth flood, an HTTP flood, a botnet or SQL injection probes, and stack CDN, rate limits, WAF rules and bot challenges.",
  "tags": [
   "ddos",
   "waf",
   "web application firewall",
   "rate limiting",
   "cdn",
   "botnet",
   "sql injection",
   "cloudflare",
   "security"
  ]
 },
 {
  "key": "idem",
  "id": "site-idempotency",
  "slug": "idempotency",
  "title": "Retries and idempotency keys",
  "short": "Idempotency",
  "cat": "edge",
  "level": "Intermediate",
  "mins": 6,
  "desc": "A lost reply makes the client retry a payment. Watch double charges pile up, then stop with an idempotency key.",
  "tags": [
   "idempotency",
   "retry",
   "payments",
   "exactly once"
  ]
 },
 {
  "key": "lock",
  "id": "site-distributed-lock",
  "slug": "distributed-lock",
  "title": "Distributed locks, leases and fencing tokens",
  "short": "Distributed lock",
  "cat": "edge",
  "level": "Advanced",
  "mins": 7,
  "desc": "A frozen worker wakes after its lease ran out and overwrites someone else. Fencing tokens make storage refuse it.",
  "tags": [
   "lock",
   "lease",
   "fencing token",
   "redis",
   "redlock"
  ]
 },
 {
  "key": "disc",
  "id": "site-service-discovery",
  "slug": "service-discovery",
  "title": "Service discovery: registry, heartbeats and stale caches",
  "short": "Service discovery",
  "cat": "edge",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Instances heartbeat to a registry; clients cache the list. Crash one and see traffic hit it until TTL and caches expire.",
  "tags": [
   "service discovery",
   "consul",
   "eureka",
   "heartbeat",
   "ttl",
   "registry",
   "kubernetes"
  ]
 },
 {
  "key": "url",
  "id": "site-url-shortener",
  "slug": "url-shortener",
  "title": "Design a URL shortener",
  "short": "URL shortener",
  "cat": "designs",
  "level": "Beginner",
  "mins": 7,
  "desc": "Counter or random codes, collisions, a cache for hot links, and why 301 vs 302 changes your traffic and your analytics.",
  "tags": [
   "tinyurl",
   "base62",
   "cache",
   "redirect",
   "interview"
  ]
 },
 {
  "key": "jobs",
  "id": "site-job-scheduler",
  "slug": "job-scheduler",
  "title": "Design a job scheduler",
  "short": "Job scheduler",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Workers claim jobs with leases. Crash one and the job is retried; make the lease too short and jobs run twice.",
  "tags": [
   "cron",
   "scheduler",
   "lease",
   "retry",
   "dead letter"
  ]
 },
 {
  "key": "notif",
  "id": "site-notifications",
  "slug": "notification-system",
  "title": "Design a notification system",
  "short": "Notifications",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Fan events out to push, SMS and email queues. Take the push provider down, fall back to SMS, and cap messages per user.",
  "tags": [
   "notifications",
   "push",
   "sms",
   "fan-out",
   "rate limit"
  ]
 },
 {
  "key": "chat",
  "id": "site-whatsapp",
  "slug": "whatsapp",
  "title": "Design WhatsApp: ticks, offline inboxes and retries",
  "short": "WhatsApp",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Sent, delivered and read ticks from acks. Take Bob offline to fill his server inbox; drop acks and watch message ids stop duplicates.",
  "tags": [
   "whatsapp",
   "chat",
   "messaging",
   "delivery receipts",
   "offline queue",
   "idempotency"
  ]
 },
 {
  "key": "insta",
  "id": "site-instagram",
  "slug": "instagram",
  "title": "Design Instagram: photos through a CDN",
  "short": "Instagram",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Popular photos served from edge caches in each city. Turn the CDN off or send 4 MB originals and watch load time and origin traffic.",
  "tags": [
   "instagram",
   "cdn",
   "edge cache",
   "lru",
   "image resizing",
   "object storage"
  ]
 },
 {
  "key": "yt",
  "id": "site-youtube",
  "slug": "youtube",
  "title": "Design YouTube: upload, transcode, publish",
  "short": "YouTube",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 6,
  "desc": "A worker pool turns uploads into 240p to 1080p. Split videos into segments, publish low quality first, and match workers to the upload rate.",
  "tags": [
   "youtube",
   "video",
   "transcoding",
   "worker pool",
   "segments",
   "ffmpeg"
  ]
 },
 {
  "key": "abr",
  "id": "site-netflix",
  "slug": "netflix",
  "title": "Design Netflix: adaptive bitrate streaming",
  "short": "Netflix",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 5,
  "desc": "The player picks 240p to 4K for every 4-second segment. Ride a train through tunnels and compare fixed, speed-based and buffer-based choices.",
  "tags": [
   "netflix",
   "abr",
   "hls",
   "dash",
   "buffer",
   "rebuffering",
   "streaming"
  ]
 },
 {
  "key": "uber",
  "id": "site-uber",
  "slug": "uber",
  "title": "Design Uber: finding the nearest driver",
  "short": "Uber",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Drivers report locations; riders need the closest one fast. Compare scanning every driver with searching geo cells, and see stale locations.",
  "tags": [
   "uber",
   "geohash",
   "h3",
   "geospatial index",
   "matching",
   "location updates"
  ]
 },
 {
  "key": "maps",
  "id": "site-google-maps",
  "slug": "google-maps",
  "title": "Design Google Maps: routes and live traffic",
  "short": "Google Maps",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Roads as a weighted graph. Watch Dijkstra and A* explore the city, then ignore live traffic and see routes drive into a jam.",
  "tags": [
   "google maps",
   "routing",
   "dijkstra",
   "a*",
   "graph",
   "traffic",
   "eta"
  ]
 },
 {
  "key": "tw",
  "id": "site-twitter-x",
  "slug": "twitter",
  "title": "Design Twitter/X: fan-out on write or on read",
  "short": "Twitter/X",
  "cat": "designs",
  "level": "Advanced",
  "mins": 6,
  "desc": "Copy each post into followers’ timelines, or merge at read time. One celebrity post floods the queue; the hybrid fixes it.",
  "tags": [
   "twitter",
   "news feed",
   "fan-out",
   "timeline",
   "celebrity problem",
   "hybrid"
  ]
 },
 {
  "key": "dbx",
  "id": "site-dropbox",
  "slug": "dropbox",
  "title": "Design Dropbox: chunks, dedupe and sync",
  "short": "Dropbox",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Files as 4 MB chunks named by hash. Edit one slide and only one chunk moves; files the server already has upload instantly.",
  "tags": [
   "dropbox",
   "file sync",
   "chunking",
   "deduplication",
   "content hash",
   "delta sync"
  ]
 },
 {
  "key": "feed",
  "id": "site-news-feed-ranking",
  "slug": "news-feed-ranking",
  "title": "Design a news feed: ranking, freshness and clickbait",
  "short": "News feed ranking",
  "cat": "designs",
  "level": "Advanced",
  "mins": 6,
  "desc": "Order 60 posts by newest, most liked or ranked for you. Likes reward clickbait; affinity, freshness and a diversity pass give a feed people value.",
  "tags": [
   "news feed",
   "feed ranking",
   "facebook news feed",
   "edgerank",
   "ranking",
   "recommendation",
   "clickbait",
   "system design interview"
  ]
 },
 {
  "key": "ac",
  "id": "site-search-autocomplete",
  "slug": "search-autocomplete",
  "title": "Design search autocomplete: tries, top-K and debouncing",
  "short": "Search autocomplete",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Type into a search box backed by a trie. Stored top-5 lists answer in microseconds but miss trending queries; debouncing cuts requests by half.",
  "tags": [
   "autocomplete",
   "typeahead",
   "search suggestions",
   "trie",
   "top k",
   "debounce",
   "google search",
   "system design interview"
  ]
 },
 {
  "key": "pres",
  "id": "site-chat-presence",
  "slug": "chat-presence",
  "title": "Design chat presence: heartbeats and the online dot",
  "short": "Chat presence",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Heartbeats decide the green dot. Close a laptop and see how long friends still see online, then make a lossy network flap and cut presence fan-out.",
  "tags": [
   "presence",
   "online status",
   "heartbeat",
   "whatsapp online",
   "slack presence",
   "websocket",
   "fan-out",
   "system design interview"
  ]
 },
 {
  "key": "crawl",
  "id": "site-web-crawler",
  "slug": "web-crawler",
  "title": "Design a web crawler: frontier, politeness and traps",
  "short": "Web crawler",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Workers fetch pages and queue links. Drop the seen-set and pages repeat, drop politeness and small sites get hammered, and a calendar trap never ends.",
  "tags": [
   "web crawler",
   "crawler",
   "url frontier",
   "politeness",
   "robots.txt",
   "crawler trap",
   "bloom filter",
   "system design interview"
  ]
 },
 {
  "key": "dcache",
  "id": "site-distributed-cache",
  "slug": "distributed-cache",
  "title": "Design a distributed cache: consistent hashing and hot keys",
  "short": "Distributed cache",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Add a server: hash mod N moves 80% of keys, a consistent hash ring about 1 in N. Virtual nodes even the load; replicas spread one hot key.",
  "tags": [
   "distributed cache",
   "consistent hashing",
   "hash ring",
   "virtual nodes",
   "memcached",
   "redis cluster",
   "hot key",
   "system design interview"
  ]
 },
 {
  "key": "cart",
  "id": "site-shopping-cart",
  "slug": "shopping-cart",
  "title": "Design a shopping cart: where it lives, what checkout checks",
  "short": "Shopping cart",
  "cat": "designs",
  "level": "Beginner",
  "mins": 5,
  "desc": "Browser, cache with a TTL, or database: which carts survive a device switch or a long weekend? Then see why checkout must re-check price and stock.",
  "tags": [
   "shopping cart",
   "e-commerce",
   "redis",
   "ttl",
   "checkout",
   "session"
  ]
 },
 {
  "key": "tix",
  "id": "site-ticket-booking",
  "slug": "ticket-booking",
  "title": "Design ticket booking: two people, one seat",
  "short": "Ticket booking",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Fans race for the centre seats. No lock sells seats twice, checking at payment means refunds, and seat holds with a timer fix both.",
  "tags": [
   "ticket booking",
   "bookmyshow",
   "ticketmaster",
   "seat lock",
   "concurrency",
   "double booking",
   "ttl"
  ]
 },
 {
  "key": "logs",
  "id": "site-logging-system",
  "slug": "logging-system",
  "title": "Design a logging system: ship, buffer, index, search",
  "short": "Logging system",
  "cat": "designs",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Agents ship log lines to an indexer. Start an incident and see errors lost without a Kafka buffer, and DEBUG logs flood storage and search.",
  "tags": [
   "logging",
   "elk",
   "kafka",
   "log levels",
   "indexing",
   "observability"
  ]
 },
 {
  "key": "pg",
  "id": "site-payment-gateway",
  "slug": "payment-gateway",
  "title": "Design a payment gateway",
  "short": "Payment gateway",
  "cat": "payments",
  "level": "Intermediate",
  "mins": 7,
  "desc": "Authorise, capture, expire and refund. Watch holds run out before shipping and webhooks retry while the merchant is down.",
  "tags": [
   "payments",
   "authorization",
   "capture",
   "refund",
   "webhook",
   "razorpay",
   "stripe"
  ]
 },
 {
  "key": "wallet",
  "id": "site-digital-wallet",
  "slug": "digital-wallet",
  "title": "Design a digital wallet: ledgers and races",
  "short": "Digital wallet",
  "cat": "payments",
  "level": "Intermediate",
  "mins": 6,
  "desc": "Concurrent transfers with read-then-write create and destroy money. Locks or a double-entry ledger keep the books balanced.",
  "tags": [
   "wallet",
   "ledger",
   "double entry",
   "race condition",
   "lost update"
  ]
 },
 {
  "key": "upi",
  "id": "site-upi-payments",
  "slug": "upi-payments",
  "title": "How a UPI payment works",
  "short": "UPI payments",
  "cat": "payments",
  "level": "Beginner",
  "mins": 6,
  "desc": "Your app, NPCI and two banks. Make the shop’s bank slow or down and see pending payments, late credits and auto-reversals.",
  "tags": [
   "upi",
   "npci",
   "psp",
   "pending",
   "reversal",
   "india"
  ]
 },
 {
  "key": "recon",
  "id": "site-reconciliation",
  "slug": "reconciliation",
  "title": "Design a reconciliation system",
  "short": "Reconciliation",
  "cat": "payments",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Match our payments against the bank settlement file each day. Late settlements clear themselves; lost webhooks and fee differences are real breaks.",
  "tags": [
   "reconciliation",
   "settlement",
   "ledger",
   "payments",
   "finance"
  ]
 },
 {
  "key": "saga",
  "id": "site-saga-pattern",
  "slug": "saga-pattern",
  "title": "Sagas: one order across many services",
  "short": "Saga pattern",
  "cat": "payments",
  "level": "Advanced",
  "mins": 6,
  "desc": "Order, stock, payment and courier in four services. When a step fails, compensating actions undo the rest, newest first.",
  "tags": [
   "saga",
   "microservices",
   "compensation",
   "distributed transaction",
   "2pc"
  ]
 },
 {
  "key": "inv",
  "id": "site-inventory-holds",
  "slug": "inventory-holds",
  "title": "Flash sale: inventory holds",
  "short": "Inventory holds",
  "cat": "payments",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Ten phones, hundreds of buyers. Check-then-write oversells; holds on Buy reserve a unit and release it if the buyer abandons.",
  "tags": [
   "inventory",
   "flash sale",
   "oversell",
   "reservation",
   "ttl"
  ]
 },
 {
  "key": "offpay",
  "id": "site-offline-payments",
  "slug": "offline-payments",
  "title": "Offline payments: store and forward",
  "short": "Offline payments",
  "cat": "payments",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Shops keep taking small payments while offline and sync later. An offline limit caps the loss from customers who overspend.",
  "tags": [
   "offline",
   "store and forward",
   "upi lite",
   "sync",
   "double spend"
  ]
 },
 {
  "key": "fraud",
  "id": "site-fraud-detection",
  "slug": "fraud-detection",
  "title": "Fraud detection: rules, scores and thresholds",
  "short": "Fraud detection",
  "cat": "payments",
  "level": "Intermediate",
  "mins": 5,
  "desc": "Risk scores from simple signals. Move the block and review lines and trade fraud caught against honest customers refused.",
  "tags": [
   "fraud",
   "risk score",
   "rules",
   "false positive",
   "manual review"
  ]
 }
];
