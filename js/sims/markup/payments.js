/* Generated panel markup for the "payments" topics (controls, stats, tips). */
window.Syslab = window.Syslab || {};
Syslab.markup = Syslab.markup || {};
Syslab.markup["pg"] = `
  <div class="intro">
    <h2>Design a payment gateway</h2>
    <p>A card payment happens in two steps. Authorise: the bank checks the card and holds the money. Capture: the money actually moves, usually when the order ships. Holds expire if nobody captures them. The merchant hears about every step through webhooks, which must survive the merchant being down.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="pgCanvas" aria-label="Live diagram of payments moving through authorised, captured, expired and refunded states"></canvas>
        <div class="stats">
          <div class="stat"><b id="pg-cap">–</b><span>Captured</span></div>
          <div class="stat"><b id="pg-held">–</b><span>On hold now</span></div>
          <div class="stat"><b id="pg-exp">–</b><span>Holds expired</span></div>
          <div class="stat"><b id="pg-hooks">–</b><span>Webhooks waiting</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><label for="pg-capafter">Capture after</label><output id="pg-capafter-out"></output></div>
          <input type="range" id="pg-capafter" min="0" max="10" step="0.5" value="2">
          <div class="hint">0 = capture at once (digital goods); later = capture when the order ships</div>
        </div>
        <div>
          <div class="ctl-head"><label for="pg-ttl">Hold expires after</label><output id="pg-ttl-out"></output></div>
          <input type="range" id="pg-ttl" min="1" max="10" step="0.5" value="6">
          <div class="hint">Real banks hold for about 7 days; here seconds stand in for days</div>
        </div>
        <div>
          <div class="ctl-head"><label for="pg-dec">Bank declines</label><output id="pg-dec-out"></output></div>
          <input type="range" id="pg-dec" min="0" max="50" step="5" value="10">
        </div>
        <div>
          <div class="ctl-head"><span>Merchant webhook endpoint</span></div>
          <div class="seg" id="pg-merchant">
            <button data-v="up" aria-pressed="true">Up</button>
            <button data-v="down" aria-pressed="false">Down</button>
          </div>
        </div>
        <div><div class="btns"><button class="btn small" type="button" id="pg-refund">Refund the latest captured payment</button></div></div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Set <b>capture after</b> longer than <b>hold expires after</b>. Every hold runs out before shipping, and the merchant never gets paid.</li>
          <li>Take the merchant endpoint <b>Down</b> for a while. Webhooks pile up and retry with growing gaps; bring it back and they all arrive.</li>
          <li>Refund a payment. Only captured money can be refunded; an expired hold just disappears from the customer's statement.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["wallet"] = `
  <div class="intro">
    <h2>Design a digital wallet: ledgers and races</h2>
    <p>Six wallets start with ₹1,000 each, so the total must always be ₹6,000: transfers move money, they never create it. Each transfer reads two balances, checks them, then writes. When two transfers touch the same wallet at once, the naive way loses updates and the total drifts.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="wlCanvas" aria-label="Live diagram of wallet balances and transfers, with the total money in the system"></canvas>
        <div class="stats">
          <div class="stat"><b id="wl-total">–</b><span>Total money (should be ₹6,000)</span></div>
          <div class="stat"><b id="wl-drift">–</b><span>Created or lost</span></div>
          <div class="stat"><b id="wl-done">–</b><span>Transfers done</span></div>
          <div class="stat"><b id="wl-fail">–</b><span>Refused: not enough money</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>How transfers are written</span></div>
          <div class="seg" id="wl-mode">
            <button data-v="none" aria-pressed="true">Read, then write</button>
            <button data-v="lock" aria-pressed="false">Lock both wallets</button>
            <button data-v="ledger" aria-pressed="false">Double-entry ledger</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="wl-rate">Transfers per second</label><output id="wl-rate-out"></output></div>
          <input type="range" id="wl-rate" min="1" max="20" step="1" value="8">
        </div>
        <div>
          <div class="ctl-head"><label for="wl-lat">Time between read and write</label><output id="wl-lat-out"></output></div>
          <input type="range" id="wl-lat" min="0.05" max="1" step="0.05" value="0.3">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>With <b>Read, then write</b>, watch the total. Two transfers read the same balance, and the second write wipes out the first: money is created or destroyed.</li>
          <li><b>Lock both wallets</b>: the total stays at ₹6,000, but transfers on a busy wallet wait in line (always lock in the same order to avoid deadlocks).</li>
          <li><b>Double-entry ledger</b>: every transfer appends a debit and a matching credit. Nothing is overwritten, balances are sums, and the books always balance.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["upi"] = `
  <div class="intro">
    <h2>How a UPI payment works</h2>
    <p>You pay ₹200 from your app. Your app (the PSP) sends it to the NPCI switch. NPCI asks your bank to debit you, then the shop's bank to credit them, then tells both apps. Most payments finish in a second. The interesting part is what happens when a bank is slow or down after your money has already left.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="upCanvas" aria-label="Live diagram of UPI payments travelling between the payer app, NPCI and the two banks"></canvas>
        <div class="stats">
          <div class="stat"><b id="up-ok">–</b><span>Successful</span></div>
          <div class="stat"><b id="up-pend">–</b><span>Pending now</span></div>
          <div class="stat"><b id="up-rev">–</b><span>Reversed to payer</span></div>
          <div class="stat"><b id="up-dec">–</b><span>Declined</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Payer's bank (debit)</span></div>
          <div class="seg" id="up-rem">
            <button data-v="up" aria-pressed="true">Up</button>
            <button data-v="down" aria-pressed="false">Down</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><span>Shop's bank (credit)</span></div>
          <div class="seg" id="up-ben">
            <button data-v="up" aria-pressed="true">Up</button>
            <button data-v="slow" aria-pressed="false">Slow</button>
            <button data-v="down" aria-pressed="false">Down</button>
          </div>
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Take the <b>payer's bank down</b>. Payments are declined at once and no money moves: the safe kind of failure.</li>
          <li>Make the <b>shop's bank slow</b>. Your money is debited, but the credit answer misses the 2 s timeout, so you see "pending". A moment later it completes.</li>
          <li>Take the <b>shop's bank down</b>. Debited payments stay pending, then NPCI reverses them and the money returns to the payer. In real life this can take until the next day.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["recon"] = `
  <div class="intro">
    <h2>Design a reconciliation system</h2>
    <p>Every night, the payment team compares two lists: the payments in our own database, and the bank's settlement file for the same day. Each payment should appear in both with the same amount. Anything else is a break that someone must explain before the books are closed.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="rcCanvas" aria-label="Live diagram matching our payment records against the bank settlement file, row by row"></canvas>
        <div class="stats">
          <div class="stat"><b id="rc-ok">–</b><span>Matched</span></div>
          <div class="stat"><b id="rc-bank">–</b><span>Not in bank file yet</span></div>
          <div class="stat"><b id="rc-ours">–</b><span>Missing from our records</span></div>
          <div class="stat"><b id="rc-amt">–</b><span>Amount differs</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><label for="rc-lost">Webhooks we never received</label><output id="rc-lost-out"></output></div>
          <input type="range" id="rc-lost" min="0" max="30" step="5" value="10">
        </div>
        <div>
          <div class="ctl-head"><label for="rc-late">Bank settles a day late</label><output id="rc-late-out"></output></div>
          <input type="range" id="rc-late" min="0" max="40" step="5" value="15">
        </div>
        <div>
          <div class="ctl-head"><label for="rc-amtr">Amount differs (fees, partial refunds)</label><output id="rc-amtr-out"></output></div>
          <input type="range" id="rc-amtr" min="0" max="30" step="5" value="5">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Watch a payment the bank settles <b>late</b>: today it is "not in bank file yet" (amber). Tomorrow it is carried over and matches, so no one needs to act.</li>
          <li>Raise <b>webhooks we never received</b>. The bank paid us, but we have no record: a real break. The fix is to fetch the payment from the provider's API and add it.</li>
          <li><b>Amount differs</b> usually means fees or a partial refund. Reconciliation needs the fee rules, not just ids.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["saga"] = `
  <div class="intro">
    <h2>Sagas: one order across many services</h2>
    <p>Placing an order touches four services, each with its own database: orders, inventory, payments and shipping. There is no single transaction that covers them all. A saga runs the steps one by one, and if one fails it runs an undo for each step that already succeeded.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="sgCanvas" aria-label="Live diagram of a saga running steps across services and compensating after a failure"></canvas>
        <div class="stats">
          <div class="stat"><b id="sg-ok">–</b><span>Orders completed</span></div>
          <div class="stat"><b id="sg-undo">–</b><span>Rolled back cleanly</span></div>
          <div class="stat"><b id="sg-bad">–</b><span>Left half-done</span></div>
          <div class="stat"><b id="sg-money">–</b><span>Charged with no order</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Compensating actions (undo)</span></div>
          <div class="seg" id="sg-comp">
            <button data-v="on" aria-pressed="true">On</button>
            <button data-v="off" aria-pressed="false">Off</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="sg-pay">Card declined</label><output id="sg-pay-out"></output></div>
          <input type="range" id="sg-pay" min="0" max="50" step="5" value="15">
        </div>
        <div>
          <div class="ctl-head"><label for="sg-ship">No courier available</label><output id="sg-ship-out"></output></div>
          <input type="range" id="sg-ship" min="0" max="50" step="5" value="15">
        </div>
        <div>
          <div class="ctl-head"><label for="sg-stock">Out of stock</label><output id="sg-stock-out"></output></div>
          <input type="range" id="sg-stock" min="0" max="50" step="5" value="10">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Watch an order fail at <b>Book courier</b>. The saga refunds the card, releases the stock and cancels the order, newest first.</li>
          <li>Turn compensation <b>Off</b>. Failed orders leave reserved stock and charged cards behind: customers paid for nothing.</li>
          <li>Notice there is no moment when everything is locked. Each step commits on its own; the saga only promises to end consistent.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["inv"] = `
  <div class="intro">
    <h2>Flash sale: inventory holds</h2>
    <p>Ten phones go on sale and hundreds of people click Buy in the same second. Each unit must be sold exactly once. The naive way oversells. Reserving a unit with a time-limited hold the moment someone clicks Buy keeps the count right and tells late buyers "sold out" before they type their card number.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="ivCanvas" aria-label="Live diagram of ten units of stock being held, sold, released or oversold"></canvas>
        <div class="stats">
          <div class="stat"><b id="iv-sold">–</b><span>Sold</span></div>
          <div class="stat"><b id="iv-over">–</b><span>Oversold</span></div>
          <div class="stat"><b id="iv-out">–</b><span>Told "sold out"</span></div>
          <div class="stat"><b id="iv-exp">–</b><span>Holds released</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>How stock is taken</span></div>
          <div class="seg" id="iv-mode">
            <button data-v="naive" aria-pressed="false">Check, then write</button>
            <button data-v="atomic" aria-pressed="false">Atomic at checkout</button>
            <button data-v="hold" aria-pressed="true">Hold on Buy</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="iv-ttl">Hold length</label><output id="iv-ttl-out"></output></div>
          <input type="range" id="iv-ttl" min="1" max="10" step="0.5" value="4">
          <div class="hint">Seconds stand in for minutes</div>
        </div>
        <div>
          <div class="ctl-head"><label for="iv-ab">Buyers who abandon checkout</label><output id="iv-ab-out"></output></div>
          <input type="range" id="iv-ab" min="0" max="80" step="10" value="30">
        </div>
        <div>
          <div class="ctl-head"><label for="iv-rate">Buyers per second</label><output id="iv-rate-out"></output></div>
          <input type="range" id="iv-rate" min="2" max="30" step="2" value="10">
        </div>
        <div><div class="btns"><button class="btn small" type="button" id="iv-new">Start a new sale</button></div></div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li><b>Check, then write</b>: many buyers read "stock 10" at the same moment and each writes 9. Red units are phones you sold but do not have.</li>
          <li><b>Atomic at checkout</b> never oversells, but buyers fill in their card first and only then hear it is gone.</li>
          <li><b>Hold on Buy</b>: amber units are reserved. If a buyer abandons, the hold expires and the unit goes back on sale. Shorter holds resell faster but rush real buyers.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["offpay"] = `
  <div class="intro">
    <h2>Offline payments: store and forward</h2>
    <p>A shop's network goes down, but customers still want to pay. The terminal can accept small payments offline, store them, and send them to the bank when the network is back. The risk: a customer can spend the same money at several shops while none of them can check the balance.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="ofCanvas" aria-label="Live diagram of shop terminals storing payments offline and syncing them to the server"></canvas>
        <div class="stats">
          <div class="stat"><b id="of-off">–</b><span>Taken offline</span></div>
          <div class="stat"><b id="of-wait">–</b><span>Stored, not yet sent</span></div>
          <div class="stat"><b id="of-lost">–</b><span>Rejected after sync (shop's loss)</span></div>
          <div class="stat"><b id="of-dec">–</b><span>Declined</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><span>Network</span></div>
          <div class="seg" id="of-net">
            <button data-v="up" aria-pressed="true">Online</button>
            <button data-v="down" aria-pressed="false">Offline</button>
          </div>
        </div>
        <div>
          <div class="ctl-head"><label for="of-limit">Offline limit per customer, per shop</label><output id="of-limit-out"></output></div>
          <input type="range" id="of-limit" min="0" max="500" step="50" value="200">
          <div class="hint">₹0 = refuse all offline payments</div>
        </div>
        <div>
          <div class="ctl-head"><label for="of-rate">Payments per second</label><output id="of-rate-out"></output></div>
          <input type="range" id="of-rate" min="1" max="8" step="1" value="3">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Go <b>Offline</b> for a while. Payments are stored at each shop (amber) instead of reaching the server.</li>
          <li>Go back <b>Online</b>. Stored payments are sent; any that a customer could not afford are rejected, and the shop has already handed over the goods.</li>
          <li>Raise the <b>offline limit</b> and repeat: more sales during the outage, but bigger losses. Set it to ₹0 and nothing is lost, but nothing is sold either.</li>
        </ul>
      </div>
    </div>
  </div>`;

