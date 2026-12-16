/* Generated catalogue data: In short text, keyed by topic key. Edit freely; no build step. */
window.Syslab = window.Syslab || {};
Syslab.INSIGHTS = {
 "3d": {
  "what": "A web backend is a chain: DNS and CDN at the edge, a load balancer, stateless app servers, then caches, queues and databases behind them.",
  "why": "Each layer takes one job off the next one, so the slow and expensive parts (the database) see as little traffic as possible.",
  "trade": "Every extra layer adds a network hop, a failure point and something to monitor, so add layers only when numbers say you need them.",
  "say": "\"I keep the app servers stateless so I can add more behind the load balancer, and I put a cache in front of the database for reads.\""
 },
 "cap": {
  "what": "Back-of-the-envelope maths turns users into requests per second, storage per year and the number of machines.",
  "why": "The numbers decide the design: 100 requests per second fits on one server, 100,000 needs sharding, caching and queues.",
  "trade": "Estimates are rough on purpose; round hard (1 day ≈ 100,000 s) and plan for peak traffic, not the average.",
  "say": "\"10 million daily users × 10 requests ÷ 100,000 seconds is about 1,000 requests per second, about 3,000 at peak.\""
 },
 "net": {
  "what": "Before any data moves, the browser does a DNS lookup, a TCP handshake and a TLS handshake, each costing round trips.",
  "why": "Round trips are limited by distance and the speed of light, so a far server is slow no matter how fast it is.",
  "trade": "CDNs and edge servers cut the distance but add cost and make fresh data harder to serve; keep-alive and HTTP/2 reuse connections.",
  "say": "\"Latency is mostly round trips times distance, so I would serve static content from a CDN close to the user.\""
 },
 "sc": {
  "what": "A load balancer spreads requests over many servers using a rule such as round robin, least connections or weighted.",
  "why": "One server has a limit; many servers behind one address give more capacity and survive a crash.",
  "trade": "Round robin ignores how busy a server is, so a slow server overloads; health checks take time to notice a dead one.",
  "say": "\"I would use least connections with health checks, so slow or dead servers stop getting traffic.\""
 },
 "be": {
  "what": "Cache-aside: read from the cache first, and on a miss read the database and store the answer with a time to live (TTL).",
  "why": "Memory answers in under a millisecond and protects the database from repeated reads of the same data.",
  "trade": "Cached data can be stale until the TTL ends, and when a hot key expires many requests can hit the database at once (stampede).",
  "say": "\"Cache-aside with a TTL, plus request coalescing or a jittered TTL so a hot key expiring does not flood the database.\""
 },
 "ev": {
  "what": "When a cache is full, an eviction policy picks what to throw out: least recently used (LRU), least frequently used (LFU), FIFO or random.",
  "why": "The cache is small, so keeping the items most likely to be asked for again decides the hit rate.",
  "trade": "LRU suits recent-heavy traffic but one big scan can flush it; LFU keeps steady favourites but is slow to forget old ones.",
  "say": "\"LRU is the default; for a few very popular keys LFU does better, and a scan-resistant policy avoids one-off reads flushing the cache.\""
 },
 "sh": {
  "what": "Sharding splits data across machines by a shard key, using ranges of the key, hash mod N, or consistent hashing on a ring.",
  "why": "One database can only hold and serve so much; sharding spreads both the data and the load.",
  "trade": "Ranges keep neighbours together but create hot ranges; hashing spreads load. Queries without the shard key must ask every shard, and one celebrity key can still overload one.",
  "say": "\"I would shard by user id with consistent hashing and virtual nodes, so adding a node moves only about 1/N of the keys; hot keys get a cache, and search by name goes to a separate index.\""
 },
 "rep": {
  "what": "Each piece of data is copied to N replicas; a write needs W of them to confirm and a read asks R of them.",
  "why": "Copies survive machine and region failures and let more machines serve reads.",
  "trade": "If W + R > N every read sees the latest write but is slower; smaller W and R are faster but reads can be stale (eventual consistency).",
  "say": "\"With N = 3, W = 2, R = 2 the read and write sets always overlap, so reads are never stale and one node can be down.\""
 },
 "q": {
  "what": "A message queue sits between producers and consumers; consumers take messages at their own pace and retry failures.",
  "why": "It absorbs traffic spikes and lets slow work happen later, so the user does not wait for it.",
  "trade": "Work becomes asynchronous, so you need retries, a dead-letter queue and idempotent consumers because a message may arrive twice.",
  "say": "\"I would put the slow work on a queue with retries and a dead-letter queue, and make the consumer idempotent.\""
 },
 "k": {
  "what": "Kafka is a log split into partitions; producers append, and each consumer group keeps its own read position (offset).",
  "why": "Many systems can read the same events independently and replay them, at very high throughput.",
  "trade": "Order is kept only inside one partition, and a group cannot have more busy consumers than there are partitions.",
  "say": "\"I key events by order id so all events for one order land in one partition and stay in order.\""
 },
 "rt": {
  "what": "Four ways to push news to a browser: short polling, long polling, server-sent events (SSE) and WebSockets.",
  "why": "Chat, live prices and notifications need updates within a second without the user refreshing.",
  "trade": "Polling is simple but wastes requests; WebSockets are fastest but keep a connection open per user, which costs memory and needs sticky routing.",
  "say": "\"WebSockets for two-way chat, SSE for one-way live updates, and long polling as the fallback.\""
 },
 "gw": {
  "what": "An API gateway is the single front door: it checks auth, applies rate limits, may cache, and routes each request to the right service.",
  "why": "Shared rules live in one place instead of being copied into every service.",
  "trade": "It is a single point of failure and an extra hop, so it must be run as several copies and kept thin.",
  "say": "\"The gateway handles auth, rate limiting and routing, so services only contain business logic.\""
 },
 "rl": {
  "what": "A rate limiter caps how many requests a client can make, answering 429 Too Many Requests above the limit.",
  "why": "It protects the service from abuse, bugs and one noisy client using up everyone’s capacity.",
  "trade": "A fixed window lets double bursts through at the edges; a token bucket allows short bursts; a sliding window is fairer but costs more memory.",
  "say": "\"A token bucket per user in Redis: a steady refill rate with a burst size, and 429 with Retry-After when empty.\""
 },
 "res": {
  "what": "Timeouts, retries with backoff and jitter, and a circuit breaker that stops calling a failing dependency for a while.",
  "why": "A slow dependency can tie up all your threads and take your service down too (cascading failure).",
  "trade": "Retries add load exactly when the dependency is struggling, so cap them; retried requests must be safe to repeat (idempotent).",
  "say": "\"Short timeouts, at most 2 retries with exponential backoff and jitter, and a circuit breaker that fails fast and serves a fallback.\""
 },
 "idem": {
  "what": "An idempotency key is a unique id the client sends with a request, so the server can recognise a retry of the same operation.",
  "why": "A timeout cannot tell a lost request from a lost reply, so clients must retry, and without a key a retried payment is charged twice.",
  "trade": "The server must store each key with its result for a while (often 24 hours) and handle two copies arriving at the same moment.",
  "say": "\"The client sends an Idempotency-Key per payment; the server saves the result under it in the same transaction and replays it for retries.\""
 },
 "lock": {
  "what": "A distributed lock lets one of many machines do something at a time, usually as a lease that expires after a set time.",
  "why": "Two workers running the same job or writing the same record at once can corrupt data or charge twice.",
  "trade": "A lease that is too short expires under a slow holder; too long and a crashed holder blocks everyone, so neither is safe on its own.",
  "say": "\"I take a lease lock with a fencing token, and the storage rejects writes with a token older than the newest it has seen.\""
 },
 "url": {
  "what": "A service that maps a short code to a long URL: one write when a link is created, then many reads and redirects.",
  "why": "Reads outnumber writes by 100 to 1 or more, so the design is about fast lookups and a code space that never runs out.",
  "trade": "Counter codes are unique but guessable; random codes hide the count but collide as the space fills; 301 saves traffic but loses analytics.",
  "say": "\"A counter (or ID ranges per server) encoded in base 62, links in a key-value store, a cache for hot codes, and 302 redirects so clicks are counted.\""
 },
 "raft": {
  "what": "Raft keeps one ordered log on several servers: one elected leader takes writes, copies them out, and commits each once a majority has it.",
  "why": "Systems like etcd, Consul and Kafka KRaft need every server to agree on the same order of changes even while some are down.",
  "trade": "Every write waits for a majority round trip, and with fewer than half + 1 servers up nothing can be written at all.",
  "say": "\"Run 2N + 1 nodes to survive N failures; the leader replicates each entry and commits it when a majority acknowledges.\""
 },
 "pool": {
  "what": "A pool keeps a fixed set of open database connections and lends one to each request, which hands it back when done.",
  "why": "New connections are slow and databases accept only a few hundred, so opening one per request wastes time and hits the limit.",
  "trade": "Too small a pool queues requests; too big a pool across many app servers overloads the database, so size it from load × query time.",
  "say": "\"Pool size ≈ requests per second × query time, plus headroom; with many app servers I put PgBouncer in front of Postgres.\""
 },
 "capt": {
  "what": "CAP says that while the network is split, a replicated system must choose between consistency (refuse) and availability (answer, maybe stale).",
  "why": "Links between data centres do fail, so every distributed database has to decide which of the two it gives up during a split.",
  "trade": "CP returns errors on the minority side; AP keeps serving but reads go stale and conflicting writes must be merged or lost.",
  "say": "\"Payments and inventory are CP, likes and feeds are AP; and when there is no partition, PACELC says the trade-off is latency vs consistency.\""
 },
 "jobs": {
  "what": "A job scheduler stores jobs with a due time; workers claim due jobs with a lease, run them, and mark them done.",
  "why": "Emails, reports, billing runs and retries must happen even when individual workers crash or restart.",
  "trade": "Short leases recover fast from crashes but re-run slow jobs; long leases are safe but leave work stuck for longer, so jobs must be idempotent.",
  "say": "\"Jobs in a table, claimed with SELECT … FOR UPDATE SKIP LOCKED and a lease the worker renews; exponential backoff and a dead-letter queue after N tries.\""
 },
 "notif": {
  "what": "A notification system turns events into messages on each user’s preferred channel: push, SMS or email, through outside providers.",
  "why": "Providers fail and slow down independently, and users stop trusting an app that spams or misses important messages.",
  "trade": "Fallbacks and retries improve delivery but cost money (SMS) and risk duplicates, so messages need ids and per-user limits.",
  "say": "\"Event → notification service (preferences, templates, per-user rate limit) → one queue per channel → workers calling FCM, an SMS gateway and an email provider, with retries.\""
 },
 "pg": {
  "what": "A payment gateway sits between a merchant and the banks: it authorises a card (a hold), captures it (the money moves), and handles refunds.",
  "why": "Splitting authorise and capture lets shops charge only when they ship, and every step must be reported to the merchant reliably.",
  "trade": "Late capture risks the hold expiring; webhooks can arrive late or twice, so merchants must be idempotent and also reconcile by API.",
  "say": "\"A payment state machine (created, authorised, captured, refunded, expired) in a durable store, idempotency keys on every call, and signed webhooks retried with backoff.\""
 },
 "wallet": {
  "what": "A wallet stores money per user and moves it between users; every transfer must take from one account exactly what it gives the other.",
  "why": "Concurrent transfers on the same account can overwrite each other, creating or destroying money unless writes are protected.",
  "trade": "Locks are simple but serialise busy accounts; an append-only double-entry ledger scales and audits well but balances must be summed or cached.",
  "say": "\"Double-entry ledger rows written in one transaction, a funds check with SELECT … FOR UPDATE on the balance row, and an idempotency key per transfer.\""
 },
 "upi": {
  "what": "UPI moves money between any two Indian bank accounts in seconds: the payer’s app sends the request to NPCI, which debits one bank and credits the other.",
  "why": "Billions of payments a month cross different apps and banks, so every step needs a clear outcome even when a bank times out.",
  "trade": "A timeout after the debit leaves money in limbo; the system marks it pending and resolves it by status checks and reversals, which can take hours.",
  "say": "\"Every request carries a unique transaction id; on timeout we mark it pending, poll the status API, and rely on NPCI reconciliation to credit or reverse.\""
 },
 "recon": {
  "what": "Reconciliation compares our records of payments with the bank’s or provider’s settlement file and lists every row that does not match.",
  "why": "Webhooks get lost, banks settle late and fees change amounts, so without a daily check money goes missing without anyone noticing.",
  "trade": "Exact id matching is simple, but real files need fee rules, partial refunds and tolerance windows, and late rows must be carried over, not flagged.",
  "say": "\"A daily job loads the settlement file, joins on the transaction id, carries T+1 rows forward, and raises tickets only for unexplained breaks.\""
 },
 "saga": {
  "what": "A saga splits one business action into local steps in different services, each with a compensating undo used if a later step fails.",
  "why": "Microservices each own a database, so there is no single transaction across them, and two-phase commit blocks and scales poorly.",
  "trade": "The system is briefly inconsistent while a saga runs, undos are not always perfect (an email cannot be unsent), and they must be idempotent.",
  "say": "\"An orchestrated saga: order service drives reserve stock, charge, book courier; on failure it runs refund, release, cancel, with each step idempotent and retried.\""
 },
 "inv": {
  "what": "Inventory reservation gives a buyer a time-limited hold on a unit when they click Buy, and turns it into a sale when they pay.",
  "why": "In a flash sale thousands of buyers race for a few units, and a naive read-then-write sells stock you do not have.",
  "trade": "Long holds lock stock behind buyers who never pay; short holds rush real buyers; the hold store must be atomic and fast (often Redis).",
  "say": "\"Reserve with an atomic DECR (or UPDATE … WHERE stock > 0) plus a hold row with a TTL; payment confirms it, expiry returns the unit.\""
 },
 "offpay": {
  "what": "Offline payments let a terminal accept a payment without reaching the server, store it securely, and forward it when the network returns.",
  "why": "Shops in places with weak networks still need to sell, and a dropped connection should not stop every sale.",
  "trade": "Without a live balance check the same money can be spent twice; small offline limits (and signed, tamper-proof records) cap the loss.",
  "say": "\"Signed offline receipts in a local queue, a low per-customer offline limit, idempotent sync on reconnect, and the merchant carries the small capped risk.\""
 },
 "fraud": {
  "what": "Fraud detection gives each payment a risk score from signals like device, velocity, amount and location, then allows, reviews or blocks it.",
  "why": "Fraud costs money and chargebacks, but blocking honest customers costs sales and trust, so the decision must be fast and tunable.",
  "trade": "No threshold is perfect: lower lines catch more fraud and refuse more honest people, and manual review in between costs staff time.",
  "say": "\"Real-time scoring with rules plus a model on features from a feature store, allow/review/block thresholds tuned on chargeback data, and step-up checks like OTP instead of hard blocks.\""
 },
 "stream": {
  "what": "A real-time analytics pipeline counts events (clicks, views, payments) in time windows as they stream in, for live dashboards and alerts.",
  "why": "Events arrive out of order and some very late, so the system must decide when a window is complete enough to publish.",
  "trade": "A watermark with more allowed lateness gives more complete counts but publishes later; late events after that are dropped or sent as corrections.",
  "say": "\"Kafka into Flink with event-time tumbling windows, a watermark of a few seconds, late data to a side output or an update, and results into a fast store like Druid or Redis for the dashboard.\""
 },
 "dep": {
  "what": "A deployment strategy is how a new version replaces the old: a few servers at a time (rolling), a second fleet switched at once (blue-green), or a few users first (canary).",
  "why": "Every release can carry a bug. The strategy sets how many users meet it, how much spare capacity you need, and how fast you can undo it.",
  "trade": "Rolling needs no spare servers but dips capacity; blue-green undoes instantly but doubles servers and exposes everyone; canary limits harm but is slower.",
  "say": "\"CI builds one image; CD ships it as a canary (1%, 10%, 50%, 100%) with automatic checks on errors and latency, auto-rollback on regression, and blue-green when everything must flip at once.\""
 },
 "cicd": {
  "what": "A CI/CD pipeline runs every commit through the same checks (lint, tests, build, deploy) so only tested code reaches production, automatically.",
  "why": "Manual releases are slow and skip steps. A pipeline makes every release repeatable, and cheap tests run first so most bugs fail fast.",
  "trade": "More test stages catch more bugs but raise lead time; runners, parallel stages and caches buy speed back for compute cost.",
  "say": "\"Trunk-based, a pipeline per commit: lint and unit tests in parallel, cached image build, integration and e2e on staging, then an automated canary to prod.\""
 },
 "dock": {
  "what": "A Docker image is a stack of read-only layers, one per Dockerfile line, cached by their inputs and shared between builds and servers.",
  "why": "Layers make builds fast and pushes small: only changed layers rebuild, upload and download, so the order of the Dockerfile matters.",
  "trade": "Copy rarely-changing files (package.json) before code to keep the cache; slim bases and multi-stage builds shrink images but drop tools.",
  "say": "\"Multi-stage build: install deps from the lockfile first for cache hits, build, then copy only the output into a slim or distroless runtime image.\""
 },
 "k8s": {
  "what": "Kubernetes runs containers as pods on a cluster of nodes; you declare how many replicas you want and controllers keep it that way.",
  "why": "Machines fail and load changes. A scheduler places pods by their CPU and memory requests, and controllers replace pods that die.",
  "trade": "Bin-packing saves nodes but one failure takes out more pods; spreading costs more but limits the blast radius. Detection adds delay.",
  "say": "\"A Deployment with resource requests, topology spread across nodes and zones, readiness probes, a PDB, and the HPA plus cluster autoscaler.\""
 },
 "asc": {
  "what": "Autoscaling adds servers when a metric like CPU is above a target and removes them when it falls, so capacity follows traffic.",
  "why": "Paying for peak capacity all day is wasteful, but too few servers drop requests. Autoscaling keeps both under control.",
  "trade": "A low CPU target leaves headroom for spikes while new servers boot, but costs more. Cooldowns stop flapping but slow scale-in.",
  "say": "\"Target tracking around 60% CPU, fast scale-out, slow scale-in with a cooldown, and warm pools or scheduled scaling for known peaks.\""
 },
 "slo": {
  "what": "An SLO is a reliability target, like 99.9% of requests succeed over 30 days. What it lets you fail (0.1%) is the error budget.",
  "why": "Alerting on every error spike wakes people for nothing; alerting on budget spend pages only when users are really being hurt.",
  "trade": "Short windows catch outages fast but are noisy; long windows catch slow leaks but late. Multiwindow burn-rate alerts combine both.",
  "say": "\"SLIs from the load balancer, a 99.9% SLO, page on 14.4x burn over 1 h and 5 min or 6x over 6 h and 30 min, ticket on slower burns.\""
 },
 "iac": {
  "what": "Infrastructure as code describes servers, networks and databases in versioned files; a tool plans the diff with reality and applies it.",
  "why": "Clicking in a console is not reviewable or repeatable. Code gives review, history and identical environments, and shows drift.",
  "trade": "Plans must be read: some changes replace resources and lose data. Shared state needs a lock, and console edits get reverted.",
  "say": "\"Terraform in git, plan on every pull request, remote state with locking, apply only from CI, scheduled drift checks, prevent_destroy on databases.\""
 },
 "oauth": {
  "what": "OAuth 2 lets an app act for a user without their password; OpenID Connect adds an ID token that says who signed in.",
  "why": "Users trust one provider with their password. The app gets a short-lived code, swaps it for tokens, and never sees credentials.",
  "trade": "More redirects and moving parts than a password form; PKCE and state are mandatory details, and token storage still matters.",
  "say": "\"Authorization code flow with PKCE for web and mobile, state against CSRF, validate the ID token, short access tokens, refresh in an httpOnly cookie.\""
 },
 "jwt": {
  "what": "A session is a random id looked up in a store per request; a JWT is a signed token any server can verify on its own.",
  "why": "Every request must prove who is calling. JWTs remove the shared lookup; sessions keep instant control over who is logged in.",
  "trade": "JWTs cannot be revoked before they expire; sessions add a store lookup and a dependency. Short JWTs plus refresh tokens meet in the middle.",
  "say": "\"Short-lived JWT access tokens (5-15 min) verified at the gateway, refresh tokens stored and revocable, a denylist only for urgent bans.\""
 },
 "tls": {
  "what": "TLS encrypts HTTP. A handshake agrees on keys and checks the server certificate before the first request can be sent.",
  "why": "Without TLS anyone on the network can read or change traffic. Certificates prove you are talking to the real server.",
  "trade": "Each handshake round trip adds latency, far worse on distant mobile users. TLS 1.3, QUIC and resumption cut it; 0-RTT can be replayed.",
  "say": "\"TLS 1.3 everywhere, terminated at the CDN edge near users, HTTP/3 where supported, session resumption, 0-RTT only for idempotent GETs.\""
 },
 "pwd": {
  "what": "Passwords are stored as slow, salted hashes (bcrypt, scrypt, Argon2), never in plain text or with fast hashes like MD5.",
  "why": "Databases leak. A slow hash with a unique salt makes each guess expensive and forces the attacker to attack every user separately.",
  "trade": "Higher work factors protect users better but cost server CPU on every login; tune it to about 100-300 ms and rehash on login.",
  "say": "\"Argon2id or bcrypt cost 12 with per-user salts, block breached and common passwords, rate-limit logins, offer 2FA and passkeys.\""
 },
 "sec": {
  "what": "Secrets rotation replaces passwords and keys regularly so a leaked one stops working, without breaking the services using it.",
  "why": "Credentials leak through logs, laptops and repos. Rotation limits how long a leak is useful, and automation removes human error.",
  "trade": "Overlapping credentials or a vault add moving parts; manual one-step rotation is simple but causes outages and is done too rarely.",
  "say": "\"Secrets in a vault, never in git; dynamic short-lived DB credentials per service; dual-credential rotation for third-party keys; alert on leaks.\""
 },
 "waf": {
  "what": "DDoS protection and a WAF filter traffic before it reaches your servers: edge networks absorb floods, rules block bad requests.",
  "why": "Floods and bots can take a site down or probe for bugs. No single origin can absorb a big attack, so defence must start at the edge.",
  "trade": "Each layer can block real users: tight rate limits hit shared IPs, challenges annoy people. Tune rules and watch false positives.",
  "say": "\"Anycast CDN in front, per-IP and per-user rate limits, WAF managed rules, bot challenges on suspicious traffic, origin reachable only from the CDN.\""
 },
 "feed": {
  "what": "A ranked feed scores each candidate post on affinity to the author, predicted quality and freshness, then re-ranks for variety.",
  "why": "Users see only the first few posts; newest-first buries good ones and raw likes reward pages that chase clicks.",
  "trade": "Better ranking needs features, models and logging; it can trap users in a bubble. Keep a fresh, diverse and explainable slice.",
  "say": "\"Candidate generation from follows, a ranking model on affinity, quality and recency, a clickbait demotion, then a diversity re-rank.\""
 },
 "ac": {
  "what": "Autocomplete stores queries in a trie and keeps the top K completions at each node, so each keystroke is one cheap read.",
  "why": "Suggestions must come back in under 100 ms for every key, for millions of people typing at once.",
  "trade": "Precomputed lists are fast but stale; rebuild them in batches and merge a small trending list. Debounce in the client.",
  "say": "\"Trie with top-K per node, sharded by prefix, CDN-cached for short prefixes, rebuilt hourly plus a live trending list, 200 ms debounce.\""
 },
 "pres": {
  "what": "Clients send a heartbeat every few seconds; the server marks a user offline after several missed beats and tells friends.",
  "why": "A closed laptop or dead phone sends no goodbye, and chat apps want the green dot to be right within seconds.",
  "trade": "Short beats detect fast but cost requests; one allowed miss causes flaps; fan-out to all friends is the real cost.",
  "say": "\"Heartbeat over the WebSocket every 30 s, offline after 2 misses, status kept in Redis with TTL, pushed only to open chats.\""
 },
 "crawl": {
  "what": "A crawler takes URLs from a frontier, fetches pages, extracts links and queues the new ones, with one queue per host.",
  "why": "Search engines and AI datasets need billions of pages, fetched without repeats and without overloading small sites.",
  "trade": "More workers help only until every host waits its turn; dedupe needs memory (Bloom filters); traps need limits.",
  "say": "\"URL frontier with per-host queues and crawl-delay, Bloom-filter seen-set, depth and per-site caps, robots.txt, content hash dedupe.\""
 },
 "dcache": {
  "what": "A distributed cache spreads keys over servers; consistent hashing places servers and keys on a ring so changes move few keys.",
  "why": "Caches grow and shrink; with mod N one new server empties most of the cache and floods the database.",
  "trade": "Rings need virtual nodes to balance load; a single hot key still needs replicas or a local cache in front.",
  "say": "\"Consistent hashing with 100-200 virtual nodes per server, replicas for hot keys, client-side near cache for the hottest reads.\""
 },
 "mlt": {
  "what": "Metrics are aggregated numbers, logs are per-event records, traces follow one request across services.",
  "why": "Each answers a different question: is something wrong, what exactly happened, and where the time went.",
  "trade": "Metrics are cheap but coarse; logs are detailed but costly; traces are precise but sampled. Use all three, linked by ids.",
  "say": "\"Metrics for SLO alerts, structured logs with trace ids for detail, sampled traces for latency, all via OpenTelemetry.\""
 },
 "trace": {
  "what": "A trace is a tree of spans, one per unit of work, linked by a trace id and parent ids passed between services.",
  "why": "In a microservice request the slow part is hidden behind many hops; a waterfall shows it in one picture.",
  "trade": "Every service must propagate context or the trace breaks; spans cost storage, so traces are sampled.",
  "say": "\"OpenTelemetry SDKs with W3C traceparent propagation, spans to a collector, Jaeger or Tempo, critical path first.\""
 },
 "samp": {
  "what": "Head sampling keeps a random share at the start; tail sampling decides after the trace ends and keeps errors and slow ones.",
  "why": "Keeping every trace is too costly, but the traces you need most are the rare failures.",
  "trade": "Head is cheap and simple but blind to errors; tail keeps the useful traces but needs a collector buffering the window.",
  "say": "\"1-5% head sampling at the edge plus a tail-sampling collector that keeps all errors and p99-slow traces.\""
 },
 "card": {
  "what": "Cardinality is the number of distinct label combinations a metric has; each one is a stored time series.",
  "why": "Series count drives memory, query time and cost of a metrics system like Prometheus.",
  "trade": "Rich labels help slicing but must be bounded; user ids, raw paths and request ids belong in logs or traces.",
  "say": "\"Bounded labels only (method, route template, status, region), cardinality limits per metric, high-detail data in traces.\""
 },
 "bvs": {
  "what": "Batch jobs process data in scheduled chunks; stream processors update results as each event arrives.",
  "why": "Dashboards, fraud checks and alerts need numbers of different freshness, at different costs.",
  "trade": "Batch is cheap and handles late data easily but is stale; streams are fresh but always-on and must cut off late events.",
  "say": "\"Kafka into Flink for live counts with a 1-minute watermark, plus a nightly Spark batch that rewrites the day with late events.\""
 },
 "cdc": {
  "what": "Change data capture streams every insert, update and delete from the database log to other systems.",
  "why": "Search indexes, caches and warehouses must follow the main database without the app writing to all of them.",
  "trade": "CDC adds a pipeline (Debezium, Kafka) to run; polling is simpler but late and blind to deletes; dual writes drift.",
  "say": "\"Postgres logical replication into Debezium, a Kafka topic per table, a consumer upserting and deleting in Elasticsearch.\""
 },
 "lake": {
  "what": "A lake stores raw files cheaply, a warehouse stores cleaned columnar tables for fast SQL, a lakehouse adds tables to the lake.",
  "why": "Analytics and ML need lots of history; where it lives decides the bill, the query speed and what can be rebuilt.",
  "trade": "Warehouses are fast and governed but costly and lossy; lakes are cheap and complete but slow; lakehouses need table-format tooling.",
  "say": "\"Raw events in S3 as Iceberg tables, transformed with dbt, a warehouse or engine like Trino for dashboards.\""
 },
 "eo": {
  "what": "Delivery guarantees say how often a message is processed when workers crash: at most once, at least once, or effectively once.",
  "why": "Payments, emails and counters must not be lost or doubled when a worker dies mid-message.",
  "trade": "At-least-once plus idempotency is the practical path; true transactions only work inside one system like Kafka.",
  "say": "\"At-least-once consumers, commit after processing, idempotency key per order stored with a unique constraint.\""
 },
 "bf": {
  "what": "A backfill reruns a pipeline over past data, usually after a bug fix or a new column.",
  "why": "Wrong history stays wrong in every report until it is recomputed.",
  "trade": "Faster backfills load production harder; safe reruns need idempotent partition writes and checkpoints.",
  "say": "\"Backfill day partitions with overwrite, 4-8 in parallel from a read replica, checkpointed in the orchestrator, verified per day.\""
 },
 "lsm": {
  "what": "A B-tree updates sorted pages in place; an LSM tree buffers writes in memory and merges sorted files in the background.",
  "why": "The storage engine decides how fast a database writes and reads, and how much the disk wears.",
  "trade": "B-trees favour reads and steady latency; LSM trees favour writes but add compaction work and multi-level reads.",
  "say": "\"Write-heavy time series in an LSM store like Cassandra or RocksDB; read-heavy catalogue in Postgres on B-trees.\""
 },
 "wal": {
  "what": "A write-ahead log records each change and fsyncs it before the commit is acknowledged; recovery replays it.",
  "why": "It is what makes committed data survive crashes and power loss without writing every data page at once.",
  "trade": "Per-commit fsync is safe but caps throughput; group commit keeps safety; async commit risks the last moments.",
  "say": "\"Synchronous commit with group commit on fast NVMe; async only for data we can afford to lose, like metrics.\""
 },
 "mvcc": {
  "what": "MVCC keeps several versions of a row so each transaction reads a consistent snapshot without locking writers.",
  "why": "Long reads and constant writes must run together on the same tables.",
  "trade": "No reader-writer blocking, but old versions need vacuum and long transactions cause bloat.",
  "say": "\"Postgres MVCC with snapshot isolation, autovacuum tuned, alerts on long-running transactions and table bloat.\""
 },
 "colstore": {
  "what": "A row store keeps each row together; a column store keeps each column together and compresses it.",
  "why": "Apps fetch whole records; analytics scans a few columns over billions of rows.",
  "trade": "Row stores are fast for single records and updates; column stores are fast for scans but slow for point writes.",
  "say": "\"Postgres for the app, CDC into a columnar warehouse or ClickHouse for dashboards.\""
 },
 "apis": {
  "what": "REST exposes resources at URLs, GraphQL lets the client ask for exact fields, gRPC calls typed functions in binary.",
  "why": "The API style decides round trips, payload size and how easy the API is to cache, evolve and call from browsers.",
  "trade": "REST is simple and cacheable but chatty; GraphQL is flexible but risks N+1 queries; gRPC is fast but needs proxies.",
  "say": "\"Public API in REST with GET caching, GraphQL BFF for the mobile app with DataLoader, gRPC between services.\""
 },
 "tpyr": {
  "what": "Many fast unit tests, fewer integration tests and a few end-to-end tests for the main user journeys.",
  "why": "Tests are how a poorly designed system shows its flaws before users do, but only if the suite is fast and trusted.",
  "trade": "End-to-end tests are realistic but slow and flaky; unit tests are fast but miss bugs between parts.",
  "say": "\"Unit tests per module, integration tests at each boundary (DB, queue, API), a handful of end-to-end smoke tests on deploy.\""
 },
 "ltest": {
  "what": "Send many fake users at a service to find its capacity, the knee where latency jumps, and leaks under long runs.",
  "why": "Functional tests use one user; capacity and memory bugs only appear under real volume.",
  "trade": "Ramp finds the knee, spike tests sudden peaks, soak finds leaks; each needs a production-like setup to mean anything.",
  "say": "\"Load test to 2x expected peak, find the bottleneck (CPU or DB pool), soak for 24 hours before launch.\""
 },
 "chaos": {
  "what": "Inject one fault on purpose (kill, slow down, cut off) and check that a measured steady state still holds.",
  "why": "It reveals missing timeouts, retries, breakers and fallbacks before a real outage does.",
  "trade": "Real faults can hurt real users, so start with a small blast radius and a clear stop button.",
  "say": "\"Game days with fault injection: hypothesis 99.9% success, 1% blast radius, then widen once it passes.\""
 },
 "ctest": {
  "what": "Each consumer records the fields it uses; the provider build fails if a change would break any of them.",
  "why": "Services break each other through API changes that pass the provider's own tests.",
  "trade": "Contracts catch breaks early but need upkeep; mobile clients still need versioned APIs.",
  "say": "\"Add fields freely, never rename or remove; Pact contracts in CI; v2 for breaking changes, v1 until old apps are gone.\""
 },
 "tprod": {
  "what": "Check a new version with real traffic safely: feature flags, dark launches and mirrored shadow traffic.",
  "why": "Some bugs only appear with real users, data and load that no test environment has.",
  "trade": "Flags expose a few users; shadows expose none but double load and must stub every side effect.",
  "say": "\"Ship dark, shadow-compare responses, then a flag at 1%, 10%, 100% with a kill switch and error-rate alerts.\""
 },
 "llm": {
  "what": "An LLM reads text as tokens, sees only its context window, and picks each next token from a probability list.",
  "why": "Tokens decide cost and limits, the window decides what the model remembers, temperature decides how creative it is.",
  "trade": "Low temperature is repeatable but dull; high temperature gives variety but more nonsense. Longer context costs more.",
  "say": "\"Count tokens for cost and limits, keep prompts inside the window, use temperature near 0 for facts and code.\""
 },
 "vsrch": {
  "what": "Turn text into vectors so similar meanings sit close, then find the nearest vectors to a question vector.",
  "why": "Keyword search misses synonyms; semantic search finds \"forgot my login\" for \"reset password\".",
  "trade": "Exact search is perfect but slow at scale; ANN indexes (IVF, HNSW) are fast but can miss some neighbours.",
  "say": "\"Embed documents, store them in an ANN index, tune nprobe or ef for recall versus latency, measure recall@k.\""
 },
 "rag": {
  "what": "Retrieve the most relevant chunks of your documents and put them in the prompt so the model answers from them.",
  "why": "Models do not know your private or recent data and invent answers when asked about it.",
  "trade": "Small chunks split facts, big ones dilute them; more chunks raise recall but also cost, latency and lost facts.",
  "say": "\"Chunk around 300 tokens with overlap, retrieve top 4-5, re-index on change, and tell the model to cite or say I do not know.\""
 },
 "llmsv": {
  "what": "Run an LLM on GPUs: weights plus a KV cache per request in memory, requests batched, answers streamed.",
  "why": "GPUs are scarce and costly; batching and memory decide how many users one GPU can serve.",
  "trade": "Bigger batches raise throughput but slow each token and need KV memory; long contexts cut how many fit.",
  "say": "\"Continuous batching, a KV cache sized for the context, stream tokens, autoscale on queue depth and time to first token.\""
 },
 "aicost": {
  "what": "Price an AI feature by input and output tokens and keep it inside the provider tokens-per-minute limit.",
  "why": "Token costs grow with users and prompt size, and one runaway client can blow the budget or the limit.",
  "trade": "Caching and small models cut cost but can lower quality; quotas protect the bill but can annoy heavy users.",
  "say": "\"Per-user quotas, cache repeated answers, route easy requests to a small model, queue and retry 429s with backoff.\""
 },
 "agent": {
  "what": "An LLM in a loop that plans a step, calls a tool, reads the result and repeats until the goal is done.",
  "why": "Agents can do real multi-step work, but per-step errors multiply and the growing history costs tokens.",
  "trade": "More steps and autonomy do more work but fail more often; retries and checks raise success and cost.",
  "say": "\"Keep tasks short, retry failed tool calls, self-check results, cap the steps and trim history to control cost.\""
 },
 "semc": {
  "what": "Embed each question and reuse a cached answer when a past question is similar above a threshold.",
  "why": "Users ask the same thing in many words; reuse skips the model call, saving cost and seconds.",
  "trade": "A loose threshold hits more but serves wrong answers to look-alike questions; strict is safe but hits less.",
  "say": "\"Semantic cache with a strict threshold around 0.95, no caching of user-specific answers, and log near misses.\""
 },
 "guard": {
  "what": "Layered defences so text the model reads cannot make it leak data or take harmful actions.",
  "why": "Models cannot reliably tell instructions from data, so any web page or email can carry an attack.",
  "trade": "More layers block more attacks but add delay, false blocks and human waits.",
  "say": "\"Assume injection will succeed: least-privilege tools, data marking, output checks, human approval for risky actions.\""
 },
 "evals": {
  "what": "A fixed set of real questions with good answers, graded automatically on every prompt or model change.",
  "why": "Prompt and model changes can silently make answers worse; free text has no simple unit test.",
  "trade": "Bigger sets catch smaller drops but cost more; LLM judges are cheap but noisier than humans.",
  "say": "\"Hundreds to thousands of cases, LLM judge calibrated against human grades, run in CI and block on regressions.\""
 },
 "ftune": {
  "what": "Choose between better prompts, retrieval of your documents, or training the model further on examples.",
  "why": "Each fixes a different gap: RAG adds changing facts, fine-tuning adds a fixed style or format.",
  "trade": "Prompting is free but limited; RAG needs an index; fine-tuning needs data, retraining and freezes facts.",
  "say": "\"Prompt first, RAG for knowledge that changes, fine-tune only for behaviour and format with thousands of examples.\""
 },
 "pagin": {
  "what": "Offset pagination skips N rows with LIMIT/OFFSET; cursor pagination continues after the last id seen.",
  "why": "Any list that can grow (feeds, orders, search results) must be returned a page at a time.",
  "trade": "Offset allows page jumps but slows down deep and repeats or skips items on change; cursors are fast and exact.",
  "say": "\"Cursor-based with an opaque next_cursor encoding (created_at, id); offset only for small admin tables.\""
 },
 "hcache": {
  "what": "Cache-Control and ETag headers tell browsers and proxies how long to reuse a response and how to revalidate it.",
  "why": "Repeat visits should not download unchanged files; the cheapest request is the one never sent.",
  "trade": "max-age skips requests but can show stale content; no-cache plus ETag is always fresh but costs a round trip.",
  "say": "\"Fingerprinted assets with max-age one year and immutable; HTML and API GETs with no-cache plus ETag.\""
 },
 "hooks": {
  "what": "Webhooks are HTTP callbacks a provider sends to your server when an event happens, retried until acknowledged.",
  "why": "Payments, shipping and Git events must reach your system without you polling the provider all day.",
  "trade": "Retries prevent loss but cause duplicates and recovery spikes, so receivers must dedupe, verify and answer fast.",
  "say": "\"Verify the HMAC, store the event id, return 200 at once and process from a queue; reconcile via the list API.\""
 },
 "geo": {
  "what": "GeoDNS returns a nearby region IP per user; anycast announces one IP from every region and lets BGP route.",
  "why": "Global users need low latency, and a failed region must not strand the users who were sent to it.",
  "trade": "GeoDNS is easy but failover waits for TTLs and sticky resolvers; anycast fails over fast but needs your own network.",
  "say": "\"Anycast edge (CDN) in front, latency-based DNS to regions behind it, health checks with 60 s TTLs.\""
 },
 "cdn": {
  "what": "A CDN caches responses at edge servers near users for a TTL, so most requests never reach the origin.",
  "why": "It cuts latency and origin load for static assets, images, and cacheable pages and APIs.",
  "trade": "Long TTLs mean high hit ratios but stale content unless you purge; bad cache keys silently kill hit rates.",
  "say": "\"Assets fingerprinted with a 1-year TTL, HTML 60 s with stale-while-revalidate, purge on deploy.\""
 },
 "evsrc": {
  "what": "Event sourcing stores every change as an event; CQRS builds separate read models from that event stream.",
  "why": "You get full history, audit, and the ability to rebuild or add views by replaying events.",
  "trade": "More moving parts: read models lag behind writes, events need versioning, long streams need snapshots.",
  "say": "\"Ledger as an event log with snapshots; balance and statement views as projections we can rebuild.\""
 },
 "outbox": {
  "what": "The outbox writes an event row in the same DB transaction as the business change; a relay publishes it.",
  "why": "Services must update their DB and tell others, without losing or inventing events on crashes.",
  "trade": "No lost events, but at-least-once delivery means duplicates, so consumers must be idempotent.",
  "say": "\"Orders write to an outbox table; Debezium streams it to Kafka; consumers dedupe by event id.\""
 },
 "gossip": {
  "what": "Gossip spreads membership and failure news by each node telling a few random peers every round.",
  "why": "Large clusters need to agree on who is alive without a central monitor or n-squared heartbeats.",
  "trade": "Scales well and has no single point of failure, but news takes a few rounds; timeouts trade speed for false alarms.",
  "say": "\"Gossip-based membership like Cassandra, with a phi accrual detector instead of a fixed timeout.\""
 },
 "crdt": {
  "what": "CRDTs are data types whose replicas always merge to the same result, whatever order updates arrive in.",
  "why": "Multi-region or offline-first apps accept writes on both sides of a network split.",
  "trade": "LWW is simple but loses data; vector clocks detect conflicts but need merge code; CRDTs cost extra metadata.",
  "say": "\"Likes as a per-region CRDT counter; cart as an observed-remove set; never last-write-wins for money.\""
 },
 "fover": {
  "what": "Multi-region failover moves traffic and the primary database to another region when a whole region fails.",
  "why": "Regions do go down (power, network, bad deploys), and one region cannot promise high availability on its own.",
  "trade": "Async loses the last writes (RPO above 0), sync adds a cross-region round trip; fast checks and low DNS TTLs cut downtime (RTO) but risk false failovers.",
  "say": "\"Active-passive, health checks with a quorum to avoid split brain, automatic replica promotion, low-TTL DNS or a global load balancer, and RTO/RPO targets that pick async or sync.\""
 },
 "chat": {
  "what": "A chat app like WhatsApp stores each message on a server, pushes it to the receiver, and turns acks into sent, delivered and read ticks.",
  "why": "Phones go offline and networks drop packets, yet every message must arrive exactly once and in order.",
  "trade": "Keeping an inbox per user costs storage until delivery; retries make sends reliable but need message ids so they are not duplicated.",
  "say": "\"Persistent WebSocket per device, messages written to the receiver’s inbox with a client message id, push or queue until online, and delivered/read acks back to the sender.\""
 },
 "insta": {
  "what": "Instagram stores each upload once in object storage, makes resized copies, and serves them to phones through a CDN with edges in every region.",
  "why": "Photos are most of the bytes in a feed and a few posts get huge view counts, so serving them from one place would be slow and costly.",
  "trade": "Bigger edge caches raise the hit rate but cost money; very new or rare photos still miss and go to the origin.",
  "say": "\"Upload to S3 via a pre-signed URL, async resize workers make several sizes, CDN in front with long cache headers, and the feed API returns only URLs.\""
 },
 "yt": {
  "what": "YouTube stores the raw upload, splits it into segments, transcodes each into several qualities on a worker pool, then publishes playlists for streaming.",
  "why": "Transcoding is the heaviest step and every viewer needs a quality that fits their screen and network.",
  "trade": "More workers cut waiting but cost money while idle; publishing low quality first is fast, but early viewers see a blurry picture.",
  "say": "\"Resumable upload to object storage, a queue of per-segment transcode jobs on autoscaled workers, HLS/DASH renditions to the CDN, and a status service that flips the video live.\""
 },
 "abr": {
  "what": "Adaptive bitrate streaming stores each film in several qualities cut into short segments, and the player picks one per segment as it goes.",
  "why": "Viewers have very different and changing connections, and stalls make people stop watching far more than a softer picture.",
  "trade": "Higher quality looks better but risks stalls; switching often keeps playback smooth but the picture visibly jumps.",
  "say": "\"HLS/DASH manifests with a bitrate ladder per title, segments on a CDN (Netflix Open Connect), and a hybrid ABR on throughput and buffer level.\""
 },
 "uber": {
  "what": "Uber keeps every driver’s latest location in a geospatial index and, for each ride request, searches nearby cells for the closest free driver.",
  "why": "Millions of location updates and requests arrive every minute, and a rider expects a match in seconds.",
  "trade": "Frequent location updates give accurate matches but cost writes; small cells mean fewer checks but more misses at cell edges.",
  "say": "\"Drivers send GPS every few seconds to a location service holding an in-memory H3/geohash index (Redis GEO), matching searches k-rings around the rider, then ranks by ETA.\""
 },
 "maps": {
  "what": "A maps service stores roads as a weighted graph and answers route requests with shortest-path search, using live speeds as the weights.",
  "why": "Billions of route requests must return in milliseconds and stay accurate while traffic changes.",
  "trade": "Precomputing shortcuts (contraction hierarchies) makes queries fast but must be rebuilt as traffic changes; live data needs a big stream of phone speeds.",
  "say": "\"Road graph partitioned into tiles, contraction hierarchies or A* for queries, live speeds from phones streamed in to update edge weights, and ETA models on top.\""
 },
 "tw": {
  "what": "A home timeline is built either by copying each post into every follower’s cached feed (fan-out on write) or by merging followed accounts at read time.",
  "why": "Reads vastly outnumber posts and must be instant, but follower counts range from a few to tens of millions.",
  "trade": "Fan-out on write gives fast reads but huge write bursts for celebrities; fan-out on read is cheap to post but slow to read.",
  "say": "\"Hybrid: fan out on write into Redis timelines for normal users, merge celebrity posts at read time, and only keep timelines for recently active users.\""
 },
 "dbx": {
  "what": "Dropbox splits files into chunks named by their content hash, uploads only chunks the server lacks, and keeps a list of chunk hashes per file version.",
  "why": "People edit big files a little at a time on many devices, and many users store identical files.",
  "trade": "Smaller chunks find more duplicates and send less on edits, but mean more hashes, metadata and requests.",
  "say": "\"Client chunks and hashes files, asks the metadata service which hashes are missing, uploads those to block storage (S3), commits the new version, and other devices get notified to fetch the diff.\""
 },
 "cart": {
  "what": "A cart service keeps each shopper’s items between visits, and checkout turns the cart into an order after checking current price and stock.",
  "why": "Shoppers switch devices and come back days later, while prices and stock keep changing.",
  "trade": "A cache is fast but forgets old carts; a database keeps them but costs a little latency; trusting the cart risks wrong prices and overselling.",
  "say": "\"Cart keyed by user id in Redis, written through to a database, guest cart merged on login, and checkout re-validates price and reserves stock before payment.\""
 },
 "tix": {
  "what": "A booking system lets many people race for specific seats, holding a chosen seat for a short time while the buyer pays.",
  "why": "Popular shows get thousands of clicks on the same seats in seconds, and selling one seat twice is unacceptable.",
  "trade": "Short holds free seats fast but cut off slow payers; long holds are kind to payers but block seats of people who left.",
  "say": "\"Seat hold as an atomic conditional write (Redis SET NX EX or UPDATE … WHERE status=free) with a TTL, payment within the hold, then a final conditional book; a queue in front for huge on-sales.\""
 },
 "logs": {
  "what": "A logging system collects log lines from every service through agents, buffers them, indexes them and lets engineers search them.",
  "why": "When something breaks, logs are how you find out why, and they are needed most during the incident that floods them.",
  "trade": "Shipping more levels and fields helps debugging but multiplies cost and lag; a buffer prevents loss but adds a moving part.",
  "say": "\"Agents (Fluent Bit) to Kafka, consumers into Elasticsearch/OpenSearch or Loki, INFO and up by default, sampling for noisy logs, hot/warm/cold retention.\""
 },
 "disc": {
  "what": "Service discovery keeps a live list of which instances of each service are up, from registrations and heartbeats, so clients know where to send requests.",
  "why": "Instances come and go with deploys, autoscaling and crashes, and hard-coded addresses break immediately.",
  "trade": "Short TTLs and caches notice failures fast but cost registry load and risk flapping; long ones are cheap but route to dead instances.",
  "say": "\"Instances register in Consul/etcd (or Kubernetes endpoints) with health checks, clients watch for changes or cache briefly, and retry another instance on failure.\""
 },
 "sqln": {
  "what": "SQL databases keep related tables with joins and transactions on a primary; NoSQL stores spread keys or documents across many nodes.",
  "why": "The choice decides how far you can scale writes and how much consistency your code has to build itself.",
  "trade": "SQL gives joins, transactions and fresh reads but a write ceiling per primary; NoSQL scales out but pushes joins and atomicity into the app.",
  "say": "\"Postgres for orders, payments and anything relational; DynamoDB, Cassandra or Redis for high-volume key access like sessions, carts and feeds.\""
 },
 "qplan": {
  "what": "Query optimization means checking the execution plan (EXPLAIN) a database picks and adding the index that lets it read the fewest rows.",
  "why": "The same query can take 25 seconds or a fraction of a millisecond depending on whether an index matches it.",
  "trade": "Each index speeds its queries but slows every write and takes space, so index for real query patterns, not every column.",
  "say": "\"Run EXPLAIN ANALYZE, look for Seq Scans and Sorts on big tables, add a composite index with equality columns first and the ORDER BY column last.\""
 },
 "es": {
  "what": "Elasticsearch analyses text into terms and keeps an inverted index from each term to the documents that contain it, then ranks matches by relevance.",
  "why": "Users type loose words, plurals and typos, and a database LIKE scan is both slow and too literal for that.",
  "trade": "Search is fast and forgiving, but the index is a second copy that lags the database and must be kept in sync.",
  "say": "\"Primary data in Postgres, change events through Kafka into Elasticsearch, analyzers per language, BM25 ranking, and the app queries the search cluster for search boxes only.\""
 },
 "dlock": {
  "what": "A deadlock is two or more transactions each holding a lock the other needs; the database detects the cycle and aborts one of them.",
  "why": "Busy tables with transfers, inventory or counters hit it under load, and every abort means a retry and extra latency.",
  "trade": "Fast detection frees rows quickly but costs checking; strict lock ordering or shorter transactions avoid deadlocks but take discipline in code.",
  "say": "\"Lock rows in a consistent order (SELECT … FOR UPDATE ORDER BY id), keep transactions short, and retry on deadlock errors with a small backoff.\""
 },
 "txn": {
  "what": "A transaction groups several database changes so they commit together or not at all, and a commit is kept even if the server crashes right after.",
  "why": "Money, stock and orders span several rows, and a crash between updates must never leave them half-done.",
  "trade": "Waiting for the log to reach disk on every commit costs a few milliseconds; async commit is faster but can lose the last acknowledged writes.",
  "say": "\"BEGIN; debit; credit; COMMIT with the WAL fsynced before OK (synchronous_commit on), idempotent retries, and replicas only for reads that can lag.\""
 }
};
