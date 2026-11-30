/* micro:flight - Web Serial bridge for the two micro:bits (Chrome / Edge, https, top-level page).
   Python polls:  mf_status() -> "12"   mf_poll() -> "1:A,..\n2:K,.."   mf_send(id, line)            */
(function () {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const boards = {};           // id -> {port, writer}
  let lines = [];

  window.mf_status = () => Object.keys(boards).join("");
  window.mf_poll = () => { const s = lines.join("\n"); lines = []; return s; };
  window.mf_send = (id, line) => {
    const b = boards[id];
    if (b) b.writer.write(enc.encode(line + "\n")).catch(() => {});
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function connect() {
    const say = (m) => { const e = document.getElementById("mf-msg"); if (e) e.textContent = m; };
    if (!("serial" in navigator)) { say("Web Serial needs Chrome or Edge."); return; }
    let port;
    try {
      port = await navigator.serial.requestPort({ filters: [{ usbVendorId: 0x0d28 }] });
    } catch (e) {
      say(window.top !== window.self ? "Blocked inside this page - use 'open full screen'." : "No board chosen.");
      return;
    }
    try { await port.open({ baudRate: 115200 }); } catch (e) { say("Could not open the port (is another program using it?)"); return; }
    const writer = port.writable.getWriter();
    const reader = port.readable.getReader();
    let id = null, acc = "";
    say("Connecting...");
    (async () => {
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          acc += dec.decode(value);
          let i;
          while ((i = acc.indexOf("\n")) >= 0) {
            const ln = acc.slice(0, i).trim(); acc = acc.slice(i + 1);
            if (id === null) {
              if (ln.startsWith("ID,")) {
                id = parseInt(ln[3]);
                if (id === 1 || id === 2) { boards[id] = { port, writer }; say("micro:bit #" + id + " connected"); refresh(); }
              }
            } else if (lines.length < 400) lines.push(id + ":" + ln);
          }
        }
      } catch (e) { /* unplugged */ }
      if (id !== null) { delete boards[id]; refresh(); say("micro:bit #" + id + " disconnected"); }
    })();
    for (let n = 0; n < 25 && id === null; n++) { writer.write(enc.encode("ID?\n")).catch(() => {}); await sleep(250); }
    if (id === null) say("That board did not answer - is micro:flight flashed on it?");
  }

  function refresh() {
    const e = document.getElementById("mf-status");
    if (e) e.textContent = "micro:bit " + (boards[1] ? "1 OK" : "1 --") + " | " + (boards[2] ? "2 OK" : "2 --");
  }

  window.mf_connect = connect;
  window.addEventListener("DOMContentLoaded", () => {
    const bar = document.createElement("div");
    bar.id = "mf-bar";
    bar.style.cssText = "position:fixed;top:6px;right:6px;z-index:99999;font:13px sans-serif;color:#fff;background:rgba(10,16,30,.8);padding:6px 10px;border-radius:8px;display:flex;gap:8px;align-items:center";
    bar.innerHTML = '<button id="mf-btn" style="cursor:pointer">Connect micro:bit</button><span id="mf-status">micro:bit 1 -- | 2 --</span>' +
      '<a id="mf-full" target="_blank" style="color:#8cf" href="">open full screen</a><span id="mf-msg" style="color:#fc8"></span>';
    document.body.appendChild(bar);
    document.getElementById("mf-btn").onclick = connect;
    document.getElementById("mf-full").href = location.href;
    if (window.top === window.self) document.getElementById("mf-full").style.display = "none";
  });
})();
