/* Generated panel markup for the "dbint" topics (controls, stats, tips). */
window.Syslab = window.Syslab || {};
Syslab.markup = Syslab.markup || {};
Syslab.markup["lsm"] = `
  <div class="intro"><h2>B-tree vs LSM tree: how a database lays rows on disk</h2><p>Most SQL databases (Postgres, MySQL) keep data in a <b>B-tree</b>: sorted pages updated in place, so one read is one page, but every write rewrites a whole page somewhere random on disk. Write-heavy stores (Cassandra, RocksDB, ScyllaDB) use an <b>LSM tree</b>: writes go to memory, then to new sorted files written in one sequential sweep, and background <b>compaction</b> merges files level by level. Writes get cheap; a read may have to look in several levels unless <b>Bloom filters</b> rule most of them out.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="lsCanvas" aria-label="Left: a B-tree of pages with one page highlighted for each read and write. Right: an LSM tree with a memory table and five levels of sorted files; a read checks each level unless a Bloom filter skips it. A bar compares operations per second for both"></canvas>
        <div class="stats"><div class="stat"><b id="ls-bt">–</b><span>B-tree ops/s</span></div><div class="stat"><b id="ls-lsm">–</b><span>LSM ops/s</span></div><div class="stat"><b id="ls-read">–</b><span>LSM disk reads per lookup</span></div><div class="stat"><b id="ls-amp">–</b><span>LSM write amplification</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="ls-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><label for="ls-w">Share of writes in the workload</label><output id="ls-w-out"></output></div><input type="range" id="ls-w" min="0" max="100" step="5" value="50"><div class="hint">%</div></div>
        <label class="toggle">Bloom filters on LSM files<input type="checkbox" id="ls-bloom" checked></label>
        <div><div class="ctl-head"><label for="ls-lv">LSM levels</label><output id="ls-lv-out"></output></div><input type="range" id="ls-lv" min="2" max="7" step="1" value="5"><div class="hint">More data means more levels.</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>Push writes to 90%: logging, metrics, chat messages. The LSM tree pulls far ahead.</li><li>Drop writes to 5%: a product catalogue. The B-tree wins, because every read is one page.</li><li>Turn off Bloom filters. Each LSM lookup now checks every level on disk.</li><li>Write amplification: each row is rewritten once per level during compaction. SSDs wear, but the writes are sequential.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["wal"] = `
  <div class="intro"><h2>Write-ahead log: when is a commit really safe?</h2><p>Before a database changes its data files, it appends the change to a <b>write-ahead log</b> and asks the disk to <b>fsync</b> it: push it out of every cache onto stable storage. Only then does it tell you "committed". After a crash it replays the log, so nothing acknowledged is lost. The catch is speed: an fsync takes milliseconds. <b>Group commit</b> shares one fsync between many transactions; <b>async commit</b> skips the wait and risks the last moments of data.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="waCanvas" aria-label="Transactions arrive as dots on a timeline and join the log. Purple bars mark fsyncs. After a crash, commits not yet fsynced turn red as lost"></canvas>
        <div class="stats"><div class="stat"><b id="wa-tps">–</b><span>Max commits per second</span></div><div class="stat"><b id="wa-lat">–</b><span>Commit latency</span></div><div class="stat"><b id="wa-q">–</b><span>Keeping up?</span></div><div class="stat"><b id="wa-lost">–</b><span>Lost in a crash</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="wa-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="wa-crash">Pull the power cord</button></div>
        <div><div class="ctl-head"><span>When to fsync the log</span></div><div class="seg" id="wa-mode"><button data-v="every" aria-pressed="true">Every commit</button><button data-v="group" aria-pressed="false">Group commit</button><button data-v="async" aria-pressed="false">Async (every second)</button></div></div>
        <div><div class="ctl-head"><label for="wa-load">Commits per second wanted</label><output id="wa-load-out"></output></div><input type="range" id="wa-load" min="100" max="20000" step="100" value="2000"></div>
        <div><div class="ctl-head"><label for="wa-fs">fsync time</label><output id="wa-fs-out"></output></div><input type="range" id="wa-fs" min="0.5" max="10" step="0.5" value="2"><div class="hint">Fast NVMe ~0.5 ms, cloud disk 2-10 ms.</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>With <b>Every commit</b> and a 2 ms fsync, only 500 commits a second fit. Ask for 2,000 and they queue.</li><li>Switch to <b>Group commit</b>. One fsync now covers hundreds of commits, and nothing acknowledged can be lost.</li><li>Try <b>Async</b> and pull the power cord. The commits from the last second are gone, though users were told they succeeded.</li><li>Postgres has synchronous_commit = off; MySQL has innodb_flush_log_at_trx_commit = 2. Same trade.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["mvcc"] = `
  <div class="intro"><h2>MVCC: how readers and writers stop blocking each other</h2><p>A finance report reads the whole orders table for a minute while new orders keep arriving. With plain <b>locks</b>, the report holds a read lock and every new order waits, or the report sees half-updated data. <b>MVCC</b> (multi-version concurrency control, used by Postgres, MySQL InnoDB and Oracle) keeps the old version of each changed row, so the report reads a consistent snapshot while writers carry on. The cost: old versions pile up until <b>vacuum</b> cleans them away.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="mcCanvas" aria-label="A grid of table rows. During the report, changed rows show stacked old versions in grey. A timeline shows the report as a long bar and incoming writes as dots: green when they go through, red when they wait"></canvas>
        <div class="stats"><div class="stat"><b id="mc-block">–</b><span>Orders that had to wait</span></div><div class="stat"><b id="mc-wait">–</b><span>Longest wait</span></div><div class="stat"><b id="mc-dead">–</b><span>Old versions kept</span></div><div class="stat"><b id="mc-bloat">–</b><span>Table bloat after</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="mc-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div class="btns"><button class="btn" id="mc-run">Run the 60 s report</button></div>
        <div><div class="ctl-head"><span>Concurrency control</span></div><div class="seg" id="mc-mode"><button data-v="locks" aria-pressed="false">Read locks</button><button data-v="mvcc" aria-pressed="true">MVCC snapshots</button></div></div>
        <div><div class="ctl-head"><label for="mc-len">Report length</label><output id="mc-len-out"></output></div><input type="range" id="mc-len" min="5" max="300" step="5" value="60"><div class="hint">seconds</div></div>
        <div><div class="ctl-head"><label for="mc-wps">New orders per second</label><output id="mc-wps-out"></output></div><input type="range" id="mc-wps" min="10" max="2000" step="10" value="200"></div>
        <label class="toggle">Vacuum cleans old versions afterwards<input type="checkbox" id="mc-vac" checked></label>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>With <b>Read locks</b>, run the report. Every order for the next minute waits behind it.</li><li>Switch to <b>MVCC</b>. Orders flow; the report still sees the table as it was when it started.</li><li>Turn vacuum off and make the report 5 minutes long. Old versions stay behind as table bloat.</li><li>A forgotten open transaction is the classic Postgres problem: vacuum cannot remove versions it might still need.</li></ul></div>
    </div>
  </div>`;