Syslab.markup["fraud"] = `
  <div class="intro">
    <h2>Fraud detection: rules, scores and thresholds</h2>
    <p>Every payment gets a risk score from simple signals: a new device, many payments in a few minutes, an unusually large amount, a card from another country. High scores are blocked, middling ones go to a person for review. Wherever you put the line, you trade fraud caught against honest customers refused.</p>
  </div>
  <div class="panel">
    <div class="col">
      <div class="stage">
        <canvas id="frCanvas" aria-label="Histogram of risk scores for honest and fraudulent payments, with block and review thresholds"></canvas>
        <div class="stats">
          <div class="stat"><b id="fr-caught">–</b><span>Fraud blocked or reviewed</span></div>
          <div class="stat"><b id="fr-lost">–</b><span>Fraud let through (₹)</span></div>
          <div class="stat"><b id="fr-good">–</b><span>Honest customers blocked</span></div>
          <div class="stat"><b id="fr-rev">–</b><span>Sent to manual review</span></div>
        </div>
      </div>
    </div>
    <div class="col">
      <div class="box controls">
        <div>
          <div class="ctl-head"><label for="fr-block">Block at score</label><output id="fr-block-out"></output></div>
          <input type="range" id="fr-block" min="10" max="100" step="5" value="55">
        </div>
        <div>
          <div class="ctl-head"><label for="fr-review">Review from score</label><output id="fr-review-out"></output></div>
          <input type="range" id="fr-review" min="0" max="100" step="5" value="35">
          <div class="hint">Payments between review and block wait for a person</div>
        </div>
        <div>
          <div class="ctl-head"><label for="fr-rate">Share of payments that are fraud</label><output id="fr-rate-out"></output></div>
          <input type="range" id="fr-rate" min="1" max="20" step="1" value="5">
        </div>
      </div>
      <div class="box">
        <h3>Try this</h3>
        <ul class="tips">
          <li>Lower <b>Block at</b> to 30. Almost all fraud is caught, but many honest customers on a new phone are refused too.</li>
          <li>Raise it to 80. Customers are happy, but expensive fraud slips through.</li>
          <li>Widen the gap between <b>Review</b> and <b>Block</b>. Fewer mistakes either way, but someone has to look at every payment in between, and that costs time and money.</li>
        </ul>
      </div>
    </div>
  </div>`;
