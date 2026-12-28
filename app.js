// 두 페이지가 함께 쓰는 코드입니다. 보통은 고칠 필요가 없습니다.
(function () {
  "use strict";
  var URL_ = (window.SHEET_URL || "").trim();
  var $ = function (id) { return document.getElementById(id); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  // 구글 시트에 요청을 보냅니다. 여러 명이 한꺼번에 몰려 실패하면 최대 4번까지 다시 시도합니다.
  async function call(data) {
    for (var i = 0; ; i++) {
      var answer = null;
      try {
        var res = await fetch(URL_, { method: "POST", body: JSON.stringify(data) });
        answer = await res.json();
      } catch (e) {
        if (i >= 3) throw new Error("연결이 원활하지 않아요. 잠시 후 다시 눌러 주세요.");
      }
      if (answer) {
        if (answer.ok) return answer;
        if (!answer.retry || i >= 3) throw new Error(answer.error || "처리하지 못했어요. 다시 시도해 주세요.");
      }
      await wait(800 * Math.pow(2, i) + Math.random() * 800);
    }
  }

  /* ---------- 내 조 찾기 (index.html) ----------
     화면의 명단과 비교합니다. 입력한 이름은 어디로도 전송되지 않습니다. */
  function plain(name) { return name.replace(/\s/g, "").toUpperCase(); }
  if ($("findForm")) $("findForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var out = $("findResult"), raw = $("findName").value, key = plain(raw);
    document.querySelectorAll(".me").forEach(function (x) { x.classList.remove("me"); });
    out.textContent = "";
    if (!raw.trim()) { $("findName").focus(); return; }
    var hits = Array.from(document.querySelectorAll("[data-n]")).filter(function (x) { return plain(x.dataset.n) === key; });
    if (!hits.length) { out.textContent = "명단에서 찾지 못했어요. 이름을 다시 확인하거나 아래에서 조 번호를 눌러 주세요."; return; }
    out.append(raw.trim() + " 님: ");
    hits.forEach(function (x, i) {
      x.classList.add("me");
      var box = x.closest("[id]"), link = document.createElement("a");
      link.href = "#" + box.id; link.textContent = box.dataset.label;
      if (i) out.append(", ");
      out.append(link);
    });
    if (hits.length > 1) out.append(" (이름이 같은 분이 있어 모두 보여드려요)");
  });

  /* ---------- Commitment (art7.html) ---------- */
  var form = $("form");
  if (!form) return;
  var items = [], mine = {}, sending = null;
  var KEY = "boomup-practice";
  if (!URL_) $("practice").hidden = false;

  function practiceList() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
  }

  function draw() {
    var q = $("search").value.trim().toLowerCase(), wall = $("wall");
    var shown = items.filter(function (x) {
      return !q || [x.name, x.hq, x.branch, x.text].join(" ").toLowerCase().indexOf(q) >= 0;
    });
    wall.textContent = "";
    shown.forEach(function (x) {
      // textContent만 사용해서, 누가 코드를 적어도 글자로만 보입니다.
      var li = document.createElement("li"), p = document.createElement("p"),
          s = document.createElement("small"), b = document.createElement("b");
      if (mine[x.id]) li.className = "mine";
      p.textContent = x.text; b.textContent = x.name;
      s.append(b, "  " + x.hq + " · " + x.branch);
      li.append(p, s); wall.append(li);
    });
    $("empty").textContent = shown.length ? "" : q ? "검색 결과가 없어요." : "아직 등록된 Commitment가 없어요. 첫 번째 주인공이 되어 주세요.";
  }

  async function load() {
    $("reload").disabled = true;
    try {
      items = URL_ ? (await call({ action: "list" })).items : practiceList();
      draw();
    } catch (e) { $("empty").textContent = "목록을 불러오지 못했어요. 새로고침을 눌러 주세요."; }
    $("reload").disabled = false;
  }

  function count() { $("count").textContent = $("text").value.length + " / 100자"; }
  $("text").addEventListener("input", count);
  $("search").addEventListener("input", draw);
  $("reload").addEventListener("click", load);

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    var st = $("status"), btn = $("send");
    var v = { name: $("name").value.trim(), hq: $("hq").value.trim(), branch: $("branch").value.trim(),
              text: $("text").value.replace(/\s+/g, " ").trim() };
    var blank = ["name", "hq", "branch", "text"].find(function (k) { return !v[k]; });
    st.className = "bad";
    if (blank) { st.textContent = "빈칸을 모두 채워 주세요."; $(blank).focus(); return; }
    if (!$("agree").checked) { st.textContent = "공개 및 개인정보 수집에 동의해 주세요."; $("agree").focus(); return; }

    // 같은 글을 다시 보내면 같은 번호를 써서 두 번 저장되지 않게 합니다.
    var same = JSON.stringify(v);
    if (!sending || sending.same !== same) sending = { same: same, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 10) };
    v.id = sending.id; v.agree = true;
    btn.disabled = true; st.className = ""; st.textContent = "저장하고 있어요.";
    try {
      if (URL_) await call(Object.assign({ action: "add", website: $("website").value }, v));
      else localStorage.setItem(KEY, JSON.stringify([v].concat(practiceList())));
      sending = null; mine[v.id] = true; items = [v].concat(items);
      $("search").value = ""; draw();
      $("text").value = ""; count();
      st.textContent = "등록됐어요. 아래에서 확인해 보세요.";
    } catch (err) { st.className = "bad"; st.textContent = err.message; }
    btn.disabled = false;
  });

  count(); load();
})();