Syslab.markup["colstore"] = `
  <div class="intro"><h2>Row store vs column store: OLTP vs analytics</h2><p>An app database (Postgres, MySQL) stores each <b>row</b> together: perfect for "load order 8812 with all its fields". An analytics database (BigQuery, ClickHouse, Redshift, Parquet files) stores each <b>column</b> together: "total revenue per month" reads only the date and amount columns, and a column of similar values compresses very well. Pick the query and watch how many bytes each layout has to read from disk.</p></div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="csCanvas" aria-label="Two grids of the same table: one laid out row by row, one column by column. Cells that must be read for the chosen query light up. Below, bars compare data read and time"></canvas>
        <div class="stats"><div class="stat"><b id="cs-row">–</b><span>Row store</span></div><div class="stat"><b id="cs-col">–</b><span>Column store</span></div><div class="stat"><b id="cs-x">–</b><span>Column store is</span></div><div class="stat"><b id="cs-mb">–</b><span>Data read (row store)</span></div></div>
      </div>
      <div class="box"><h3>What just happened</h3><ul class="events" id="cs-events"></ul></div>
    </div>
    <div class="col">
      <div class="box controls">
        <div><div class="ctl-head"><span>Query</span></div><div class="seg" id="cs-q"><button data-v="agg" aria-pressed="true">Revenue per month (all rows)</button><button data-v="point" aria-pressed="false">Load one order</button></div></div>
        <div><div class="ctl-head"><label for="cs-rows">Rows in the table</label><output id="cs-rows-out"></output></div><input type="range" id="cs-rows" min="1" max="1000" step="1" value="100"><div class="hint">million</div></div>
        <div><div class="ctl-head"><label for="cs-used">Columns the query needs</label><output id="cs-used-out"></output></div><input type="range" id="cs-used" min="1" max="20" step="1" value="2"><div class="hint">of 20</div></div>
        <div><div class="ctl-head"><label for="cs-cmp">Column compression</label><output id="cs-cmp-out"></output></div><input type="range" id="cs-cmp" min="1" max="10" step="1" value="5"><div class="hint">×</div></div>
      </div>
      <div class="box"><h3>Try this</h3><ul class="tips"><li>The revenue report needs 2 of 20 columns. The column store reads about 50× less.</li><li>Switch to <b>Load one order</b>. The row store finds it in one place; the column store visits 20 columns.</li><li>Raise the columns used to 20. The column store loses most of its edge, except compression.</li><li>That is why apps run on a row store and copy data into a column store for reporting.</li></ul></div>
    </div>
  </div>`;
