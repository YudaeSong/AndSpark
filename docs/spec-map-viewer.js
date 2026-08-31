"use strict";
/* App Spec Map 공유 뷰어 — 마스터: D:\Projects\_shared\spec-map\spec-map-viewer.js
   프로젝트별 사본은 sync.bat이 배포한다. 이 사본을 직접 수정하지 말 것(마스터 수정 → sync).
   프로젝트 데이터·설정은 같은 폴더의 spec-map-data.js (PROJECT, SECTIONS, FEATURES …) */

/* ═══════════════ 프로젝트 설정 병합 (spec-map-data.js의 PROJECT + 기본값) ═══════════════ */
const PROJ = Object.assign({
  name: "Project", icon: "🗺️", title: "App Spec Map", updated: "",
  unitLabel: "화면·모듈", platTitle: "플랫폼", platLabels: ["웹", "Android", "iOS"],
  tagline: "", overviewTitle: "", overviewTop: "", overviewCards: [], css: "",
  /* 서비스 버튼 — 기본값: 공통 프로토콜 specmap-run:<프로젝트명>/<run|stop> 으로
     프로젝트 루트의 app_run.bat / app_stop.bat 을 실행 (레지스트리 등록: docs/spec-map-service-protocol.reg).
     service: false 로 버튼 숨김, runProtocol/stopProtocol 로 프로토콜 재정의 가능.
     webUrl 은 프로젝트별 포트가 달라 각 spec-map-data.js 에서 지정. */
  service: true, runProtocol: "", runTitle: "", runToast: "",
  stopProtocol: "", stopTitle: "", stopToast: "",
  webUrl: "", webTitle: "", webPopup: true,
  /* 관리자 웹 바로가기 — 프로젝트에 운영자 전용 페이지(/admin 등)가 있을 때만
     spec-map-data.js의 PROJECT.adminUrl을 지정. 미지정 시 버튼 자체를 숨긴다. */
  adminUrl: "", adminTitle: "",
}, typeof PROJECT !== "undefined" ? PROJECT : {});

/* ═══════════════ 렌더링 ═══════════════ */
const esc = s => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const fmt = s => esc(s)
  .replace(/`([^`]+)`/g, "<code>$1</code>")
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

/* 기능명세 번호 문자열("1.2.1~1.2.3·7.1.4(자동완성)")을 개별 번호 배열로 전개 */
function expandSpec(spec) {
  if (!spec || spec === "—") return [];
  const out = [], seen = new Set();
  const re = /(\d+(?:\.\d+){0,2})\s*~\s*(\d+(?:\.\d+){0,2})|(\d+(?:\.\d+){0,2})/g;
  let m;
  while ((m = re.exec(spec)) !== null) {
    if (m[1] && m[2]) {
      const a = m[1].split("."), b = m[2].split(".");
      const from = parseInt(a[a.length-1], 10), to = parseInt(b[b.length-1], 10);
      const prefix = a.slice(0, -1).join(".");
      for (let i = from; i <= to; i++) {
        const no = prefix ? prefix + "." + i : String(i);
        if (!seen.has(no)) { seen.add(no); out.push(no); }
      }
    } else if (m[3]) {
      if (!seen.has(m[3])) { seen.add(m[3]); out.push(m[3]); }
    }
  }
  return out.filter(no => FEATURES[no]); // 카탈로그에 있는 번호만
}

const nodeIndex = {};   // id → node
const parentPath = {};  // id → "섹션 › 부모 › …"
const nodeOrder = [];   // 트리 표시 순서의 노드 id 목록

function indexNodes(list, path) {
  for (const n of list) {
    nodeIndex[n.id] = n;
    parentPath[n.id] = path;
    nodeOrder.push(n.id);
    if (n.children) indexNodes(n.children, path + " › " + n.name);
  }
}
for (const sec of SECTIONS) indexNodes(sec.nodes, sec.id + ". " + sec.name);

/* 기능명세 번호 → 이를 포함하는 화면 노드 id 목록 (개요 리스트에서 이동용) */
const FEAT_NODES = {};
for (const id of nodeOrder) {
  for (const no of expandSpec(nodeIndex[id].spec)) (FEAT_NODES[no] = FEAT_NODES[no] || []).push(id);
}

function countLeaves(list) {
  let c = 0;
  for (const n of list) { c += 1; if (n.children) c += countLeaves(n.children); }
  return c;
}

function renderNode(n) {
  const wrap = document.createElement("div");
  wrap.className = "node";
  wrap.dataset.id = n.id;

  const row = document.createElement("div");
  row.className = "node-row";
  row.id = "row-" + n.id;
  row.innerHTML =
    '<span class="dot ' + STATUS[n.status].cls + '" title="' + esc(STATUS[n.status].label) + '"></span>' +
    '<span class="nm"><span class="nid">' + esc(n.id) + '</span>' + esc(n.name) + '</span>' +
    (n.route && n.route !== "—" ? '<span class="rt">' + esc(n.route) + "</span>" : "");
  row.addEventListener("click", () => selectNode(n.id, document.getElementById("search").value)); // 트리 필터 검색어도 상세에 하이라이트
  wrap.appendChild(row);

  if (n.children) {
    const kids = document.createElement("div");
    kids.className = "kids";
    for (const c of n.children) kids.appendChild(renderNode(c));
    wrap.appendChild(kids);
  }
  return wrap;
}

function renderTree() {
  const tree = document.getElementById("tree");
  tree.innerHTML = "";
  for (const sec of SECTIONS) {
    const secEl = document.createElement("div");
    secEl.className = "section";
    secEl.dataset.sec = sec.id;

    const head = document.createElement("div");
    head.className = "sec-head";
    head.innerHTML =
      '<span class="caret">▼</span><span>' + esc(sec.id) + ". " + esc(sec.name) +
      (sec.subtitle ? ' <span style="font-weight:400;color:var(--text-dim)">(' + esc(sec.subtitle) + ")</span>" : "") +
      '</span><span class="count">' + countLeaves(sec.nodes) + "</span>";
    head.addEventListener("click", () => secEl.classList.toggle("collapsed"));
    secEl.appendChild(head);

    const body = document.createElement("div");
    body.className = "sec-body";
    for (const n of sec.nodes) body.appendChild(renderNode(n));
    secEl.appendChild(body);
    tree.appendChild(secEl);
  }
}

function listHtml(raw, cls) {
  if (!raw || raw === "—") return '<p class="empty-files">—</p>';
  const items = raw.split(" · ").map(x => "<li>" + fmt(x) + "</li>").join("");
  return '<ul class="filelist ' + (cls || "") + '">' + items + "</ul>";
}
function bulletHtml(arr, cls) {
  return '<ul class="plainlist ' + (cls || "") + '">' + arr.map(x => "<li>" + fmt(x) + "</li>").join("") + "</ul>";
}

function featureTableHtml(n) {
  const nos = expandSpec(n.spec);
  if (!nos.length) return "";
  const rows = nos.map(no => {
    const f = FEATURES[no];
    return "<tr><td class='no'>" + esc(no) + "</td><td>" + esc(f[0]) + "</td><td>" + esc(f[1]) +
           "</td><td class='st' title='" + esc(FEAT_LEGEND) + "'>" + esc(f[2]) + "</td><td class='st'>" + esc(f[3]) + "</td></tr>";
  }).join("");
  const specDoc = typeof SPEC_DOC_URL !== "undefined" && SPEC_DOC_URL
    ? '<span class="src"><a href="' + SPEC_DOC_URL + '" title="기능명세 원본 문서">📄 기능명세 원본 열기</a></span>' : "";
  return '<div class="card"><h3>주요 기능 <span style="font-weight:400">(' + nos.length + '건)</span>' + specDoc + "</h3>" +
         '<p style="font-size:12px;color:var(--text-dim);margin-bottom:8px">기능명세 # 표기: ' + fmt(n.spec) + " — " + esc(FEAT_LEGEND) + "</p>" +
         '<div class="tblwrap"><table class="spec"><tr><th>#</th><th>기능명</th><th>설명</th><th>상태</th><th>단계</th></tr>' + rows + "</table></div></div>";
}

/* ═══════════════ INBOX(기능정의) 행 편집 표 ═══════════════
   노드에 inbox:true 를 지정하면 "주요 기능" 표(spec 자동 전개) 대신 행 단위 편집 표가 렌더링된다.
   - 데이터: 같은 폴더의 spec-map-inbox.js → const INBOX = [{name, desc, status, prio}, …]
     (name=기능명, desc=설명(줄바꿈 \n 허용), status=FEAT_LEGEND의 상태값, prio=상·중·하)
   - 편집(추가·수정·삭제) 중 변경분은 localStorage 초안으로 자동 보관되고,
     💾 저장 시 File System Access API로 spec-map-inbox.js 를 다시 쓴다
     (최초 1회 해당 파일 선택 — 핸들은 IndexedDB에 보관되어 이후 재선택 불필요, 미지원/실패 시 다운로드 대체). */
const INBOX_PRIO = ["상", "중", "하"];
const inboxStatusOptions = () => FEAT_LEGEND.split(" · ");
const INBOX_DRAFT_KEY = "specmap-inbox-draft:" + PROJ.name;
const INBOX_HANDLE_KEY = "specmap-inbox-handle:" + PROJ.name;

let inboxRows = (typeof INBOX !== "undefined" && Array.isArray(INBOX))
  ? INBOX.map(r => ({ name: r.name || "", desc: r.desc || "", status: r.status || "🔄 검토중", prio: r.prio || "중" }))
  : [];
let inboxDirty = false;
(function () { // 저장 전 초안이 남아 있으면 그것을 우선 사용
  try {
    const d = localStorage.getItem(INBOX_DRAFT_KEY);
    if (d) { inboxRows = JSON.parse(d); inboxDirty = true; }
  } catch {}
})();
window.addEventListener("beforeunload", e => { if (inboxDirty) e.preventDefault(); });

/* IndexedDB 미니 kv 저장소 — 파일 핸들 보관용(localStorage에는 핸들을 저장할 수 없음) */
function idbKv() {
  return new Promise((res, rej) => {
    const r = indexedDB.open("specmap-kv", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function idbGet(key) {
  const db = await idbKv();
  return new Promise((res, rej) => {
    const t = db.transaction("kv").objectStore("kv").get(key);
    t.onsuccess = () => res(t.result); t.onerror = () => rej(t.error);
  });
}
async function idbSet(key, val) {
  const db = await idbKv();
  return new Promise((res, rej) => {
    const t = db.transaction("kv", "readwrite").objectStore("kv").put(val, key);
    t.onsuccess = () => res(); t.onerror = () => rej(t.error);
  });
}

function inboxCardHtml() {
  return '<div class="card" id="inboxCard"><h3>주요 기능 <span id="inboxCount" style="font-weight:400"></span>' +
    '<span class="src">행 단위로 직접 편집 — 변경분은 초안으로 자동 보관, 💾 저장 시 <code>docs/spec-map-inbox.js</code>에 기록</span></h3>' +
    '<div class="inbox-bar">' +
      '<button id="inboxAdd" class="hbtn" title="빈 행을 표 맨 위에 추가">➕ 행 추가</button>' +
      '<button id="inboxSave" class="hbtn" title="spec-map-inbox.js 파일로 저장 (최초 1회 파일 선택)">💾 저장</button>' +
      '<span id="inboxState"></span></div>' +
    '<div class="tblwrap"><table class="spec inbox"><thead>' +
    // 컬럼 폭(2026-08-12 사용자 요청) — 설명이 핵심이라 표의 50%를 설명에 배정,
    // 기능명·상태·중요도는 좁게. 상태/중요도는 select 내용 폭으로 자연 수축한다.
    '<tr><th style="width:18%;min-width:110px">기능명</th><th style="width:50%">설명</th>' +
    '<th style="width:110px">상태</th><th style="width:70px">중요도</th><th style="width:34px"></th></tr></thead>' +
    '<tbody id="inboxBody"></tbody></table></div>' +
    '<p class="empty-files" id="inboxEmpty" style="margin-top:6px">등록된 기능정의가 없습니다 — ➕ 행 추가로 시작하세요.</p></div>';
}

function autoGrow(ta) { ta.style.height = "auto"; ta.style.height = ta.scrollHeight + "px"; }

function mkSelect(options, value) {
  const sel = document.createElement("select");
  const opts = options.includes(value) || !value ? options : [value].concat(options); // 목록 밖 값도 보존
  for (const o of opts) {
    const el = document.createElement("option");
    el.value = el.textContent = o;
    if (o === value) el.selected = true;
    sel.appendChild(el);
  }
  return sel;
}

function inboxUpdateState() {
  const st = document.getElementById("inboxState");
  const cnt = document.getElementById("inboxCount");
  const empty = document.getElementById("inboxEmpty");
  if (cnt) cnt.textContent = "(" + inboxRows.length + "건)";
  if (empty) empty.style.display = inboxRows.length ? "none" : "";
  if (st) {
    st.textContent = inboxDirty ? "● 저장 안 됨 — 초안 자동 보관 중" : "저장됨";
    st.classList.toggle("dirty", inboxDirty);
  }
}

function inboxMarkDirty() {
  inboxDirty = true;
  try { localStorage.setItem(INBOX_DRAFT_KEY, JSON.stringify(inboxRows)); } catch {}
  inboxUpdateState();
}
function inboxMarkSaved() {
  inboxDirty = false;
  try { localStorage.removeItem(INBOX_DRAFT_KEY); } catch {}
  inboxUpdateState();
}

function inboxRenderRows(focusIdx) {
  const body = document.getElementById("inboxBody");
  if (!body) return;
  body.innerHTML = "";
  inboxRows.forEach((r, i) => {
    const tr = document.createElement("tr");

    const tdName = document.createElement("td");
    const inName = document.createElement("input");
    inName.type = "text"; inName.value = r.name; inName.placeholder = "기능명";
    inName.addEventListener("input", () => { r.name = inName.value; inboxMarkDirty(); });
    tdName.appendChild(inName);

    const tdDesc = document.createElement("td");
    const ta = document.createElement("textarea");
    ta.rows = 1; ta.value = r.desc; ta.placeholder = "설명 (Enter로 줄바꿈)";
    ta.addEventListener("input", () => { r.desc = ta.value; autoGrow(ta); inboxMarkDirty(); });
    tdDesc.appendChild(ta);

    const tdSt = document.createElement("td"); tdSt.className = "st";
    const selSt = mkSelect(inboxStatusOptions(), r.status);
    selSt.addEventListener("change", () => { r.status = selSt.value; inboxMarkDirty(); });
    tdSt.appendChild(selSt);

    const tdPr = document.createElement("td"); tdPr.className = "st";
    const selPr = mkSelect(INBOX_PRIO, r.prio);
    selPr.addEventListener("change", () => { r.prio = selPr.value; inboxMarkDirty(); });
    tdPr.appendChild(selPr);

    const tdDel = document.createElement("td"); tdDel.className = "st";
    const del = document.createElement("button");
    del.className = "ib-del"; del.textContent = "✕"; del.title = "행 삭제"; // 🗑 이모지는 다크 테마에서 검정으로 렌더링돼 ✕+빨강으로 교체
    del.addEventListener("click", () => {
      if (!confirm('"' + (r.name || "(기능명 없음)") + '" 행을 삭제할까요?')) return;
      inboxRows.splice(i, 1);
      inboxMarkDirty();
      inboxRenderRows();
    });
    tdDel.appendChild(del);

    tr.append(tdName, tdDesc, tdSt, tdPr, tdDel);
    body.appendChild(tr);
  });
  body.querySelectorAll("textarea").forEach(autoGrow); // DOM 삽입 후에야 scrollHeight 계산 가능
  inboxUpdateState();
  if (focusIdx != null && body.rows[focusIdx]) body.rows[focusIdx].querySelector("input").focus();
}

function inboxFileContent() {
  const rows = inboxRows.map(r =>
    "  " + JSON.stringify({ name: r.name, desc: r.desc, status: r.status, prio: r.prio })).join(",\n");
  return "/* App Spec Map — INBOX(기능정의) 행 데이터. 뷰어의 INBOX 표(inbox:true 노드)에서 편집한 뒤\n" +
    "   💾 저장하면 이 파일이 다시 쓰인다(직접 수정도 가능 — 형식 유지).\n" +
    '   행: { name:기능명, desc:설명(줄바꿈은 \\n), status:"' + inboxStatusOptions().join('"|"') + '", prio:"상"|"중"|"하" } */\n' +
    "const INBOX = [\n" + rows + (rows ? "\n" : "") + "];\n";
}

let inboxFileHandle = null; // 이 창에서 이미 선택/확인한 파일 핸들 — 재저장 시 팝업 없이 바로 사용
async function inboxSaveFile() {
  const content = inboxFileContent();
  if (window.showSaveFilePicker) {
    try {
      let handle = inboxFileHandle; // 1순위: 같은 창에서 쓰던 핸들(무팝업)
      if (!handle) {
        try { handle = await idbGet(INBOX_HANDLE_KEY); } catch {} // 2순위: 지난 세션에 보관한 핸들
        if (handle) { // 권한만 다시 확인(위치 선택 아님) — "매번 방문 시 허용" 체크하면 이후 무팝업
          try {
            let p = await handle.queryPermission({ mode: "readwrite" });
            if (p !== "granted") p = await handle.requestPermission({ mode: "readwrite" });
            if (p !== "granted") handle = null;
          } catch { handle = null; }
        }
      }
      if (!handle) { // 3순위: 최초 1회만 파일 선택
        handle = await showSaveFilePicker({
          suggestedName: "spec-map-inbox.js",
          types: [{ description: "JavaScript", accept: { "text/javascript": [".js"] } }],
        });
      }
      const w = await handle.createWritable();
      await w.write(content);
      await w.close();
      inboxFileHandle = handle; // 쓰기 성공한 핸들만 보관 — 이후 저장은 팝업 없음
      try { await idbSet(INBOX_HANDLE_KEY, handle); } catch {}
      inboxMarkSaved();
      toast("💾 저장 완료 — " + (handle.name || "spec-map-inbox.js"), 4000);
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return; // 사용자가 파일 선택을 취소 — 초안은 그대로 유지
      console.error("INBOX 파일 저장 실패 — 다운로드로 대체:", e);
    }
  }
  const a = document.createElement("a"); // 대체 경로: 다운로드 후 수동 덮어쓰기
  a.href = URL.createObjectURL(new Blob([content], { type: "text/javascript" }));
  a.download = "spec-map-inbox.js";
  a.click();
  URL.revokeObjectURL(a.href);
  inboxMarkSaved();
  toast("파일 저장 API를 쓸 수 없어 다운로드로 대체 — 받은 spec-map-inbox.js를 이 문서의 docs 폴더에 덮어쓰세요.", 8000);
}

function bindInbox() {
  document.getElementById("inboxAdd").addEventListener("click", () => {
    inboxRows.unshift({ name: "", desc: "", status: "🔄 검토중", prio: "중" }); // 새 행은 표 최상단에
    inboxMarkDirty();
    inboxRenderRows(0);
  });
  document.getElementById("inboxSave").addEventListener("click", inboxSaveFile);
  inboxRenderRows();
}

/* ═══════════════ CHANGELOG(버전별 변경 이력) 행 편집 표 ═══════════════
   노드에 changelog:true 를 지정하면 버전별로 묶인 변경 이력 편집 표 + 릴리스 노트
   미리보기가 렌더링된다. INBOX(위)와 동일한 저장 방식(File System Access API)을 쓴다.
   - 데이터: 같은 폴더의 spec-map-changelog.js → const CHANGELOG = [{version, date, type, desc}, …]
     (version="" 이면 아직 배포 버전이 정해지지 않은 "미배포" 항목)
   - 평소 작업하면서 항목을 버전 없이(미배포) 쌓아두다가, 배포 시점에 "미배포 항목을
     이 버전으로 지정" 한 번으로 일괄 지정한 뒤, 아래 릴리스 노트 미리보기에서 그 버전을
     선택해 구분(기능추가/기능개선/버그수정/기타)별로 정리된 텍스트를 복사해 스토어에 붙여넣는다. */
const CHANGELOG_TYPES = ["기능추가", "기능개선", "버그수정", "기타"];
const CHANGELOG_DRAFT_KEY = "specmap-changelog-draft:" + PROJ.name;
const CHANGELOG_HANDLE_KEY = "specmap-changelog-handle:" + PROJ.name;

let changelogRows = (typeof CHANGELOG !== "undefined" && Array.isArray(CHANGELOG))
  ? CHANGELOG.map(r => ({ version: r.version || "", date: r.date || "", type: r.type || "기능추가", desc: r.desc || "" }))
  : [];
let changelogDirty = false;
(function () { // 저장 전 초안이 남아 있으면 그것을 우선 사용
  try {
    const d = localStorage.getItem(CHANGELOG_DRAFT_KEY);
    if (d) { changelogRows = JSON.parse(d); changelogDirty = true; }
  } catch {}
})();
window.addEventListener("beforeunload", e => { if (changelogDirty) e.preventDefault(); });

function changelogCardHtml() {
  return '<div class="card" id="chgCard"><h3>버전별 변경 이력 <span id="chgCount" style="font-weight:400"></span>' +
    '<span class="src">행 단위로 직접 편집 — 변경분은 초안으로 자동 보관, 💾 저장 시 <code>docs/spec-map-changelog.js</code>에 기록</span></h3>' +
    '<div class="inbox-bar">' +
      '<button id="chgAdd" class="hbtn" title="빈 행을 미배포 그룹 맨 위에 추가">➕ 행 추가</button>' +
      '<button id="chgSave" class="hbtn" title="spec-map-changelog.js 파일로 저장 (최초 1회 파일 선택)">💾 저장</button>' +
      '<span id="chgState"></span></div>' +
    '<div class="chg-bulk">' +
      '<input id="chgBulkVer" type="text" placeholder="배포할 버전 (예: 4.20260730)">' +
      '<button id="chgBulkApply" class="hbtn" title="버전이 비어있는(미배포) 행 전체에 이 버전을 지정">미배포 항목을 이 버전으로 지정</button>' +
    '</div>' +
    '<div class="tblwrap"><table class="spec inbox"><thead>' +
    '<tr><th style="min-width:90px">버전</th><th style="min-width:90px">날짜</th><th>구분</th><th>설명</th><th></th></tr></thead>' +
    '<tbody id="chgBody"></tbody></table></div>' +
    '<p class="empty-files" id="chgEmpty" style="margin-top:6px">기록된 변경 이력이 없습니다 — ➕ 행 추가로 시작하세요.</p></div>' +
    '<div class="card" id="chgPreviewCard"><h3>릴리스 노트 미리보기</h3>' +
      '<div class="chg-preview-bar">' +
        '<select id="chgVerSelect"></select>' +
        '<button id="chgCopyBtn" class="hbtn" title="아래 텍스트를 클립보드로 복사">📋 복사</button>' +
      '</div>' +
      '<textarea id="chgPreview" class="chg-preview" readonly placeholder="위 표에서 버전을 선택하면 스토어에 붙여넣기 좋은 형식으로 정리됩니다."></textarea>' +
    '</div>';
}

function changelogUpdateState() {
  const st = document.getElementById("chgState");
  const cnt = document.getElementById("chgCount");
  const empty = document.getElementById("chgEmpty");
  if (cnt) cnt.textContent = "(" + changelogRows.length + "건)";
  if (empty) empty.style.display = changelogRows.length ? "none" : "";
  if (st) {
    st.textContent = changelogDirty ? "● 저장 안 됨 — 초안 자동 보관 중" : "저장됨";
    st.classList.toggle("dirty", changelogDirty);
  }
}

function changelogMarkDirty() {
  changelogDirty = true;
  try { localStorage.setItem(CHANGELOG_DRAFT_KEY, JSON.stringify(changelogRows)); } catch {}
  changelogUpdateState();
}
function changelogMarkSaved() {
  changelogDirty = false;
  try { localStorage.removeItem(CHANGELOG_DRAFT_KEY); } catch {}
  changelogUpdateState();
}

/* 버전별 그룹 — 미배포(버전 없음)가 먼저, 그다음 버전 문자열 내림차순 */
function changelogGroups() {
  const map = new Map();
  changelogRows.forEach((r, i) => {
    const key = r.version || "";
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(i);
  });
  const keys = [...map.keys()].sort((a, b) => {
    if (a === "" && b === "") return 0;
    if (a === "") return -1;
    if (b === "") return 1;
    return b.localeCompare(a);
  });
  return keys.map(k => ({ version: k, indices: map.get(k) }));
}

function changelogPreviewText(version) {
  const rows = changelogRows.filter(r => (r.version || "") === (version || ""));
  if (!rows.length) return "";
  const byType = new Map();
  CHANGELOG_TYPES.forEach(t => byType.set(t, []));
  rows.forEach(r => {
    const t = CHANGELOG_TYPES.includes(r.type) ? r.type : "기타";
    byType.get(t).push(r.desc || "");
  });
  const parts = [];
  for (const t of CHANGELOG_TYPES) {
    const descs = byType.get(t).filter(Boolean);
    if (!descs.length) continue;
    parts.push("[" + t + "]\n" + descs.map(d => "- " + d).join("\n"));
  }
  return parts.join("\n\n");
}

function changelogRefreshPreviewUI() {
  const sel = document.getElementById("chgVerSelect");
  if (!sel) return;
  const groups = changelogGroups();
  const prev = sel.value;
  sel.innerHTML = "";
  groups.forEach(g => {
    const opt = document.createElement("option");
    opt.value = g.version;
    opt.textContent = g.version ? ("버전 " + g.version + " (" + g.indices.length + "건)") : ("(미배포 초안 · " + g.indices.length + "건)");
    sel.appendChild(opt);
  });
  if (groups.some(g => g.version === prev)) sel.value = prev;
  const ta = document.getElementById("chgPreview");
  if (ta) ta.value = changelogPreviewText(sel.value || "");
}

function changelogRenderRows() {
  const body = document.getElementById("chgBody");
  if (!body) return;
  body.innerHTML = "";
  changelogGroups().forEach(g => {
    const trh = document.createElement("tr");
    trh.className = "chg-group-row";
    const th = document.createElement("td");
    th.colSpan = 5;
    th.textContent = g.version ? ("버전 " + g.version + " (" + g.indices.length + "건)") : ("🟡 미배포(초안) · " + g.indices.length + "건");
    trh.appendChild(th);
    body.appendChild(trh);

    g.indices.forEach(i => {
      const r = changelogRows[i];
      const tr = document.createElement("tr");

      const tdVer = document.createElement("td");
      const inVer = document.createElement("input");
      inVer.type = "text"; inVer.value = r.version; inVer.placeholder = "미배포";
      inVer.addEventListener("input", () => { r.version = inVer.value; changelogMarkDirty(); });
      inVer.addEventListener("change", () => changelogRenderRows()); // 버전이 바뀌면 그룹 재구성
      tdVer.appendChild(inVer);

      const tdDate = document.createElement("td");
      const inDate = document.createElement("input");
      inDate.type = "text"; inDate.value = r.date; inDate.placeholder = "YYYY-MM-DD";
      inDate.addEventListener("input", () => { r.date = inDate.value; changelogMarkDirty(); });
      tdDate.appendChild(inDate);

      const tdType = document.createElement("td"); tdType.className = "st";
      const selType = mkSelect(CHANGELOG_TYPES, r.type);
      selType.addEventListener("change", () => { r.type = selType.value; changelogMarkDirty(); });
      tdType.appendChild(selType);

      const tdDesc = document.createElement("td");
      const ta = document.createElement("textarea");
      ta.rows = 1; ta.value = r.desc; ta.placeholder = "변경 내용 (Enter로 줄바꿈)";
      ta.addEventListener("input", () => { r.desc = ta.value; autoGrow(ta); changelogMarkDirty(); });
      tdDesc.appendChild(ta);

      const tdDel = document.createElement("td"); tdDel.className = "st";
      const del = document.createElement("button");
      del.className = "ib-del"; del.textContent = "✕"; del.title = "행 삭제";
      del.addEventListener("click", () => {
        if (!confirm('"' + (r.desc || "(설명 없음)") + '" 행을 삭제할까요?')) return;
        changelogRows.splice(i, 1);
        changelogMarkDirty();
        changelogRenderRows();
      });
      tdDel.appendChild(del);

      tr.append(tdVer, tdDate, tdType, tdDesc, tdDel);
      body.appendChild(tr);
    });
  });
  body.querySelectorAll("textarea").forEach(autoGrow);
  changelogUpdateState();
  changelogRefreshPreviewUI();
}

function changelogFileContent() {
  const rows = changelogRows.map(r =>
    "  " + JSON.stringify({ version: r.version, date: r.date, type: r.type, desc: r.desc })).join(",\n");
  return "/* App Spec Map — CHANGELOG(버전별 변경 이력) 행 데이터. 뷰어의 버전별 변경 이력 표\n" +
    "   (changelog:true 노드)에서 편집한 뒤 💾 저장하면 이 파일이 다시 쓰인다(직접 수정도 가능 — 형식 유지).\n" +
    '   행: { version:버전문자열("" = 미배포), date:"YYYY-MM-DD", type:"' + CHANGELOG_TYPES.join('"|"') + '", desc:설명(줄바꿈은 \\n) } */\n' +
    "const CHANGELOG = [\n" + rows + (rows ? "\n" : "") + "];\n";
}

let changelogFileHandle = null; // 이 창에서 이미 선택/확인한 파일 핸들 — 재저장 시 팝업 없이 바로 사용
async function changelogSaveFile() {
  const content = changelogFileContent();
  if (window.showSaveFilePicker) {
    try {
      let handle = changelogFileHandle;
      if (!handle) {
        try { handle = await idbGet(CHANGELOG_HANDLE_KEY); } catch {}
        if (handle) {
          try {
            let p = await handle.queryPermission({ mode: "readwrite" });
            if (p !== "granted") p = await handle.requestPermission({ mode: "readwrite" });
            if (p !== "granted") handle = null;
          } catch { handle = null; }
        }
      }
      if (!handle) {
        handle = await showSaveFilePicker({
          suggestedName: "spec-map-changelog.js",
          types: [{ description: "JavaScript", accept: { "text/javascript": [".js"] } }],
        });
      }
      const w = await handle.createWritable();
      await w.write(content);
      await w.close();
      changelogFileHandle = handle;
      try { await idbSet(CHANGELOG_HANDLE_KEY, handle); } catch {}
      changelogMarkSaved();
      toast("💾 저장 완료 — " + (handle.name || "spec-map-changelog.js"), 4000);
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
      console.error("CHANGELOG 파일 저장 실패 — 다운로드로 대체:", e);
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type: "text/javascript" }));
  a.download = "spec-map-changelog.js";
  a.click();
  URL.revokeObjectURL(a.href);
  changelogMarkSaved();
  toast("파일 저장 API를 쓸 수 없어 다운로드로 대체 — 받은 spec-map-changelog.js를 이 문서의 docs 폴더에 덮어쓰세요.", 8000);
}

function bindChangelog() {
  document.getElementById("chgAdd").addEventListener("click", () => {
    changelogRows.unshift({ version: "", date: new Date().toISOString().slice(0, 10), type: "기능추가", desc: "" });
    changelogMarkDirty();
    changelogRenderRows();
  });
  document.getElementById("chgSave").addEventListener("click", changelogSaveFile);
  document.getElementById("chgBulkApply").addEventListener("click", () => {
    const inp = document.getElementById("chgBulkVer");
    const v = (inp.value || "").trim();
    if (!v) { toast("지정할 버전을 입력하세요.", 2500); return; }
    const today = new Date().toISOString().slice(0, 10);
    let n = 0;
    changelogRows.forEach(r => { if (!r.version) { r.version = v; if (!r.date) r.date = today; n++; } });
    if (n) {
      inp.value = "";
      changelogMarkDirty();
      changelogRenderRows();
      toast("미배포 " + n + "건을 버전 " + v + "로 지정했습니다.", 3000);
    } else {
      toast("미배포(버전 없음) 항목이 없습니다.", 2500);
    }
  });
  document.getElementById("chgVerSelect").addEventListener("change", e => {
    const ta = document.getElementById("chgPreview");
    if (ta) ta.value = changelogPreviewText(e.target.value);
  });
  document.getElementById("chgCopyBtn").addEventListener("click", async () => {
    const ta = document.getElementById("chgPreview");
    try {
      await navigator.clipboard.writeText(ta.value);
    } catch {
      ta.removeAttribute("readonly");
      ta.select();
      document.execCommand("copy");
      ta.setAttribute("readonly", "readonly");
    }
    toast("📋 릴리스 노트를 클립보드에 복사했습니다.", 2500);
  });
  changelogRenderRows();
}

function controlsHtml(n) {
  if (!n.controls || !n.controls.length) return "";
  const rows = n.controls.map(c => "<dt>" + fmt(c[0]) + "</dt><dd>" + fmt(c[1]) + "</dd>").join("");
  return '<div class="card"><h3>버튼·조작 방법</h3><dl class="controls">' + rows + "</dl></div>";
}

/* 상세 영역 텍스트 노드에서 검색어를 <mark class="hl">로 감싸 강조 */
function highlightDetail(root, q) {
  if (!q) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: t => t.nodeValue.toLowerCase().includes(q) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
  });
  const hits = [];
  while (walker.nextNode()) hits.push(walker.currentNode);
  for (const t of hits) {
    const text = t.nodeValue, lower = text.toLowerCase();
    const frag = document.createDocumentFragment();
    let pos = 0, i;
    while ((i = lower.indexOf(q, pos)) >= 0) {
      if (i > pos) frag.appendChild(document.createTextNode(text.slice(pos, i)));
      const m = document.createElement("mark");
      m.className = "hl";
      m.textContent = text.slice(i, i + q.length);
      frag.appendChild(m);
      pos = i + q.length;
    }
    if (pos < text.length) frag.appendChild(document.createTextNode(text.slice(pos)));
    t.parentNode.replaceChild(frag, t);
  }
}

function selectNode(id, hl) {
  document.querySelectorAll(".node-row.selected").forEach(el => el.classList.remove("selected"));
  const row = document.getElementById("row-" + id);
  if (row) { row.classList.add("selected"); row.scrollIntoView({ block: "nearest" }); }

  const n = nodeIndex[id];
  const st = STATUS[n.status];
  const detail = document.getElementById("detail");
  detail.innerHTML =
    '<div class="d-head">' +
      "<h2>" + esc(n.id) + " " + esc(n.name) + "</h2>" +
      '<span class="badge ' + st.cls + '">' + esc(st.label) + "</span>" +
      (n.route ? '<span class="d-route">' + esc(n.route) + "</span>" : "") +
    "</div>" +
    '<div class="d-path">' + esc(parentPath[n.id]) + "</div>" +

    '<div class="card"><h3>기본 정보</h3><div class="meta-grid">' +
      '<div class="meta-item"><div class="k">상태</div><div class="v">' + esc(st.label) + ' <span style="color:var(--text-dim);font-size:12px">(' + esc(st.desc) + ")</span></div></div>" +
      '<div class="meta-item"><div class="k">라우트</div><div class="v"><code>' + esc(n.route || "—") + "</code></div></div>" +
      ((n.plat && n.plat.length)
        ? '<div class="meta-item"><div class="k">' + esc(PROJ.platTitle) + '</div><div class="v"><span class="plat-chips">' +
          n.plat.map((v, i) =>
            '<span class="chip" title="' + esc(PLAT_LEGEND) + '">' + esc((PROJ.platLabels[i] || "") + " " + v) + "</span>").join("") +
          "</span></div></div>"
        : "") +
    "</div></div>" +

    /* 이슈 — QA 점검·사용자 보고 등에서 나온 미해결 문제(기술부채·버그·잔여 작업)를
       기본 정보 바로 아래에 노출해 화면 진입 시 가장 먼저 보이게 한다 */
    (n.issues && n.issues.length ? '<div class="card"><h3>이슈</h3>' + bulletHtml(n.issues, "issues") + "</div>" : "") +

    (n.changelog ? changelogCardHtml() : n.inbox ? inboxCardHtml() : featureTableHtml(n)) +
    controlsHtml(n) +
    (n.tech && n.tech.length ? '<div class="card"><h3>적용 기술·제약 사항</h3>' + bulletHtml(n.tech) + "</div>" : "") +
    (n.recur && n.recur.length ? '<div class="card"><h3>주기 반영·유지보수 사항</h3>' + bulletHtml(n.recur, "recur") + "</div>" : "") +
    (n.todo && n.todo.length ? '<div class="card"><h3>다음 작업 · 진행 지시</h3>' + bulletHtml(n.todo, "todo") + "</div>" : "") +
    '<div class="card"><h3>연관 파일</h3>' + listHtml(n.files) + "</div>" +
    (n.tests ? '<div class="card"><h3>테스트</h3>' + listHtml(n.tests, "tests") + "</div>" : "") +
    (n.note ? '<div class="card"><h3>설명 · 비고</h3><div class="note-body">' + fmt(n.note) + "</div></div>" : "");
  if (n.inbox) bindInbox(); // innerHTML 삽입 뒤에야 행 렌더·이벤트 연결 가능
  if (n.changelog) bindChangelog();
  detail.scrollTop = 0;
  if (hl) {
    highlightDetail(detail, hl.trim().toLowerCase());
    const first = detail.querySelector("mark.hl");
    if (first) first.scrollIntoView({ block: "center" });
  }
}

/* ── 개요(초기 화면) ── */
function showOverview() {
  const counts = { done:0, wip:0, plan:0, hold:0 };
  let todoCount = 0, issueCount = 0;
  for (const id in nodeIndex) {
    counts[nodeIndex[id].status]++;
    if (nodeIndex[id].todo) todoCount += nodeIndex[id].todo.length;
    if (nodeIndex[id].issues) issueCount += nodeIndex[id].issues.length;
  }
  const total = Object.values(counts).reduce((a,b)=>a+b, 0);
  const featCount = Object.keys(FEATURES).length;

  // 프로젝트 고유 블록: overviewTop(현황 위) / overviewCards(현황 아래) — 문자열 또는 HTML 반환 함수
  const top = typeof PROJ.overviewTop === "function" ? PROJ.overviewTop() : (PROJ.overviewTop || "");
  const cards = PROJ.overviewCards.map(c =>
    typeof c === "function" ? c()
      : '<div class="card"><h3>' + c.title + "</h3>" + c.html + "</div>").join("");

  document.getElementById("detail").innerHTML =
    '<div class="ov">' +
    '<div class="d-head"><h2>' + (PROJ.overviewTitle || PROJ.icon + " Application Specification Map") + "</h2></div>" +
    '<div class="d-path">' + (PROJ.tagline || "좌측 트리에서 화면을 선택하세요.") + "</div>" +
    top +

    '<div class="card"><h3>현황 <span class="src" style="font-weight:400">카드를 클릭하면 아래에 목록이 표시됩니다</span></h3><div class="stats">' +
      '<div class="stat" data-key="mindmap"><div class="n">🗺️</div><div class="l">화면 구조도</div></div>' +
      '<div class="stat" data-key="all"><div class="n">' + total + '</div><div class="l">' + esc(PROJ.unitLabel) + "</div></div>" +
      '<div class="stat" data-key="done"><div class="n">' + counts.done + '</div><div class="l">🟢 완료</div></div>' +
      '<div class="stat" data-key="wip"><div class="n">' + counts.wip + '</div><div class="l">🟡 개발중</div></div>' +
      '<div class="stat" data-key="plan"><div class="n">' + counts.plan + '</div><div class="l">⚪ 계획중</div></div>' +
      '<div class="stat" data-key="hold"><div class="n">' + counts.hold + '</div><div class="l">⏸️ 보류</div></div>' +
      '<div class="stat" data-key="feat"><div class="n">' + featCount + '</div><div class="l">기능명세 항목</div></div>' +
      (todoCount ? '<div class="stat" data-key="todo"><div class="n">' + todoCount + '</div><div class="l">📌 진행 지시</div></div>' : "") +
      (issueCount ? '<div class="stat" data-key="issues"><div class="n">' + issueCount + '</div><div class="l">⚠️ 이슈</div></div>' : "") +
    '</div><div id="ovList"></div></div>' +

    cards +
    "</div>";

  ovKey = null;
  document.querySelectorAll("#detail .stat[data-key]").forEach(el =>
    el.addEventListener("click", () => ovToggleList(el.dataset.key)));
  document.querySelectorAll(".node-row.selected").forEach(el => el.classList.remove("selected"));
  ovToggleList("mindmap"); // 첫 페이지: 화면 구조도(마인드맵)
}

/* ── 화면 구조도(마인드맵) — 상태·화면모듈·라우트 표시.
   루트→섹션은 가로 한 줄(폭 초과 시 줄바꿈), 그 아래는 세로 들여쓰기 트리 — 가로 스크롤 없음 ── */
function mmChipHtml(n) {
  const st = STATUS[n.status];
  const full = n.id + " " + n.name + (n.route && n.route !== "—" ? " · " + n.route : "") + " — " + st.label;
  return '<span class="mm-node link" data-go="' + esc(n.id) + '" title="' + esc(full) + '">' +
    "<span>" + esc(st.label.split(" ")[0]) + ' <span class="nid">' + esc(n.id) + "</span> " + esc(n.name) + "</span>" +
    (n.route && n.route !== "—" ? '<span class="rt">' + esc(n.route) + "</span>" : "") +
    "</span>";
}
function mmIndentHtml(nodes, depth) {
  const cls = depth === 2 ? "t d2" : depth === 3 ? "t d3" : "t"; // 연결선 굵기 3px→2px→1px
  return '<ul class="' + cls + '">' + nodes.map(n =>
    "<li>" + mmChipHtml(n) + (n.children ? mmIndentHtml(n.children, depth + 1) : "") + "</li>").join("") + "</ul>";
}
function mindmapHtml() {
  const secs = SECTIONS.map(sec =>
    '<li><span class="mm-node sec">' + esc(sec.id) + ". " + esc(sec.name) + "</span>" + mmIndentHtml(sec.nodes, 2) + "</li>").join("");
  return '<div class="hint">화면 구조도 — 섹션은 가로로 펼치고 화면은 아래로 내려가는 구조라 가로 스크롤 없이 한눈에 보입니다. 노드를 클릭하면 상세로 이동. 🟢 완료 · 🟡 개발중 · ⚪ 계획중 · ⏸️ 보류</div>' +
    '<div class="mm"><div class="mm-tree"><span class="mm-node root">' + esc(PROJ.icon + " " + PROJ.name) + '</span><ul class="secs">' + secs + "</ul></div></div>";
}

/* ── 개요 현황 숫자 클릭 → 하단 목록 표시 (행 클릭 시 해당 상세로 이동) ── */
let ovKey = null;
function ovToggleList(key) {
  const box = document.getElementById("ovList");
  if (!box) return;
  document.querySelectorAll("#detail .stat.active").forEach(el => el.classList.remove("active"));
  if (ovKey === key) { ovKey = null; box.innerHTML = ""; return; }  // 같은 카드 재클릭 → 접기
  ovKey = key;
  const card = document.querySelector('#detail .stat[data-key="' + key + '"]');
  if (card) card.classList.add("active");

  /* 모든 목록(화면·모듈/완료/개발중/계획중/보류/기능명세 항목)이 동일한 컬럼 구조를 사용한다 */
  const header = "<tr><th>상태</th><th>ID</th><th>이름</th><th>설명</th><th>단계</th><th>라우트</th><th>위치·화면</th></tr>";
  let html = "";
  if (key === "mindmap") {
    html = mindmapHtml();
  } else if (key === "feat") {
    const rows = Object.keys(FEATURES).map(no => {
      const f = FEATURES[no];
      const nodes = FEAT_NODES[no] || [];
      const dest = nodes.length ? nodes[0] : "";
      const where = nodes.length ? nodes.map(id => id + " " + nodeIndex[id].name).join(", ") : "—";
      const route = dest && nodeIndex[dest].route ? nodeIndex[dest].route : "—";
      return '<tr class="' + (dest ? "rowlink" : "") + '" data-go="' + esc(dest) + '">' +
        "<td class='st'>" + esc(f[2]) + "</td><td class='no'>" + esc(no) + "</td><td>" + esc(f[0]) + "</td>" +
        "<td>" + esc(f[1]) + "</td><td class='st'>" + esc(f[3]) + "</td><td class='no'>" + esc(route) + "</td><td>" + esc(where) + "</td></tr>";
    }).join("");
    html = '<div class="hint">기능명세 전체 ' + Object.keys(FEATURES).length + "건 — 행을 클릭하면 해당 기능이 속한 화면으로 이동합니다. " + esc(FEAT_LEGEND) + "</div>" +
      '<div class="tblwrap"><table class="spec">' + header + rows + "</table></div>";
  } else if (key === "todo") {
    const rows = [];
    for (const id of nodeOrder) {
      const n = nodeIndex[id];
      if (!n.todo) continue;
      for (const t of n.todo) {
        rows.push('<tr class="rowlink" data-go="' + esc(id) + '">' +
          "<td class='no'>" + esc(id) + "</td><td>" + esc(n.name) + "</td><td>" + fmt(t) + "</td></tr>");
      }
    }
    html = '<div class="hint">📌 진행 지시 전체 ' + rows.length + "건 — 행을 클릭하면 해당 화면 상세로 이동합니다.</div>" +
      '<div class="tblwrap"><table class="spec"><tr><th>ID</th><th>' + esc(PROJ.unitLabel) + "</th><th>다음 작업 · 진행 지시</th></tr>" + rows.join("") + "</table></div>";
  } else if (key === "issues") {
    const rows = [];
    for (const id of nodeOrder) {
      const n = nodeIndex[id];
      if (!n.issues) continue;
      for (const t of n.issues) {
        rows.push('<tr class="rowlink" data-go="' + esc(id) + '">' +
          "<td class='no'>" + esc(id) + "</td><td>" + esc(n.name) + "</td><td>" + fmt(t) + "</td></tr>");
      }
    }
    html = '<div class="hint">⚠️ 이슈 전체 ' + rows.length + "건 — 행을 클릭하면 해당 화면 상세로 이동합니다.</div>" +
      '<div class="tblwrap"><table class="spec"><tr><th>ID</th><th>' + esc(PROJ.unitLabel) + "</th><th>이슈</th></tr>" + rows.join("") + "</table></div>";
  } else {
    const ids = nodeOrder.filter(id => key === "all" || nodeIndex[id].status === key);
    const rows = ids.map(id => {
      const n = nodeIndex[id], st = STATUS[n.status];
      const noteRaw = (n.note || "").replace(/[`*]/g, "");
      const desc = noteRaw ? (noteRaw.length > 60 ? noteRaw.slice(0, 60) + "…" : noteRaw) : "—";
      return '<tr class="rowlink" data-go="' + esc(id) + '">' +
        "<td class='st'>" + esc(st.label) + "</td><td class='no'>" + esc(id) + "</td><td>" + esc(n.name) + "</td>" +
        '<td title="' + esc(noteRaw) + '">' + esc(desc) + "</td><td class='st'>—</td>" +
        "<td class='no'>" + esc(n.route || "—") + "</td><td>" + esc(parentPath[id]) + "</td></tr>";
    }).join("");
    const title = key === "all" ? PROJ.unitLabel + " 전체" : STATUS[key].label + " " + PROJ.unitLabel;
    html = '<div class="hint">' + esc(title) + " " + ids.length + "건 — 행을 클릭하면 해당 화면 상세로 이동합니다.</div>" +
      '<div class="tblwrap"><table class="spec">' + header + rows + "</table></div>";
  }
  box.innerHTML = html;
  box.querySelectorAll("tr.rowlink").forEach(tr =>
    tr.addEventListener("click", () => selectNode(tr.dataset.go)));
  box.querySelectorAll(".mm-node.link").forEach(el =>
    el.addEventListener("click", () => selectNode(el.dataset.go)));
  box.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

/* ── 검색 (기능명·설명까지 포함) ── */
function searchText(n) {
  const feats = expandSpec(n.spec).map(no => no + " " + FEATURES[no][0] + " " + FEATURES[no][1]).join(" ");
  const ctrl = (n.controls || []).map(c => c[0] + " " + c[1]).join(" ");
  const inbox = n.inbox ? inboxRows.map(r => r.name + " " + r.desc + " " + r.status + " " + r.prio).join(" ") : "";
  const changelog = n.changelog ? changelogRows.map(r => r.version + " " + r.date + " " + r.type + " " + r.desc).join(" ") : "";
  return (n.id + " " + n.name + " " + (n.route||"") + " " + (n.spec||"") + " " + feats + " " + ctrl + " " + inbox + " " + changelog + " " +
          (n.files||"") + " " + (n.tests||"") + " " + (n.tech||[]).join(" ") + " " + (n.recur||[]).join(" ") + " " +
          (n.todo||[]).join(" ") + " " + (n.issues||[]).join(" ") + " " + (n.note||"")).toLowerCase();
}
function applyFilter(q) {
  q = q.trim().toLowerCase();
  // 자신·조상·자손 중 하나라도 매칭되면 표시 (부모 매칭 시 자손 전체 표시)
  function applyToNode(n, parentMatched) {
    const self = !q || parentMatched || searchText(n).includes(q);
    let childHit = false;
    if (n.children) for (const c of n.children) childHit = applyToNode(c, self) || childHit;
    const visible = self || childHit;
    document.querySelector('.node[data-id="' + n.id + '"]').style.display = visible ? "" : "none";
    return visible;
  }
  for (const sec of SECTIONS) {
    let any = false;
    for (const n of sec.nodes) any = applyToNode(n, false) || any;
    const secEl = document.querySelector('.section[data-sec="' + sec.id + '"]');
    secEl.style.display = any ? "" : "none";
    if (q) secEl.classList.remove("collapsed");
  }
}

/* ── 사이드바 크기 조절(드래그)·숨김(손잡이 클릭) ── */
(function () {
  const layout = document.querySelector(".layout");
  const sidebar = document.getElementById("sidebar");
  const resizer = document.getElementById("resizer");
  const knob = document.getElementById("sidebarKnob");

  knob.addEventListener("click", e => {
    e.stopPropagation();
    const hidden = layout.classList.toggle("nav-hidden");
    knob.textContent = hidden ? "▶" : "◀";
    knob.title = hidden ? "메뉴 트리 펼치기" : "메뉴 트리 숨기기";
  });
  knob.addEventListener("pointerdown", e => e.stopPropagation()); // 손잡이 클릭이 드래그로 새지 않게

  resizer.addEventListener("pointerdown", e => {
    if (layout.classList.contains("nav-hidden")) return;
    e.preventDefault();
    const startX = e.clientX, startW = sidebar.getBoundingClientRect().width;
    resizer.classList.add("dragging");
    resizer.setPointerCapture(e.pointerId);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
    const move = ev => {
      const max = Math.max(280, window.innerWidth * 0.6);
      sidebar.style.width = Math.min(Math.max(startW + ev.clientX - startX, 180), max) + "px";
    };
    const up = () => {
      resizer.classList.remove("dragging");
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
      resizer.removeEventListener("pointermove", move);
      resizer.removeEventListener("pointerup", up);
    };
    resizer.addEventListener("pointermove", move);
    resizer.addEventListener("pointerup", up);
  });
  resizer.addEventListener("dblclick", () => { sidebar.style.width = "300px"; }); // 더블클릭 = 기본 폭 복원
})();

/* ── 전체 검색(헤더) — 결과는 좌측 목록 영역에 표시 ── */
function showResultsView(on) {
  document.getElementById("results").style.display = on ? "flex" : "none";
  document.getElementById("tree").style.display = on ? "none" : "";
  document.getElementById("searchWrap").style.display = on ? "none" : "";
}
function findSnippet(n, q) {
  const fields = [
    ["비고", n.note || ""], ["기술", (n.tech || []).join(" ")],
    ["조작", (n.controls || []).map(c => c[0] + " " + c[1]).join(" ")],
    ["파일", n.files || ""], ["테스트", n.tests || ""], ["점검", (n.recur || []).join(" ")],
    ["이슈", (n.issues || []).join(" ")],
  ];
  for (const [label, raw] of fields) {
    const txt = raw.replace(/[`*]/g, "");
    const i = txt.toLowerCase().indexOf(q);
    if (i >= 0) {
      const s = Math.max(0, i - 18), e = Math.min(txt.length, i + q.length + 40);
      return label + ": " + (s > 0 ? "…" : "") + txt.slice(s, e) + (e < txt.length ? "…" : "");
    }
  }
  return "";
}
function globalSearch(q) {
  q = q.trim().toLowerCase();
  if (!q) { showResultsView(false); return; }
  const layout = document.querySelector(".layout");
  if (layout.classList.contains("nav-hidden")) document.getElementById("sidebarKnob").click(); // 숨김 상태면 펼침

  const nodeHits = nodeOrder.filter(id => searchText(nodeIndex[id]).includes(q));
  const featHits = Object.keys(FEATURES).filter(no =>
    (no + " " + FEATURES[no][0] + " " + FEATURES[no][1]).toLowerCase().includes(q));

  let html = "";
  if (nodeHits.length) {
    html += '<div class="res-group">화면·모듈 (' + nodeHits.length + ")</div>" + nodeHits.map(id => {
      const n = nodeIndex[id];
      const snip = findSnippet(n, q);
      return '<div class="res-row" data-go="' + esc(id) + '"><div class="top">' +
        '<span class="dot ' + STATUS[n.status].cls + '" title="' + esc(STATUS[n.status].label) + '"></span>' +
        '<span class="nm"><span class="nid">' + esc(id) + "</span>" + esc(n.name) + "</span>" +
        (n.route && n.route !== "—" ? '<span class="rt">' + esc(n.route) + "</span>" : "") + "</div>" +
        (snip ? '<div class="snip" title="' + esc(snip) + '">' + esc(snip) + "</div>" : "") + "</div>";
    }).join("");
  }
  if (featHits.length) {
    html += '<div class="res-group">기능명세 (' + featHits.length + ")</div>" + featHits.map(no => {
      const f = FEATURES[no];
      const dest = (FEAT_NODES[no] || [])[0] || "";
      const where = dest ? dest + " " + nodeIndex[dest].name : "";
      return '<div class="res-row" data-go="' + esc(dest) + '"><div class="top">' +
        '<span class="nm"><span class="nid">' + esc(no) + "</span>" + esc(f[0]) + " " + esc(f[2]) + "</span>" +
        (where ? '<span class="rt">→ ' + esc(where) + "</span>" : "") + "</div>" +
        '<div class="snip">' + esc(f[1]) + "</div></div>";
    }).join("");
  }
  if (!html) html = '<div class="res-group">검색 결과가 없습니다.</div>';
  document.getElementById("resultsCount").textContent = "화면 " + nodeHits.length + "건 · 기능 " + featHits.length + "건";
  const list = document.getElementById("resultsList");
  list.innerHTML = html;
  list.querySelectorAll(".res-row").forEach(el => el.addEventListener("click", () => {
    if (!el.dataset.go) return;
    list.querySelectorAll(".res-row.selected").forEach(x => x.classList.remove("selected"));
    el.classList.add("selected");
    selectNode(el.dataset.go, q);
  }));
  showResultsView(true);
}
document.getElementById("gsearch").addEventListener("input", e => globalSearch(e.target.value));
document.getElementById("gsBack").addEventListener("click", () => {
  document.getElementById("gsearch").value = "";
  showResultsView(false);
});
document.getElementById("gsClear").addEventListener("click", () => {
  document.getElementById("gsearch").value = "";
  showResultsView(false);
});

/* ── 토스트 ── */
let toastTimer = null;
function toast(msg, ms) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), ms || 5000);
}

/* ── 문서 변경 이력: PROJECT.history(구조화된 {date, summary}[])가 있으면 그대로 쓰고,
   없으면 PROJECT.updated의 누적 문자열(" + "로 이어붙인 레거시 형식)을 항목별로 쪼갠다.
   각 항목 텍스트 안에 YYYY-MM-DD가 있으면 그 날짜를, 없으면 문자열 맨 앞의 날짜를 쓴다.
   레거시 문자열은 오래된 항목이 앞, 최신 항목이 뒤에 이어붙는 구조라 최신순으로 뒤집는다. ── */
function historyEntries() {
  if (Array.isArray(PROJ.history) && PROJ.history.length) {
    return PROJ.history.map(h => ({ date: h.date || "", text: h.summary || h.text || "" }));
  }
  const raw = (PROJ.updated || "").trim();
  if (!raw) return [];
  const leadMatch = raw.match(/^\d{4}-\d{2}-\d{2}/);
  const leadDate = leadMatch ? leadMatch[0] : "";
  const body = leadDate ? raw.slice(leadDate.length).replace(/^[\s:—-]*/, "") : raw;
  return body.split(/\s\+\s/).map(s => s.trim()).filter(Boolean)
    .map(text => {
      const m = text.match(/\d{4}-\d{2}-\d{2}/);
      return { date: m ? m[0] : leadDate, text };
    })
    .reverse();
}

function openHistoryModal() {
  const entries = historyEntries();
  document.getElementById("historyTitle").textContent = "📜 문서 변경 이력 (" + entries.length + "건)";
  const rows = entries.map(e =>
    "<tr><td class='no'>" + esc(e.date || "—") + "</td><td>" + fmt(e.text) + "</td></tr>").join("");
  document.getElementById("historyTable").innerHTML =
    "<tr><th>날짜</th><th>내용</th></tr>" + (rows || "<tr><td colspan='2'>이력이 없습니다.</td></tr>");
  document.getElementById("historyModal").hidden = false;
}
function closeHistoryModal() { document.getElementById("historyModal").hidden = true; }
(function () {
  const overlay = document.getElementById("historyModal");
  document.getElementById("historyClose").addEventListener("click", closeHistoryModal);
  overlay.addEventListener("click", e => { if (e.target === overlay) closeHistoryModal(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !overlay.hidden) closeHistoryModal(); });
})();

/* ── 헤더: 프로젝트 제목·최종 갱신·서비스 버튼 (PROJECT 설정 기반) ── */
(function () {
  document.title = PROJ.title;
  const h1 = document.getElementById("projTitle");
  h1.textContent = PROJ.title;
  h1.style.cursor = "pointer";
  h1.title = "개요로 돌아가기";
  h1.addEventListener("click", showOverview);

  const histEntries = historyEntries();
  document.getElementById("metaUpdated").textContent =
    histEntries.length ? "최종 갱신: " + (histEntries[0].date || "") : "";
  const btnHistory = document.getElementById("btnHistory");
  if (histEntries.length) btnHistory.addEventListener("click", openHistoryModal);
  else btnHistory.style.display = "none";

  if (PROJ.css) { // 프로젝트 고유 스타일(개요 알림 블록 등) 주입
    const st = document.createElement("style");
    st.textContent = PROJ.css;
    document.head.appendChild(st);
  }

  // 브라우저는 .bat을 직접 실행할 수 없어 커스텀 프로토콜로 위임 —
  // specmap-run:<프로젝트명>/<run|stop> → D:\Projects\_shared\spec-map\run-dispatch.bat →
  // d:\Projects\<프로젝트명>\app_run.bat / app_stop.bat (최초 1회 docs/spec-map-service-protocol.reg 등록 필요)
  const REG_HINT = "콘솔 창이 아예 뜨지 않으면 docs/spec-map-service-protocol.reg 를 먼저 더블클릭해 등록하세요.";
  const btnRun = document.getElementById("btnRun");
  const runProto = PROJ.runProtocol || (PROJ.service ? "specmap-run:" + PROJ.name + "/run" : "");
  if (runProto) {
    btnRun.title = PROJ.runTitle || "프로젝트 루트의 app_run.bat 실행 (최초 1회 docs/spec-map-service-protocol.reg 등록 필요)";
    btnRun.addEventListener("click", () => {
      location.href = runProto;
      toast(PROJ.runToast || ("서비스 시작 요청 — 빌드/기동까지 시간이 걸릴 수 있습니다. " + REG_HINT), 8000);
    });
  } else btnRun.style.display = "none";

  const btnStop = document.getElementById("btnStop");
  const stopProto = PROJ.stopProtocol || (PROJ.service ? "specmap-run:" + PROJ.name + "/stop" : "");
  if (stopProto) {
    btnStop.title = PROJ.stopTitle || "프로젝트 루트의 app_stop.bat 실행 — 서비스 종료";
    btnStop.addEventListener("click", () => {
      location.href = stopProto;
      toast(PROJ.stopToast || ("서비스 종료 요청. " + REG_HINT), 6000);
    });
  } else btnStop.style.display = "none";

  const btnWeb = document.getElementById("btnWeb");
  if (PROJ.webUrl) {
    btnWeb.title = PROJ.webTitle || ("새 브라우저 창으로 " + PROJ.webUrl + " 열기");
    btnWeb.addEventListener("click", async (evt) => {
      // 열기 전에 서비스 생존 확인 (file:// 에서도 localhost no-cors probe는 동작함)
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 2500);
        await fetch(PROJ.webUrl, { mode: "no-cors", cache: "no-store", signal: ctl.signal });
        clearTimeout(timer);
        if (PROJ.webPopup === false) { // 모바일 앱이 아닌 프로젝트(API 문서 등)는 일반 새 탭으로
          window.open(PROJ.webUrl, "_blank");
          toast("웹뷰 열기", 3000);
          return;
        }
        // 갤럭시 S23 울트라 브라우저 뷰포트 크기(412×915)로 고정한 새 창 — 북마크바 없는 팝업 스타일로 열림
        // 클릭 지점의 절대 화면 좌표(screenX/Y, 다중 모니터 오프셋 포함)를 기준으로 배치 → 클릭한 모니터에 뜸
        const vw = 412, vh = 915;
        const left = Math.round(evt.screenX - vw / 2);
        const top = Math.round(evt.screenY - vh / 2);
        const win = window.open(
          PROJ.webUrl, "_blank",
          `popup=yes,width=${vw},height=${vh},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no,scrollbars=yes,resizable=no,noopener`
        );
        if (win) {
          // 주소창 등 브라우저 자체 UI만큼 창을 보정해 실제 뷰포트가 목표 크기(412×915)와 일치하도록 함
          setTimeout(() => {
            const dw = vw - win.innerWidth;
            const dh = vh - win.innerHeight;
            if (dw || dh) win.resizeBy(dw, dh);
          }, 200);
        }
        toast("웹뷰 열기 — 앱 로딩까지 수 초 걸릴 수 있습니다.", 4000);
      } catch {
        toast("서비스에 연결할 수 없습니다 — \"▶ 서비스 시작\"을 먼저 누르고, 콘솔 창의 빌드가 끝난 뒤 다시 시도하세요. 콘솔 창을 닫으면 서비스가 종료됩니다.", 8000);
      }
    });
  } else btnWeb.style.display = "none";

  // 사이트 관리자(/admin 등 운영자 전용 웹) — 웹뷰 실행과 달리 모바일 뷰포트
  // 팝업이 아니라 일반 새 탭으로 연다(관리자 화면은 데스크톱 폭 UI가 기본).
  const btnAdmin = document.getElementById("btnAdmin");
  if (PROJ.adminUrl) {
    btnAdmin.title = PROJ.adminTitle || ("새 탭으로 " + PROJ.adminUrl + " 열기");
    btnAdmin.addEventListener("click", async () => {
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 2500);
        await fetch(PROJ.webUrl || PROJ.adminUrl, { mode: "no-cors", cache: "no-store", signal: ctl.signal });
        clearTimeout(timer);
        window.open(PROJ.adminUrl, "_blank");
        toast("관리자 페이지 열기", 3000);
      } catch {
        toast("서비스에 연결할 수 없습니다 — \"▶ 서비스 시작\"을 먼저 누르고, 콘솔 창의 빌드가 끝난 뒤 다시 시도하세요. 콘솔 창을 닫으면 서비스가 종료됩니다.", 8000);
      }
    });
  } else btnAdmin.style.display = "none";

  // "실행" 드롭다운 토글 — 바깥 클릭/Esc/항목 클릭 시 닫힘
  const runMenuBtn = document.getElementById("runMenuBtn");
  const runMenuPanel = document.getElementById("runMenuPanel");
  if (runMenuBtn && runMenuPanel) {
    runMenuBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = runMenuPanel.hasAttribute("hidden");
      if (willOpen) runMenuPanel.removeAttribute("hidden");
      else runMenuPanel.setAttribute("hidden", "");
      runMenuBtn.setAttribute("aria-expanded", String(willOpen));
    });
    document.addEventListener("click", (e) => {
      const clickedItem = e.target.closest(".menu-item");
      const clickedOutside = !runMenuPanel.contains(e.target) && e.target !== runMenuBtn;
      if (clickedItem || clickedOutside) {
        runMenuPanel.setAttribute("hidden", "");
        runMenuBtn.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !runMenuPanel.hasAttribute("hidden")) {
        runMenuPanel.setAttribute("hidden", "");
        runMenuBtn.setAttribute("aria-expanded", "false");
        runMenuBtn.focus();
      }
    });
  }
})();

/* ── 프로젝트 전환 드롭다운 — 목록은 sync.bat이 생성하는 spec-map-projects.js ── */
(function () {
  const sel = document.getElementById("projSelect");
  const projects = typeof SPEC_MAP_PROJECTS !== "undefined" ? SPEC_MAP_PROJECTS : [];
  if (!projects.length) { sel.style.display = "none"; return; }
  for (const p of projects) {
    const o = document.createElement("option");
    o.value = p.path;
    o.textContent = p.name;
    if (p.name === PROJ.name) o.selected = true;
    sel.appendChild(o);
  }
  sel.addEventListener("change", () => {
    const url = "file:///" + sel.value.replace(/\\/g, "/");
    window.open(url, "_blank");
    // 현재 창은 그대로 유지되므로 드롭다운 선택을 현재 프로젝트로 되돌린다
    for (const o of sel.options) o.selected = o.textContent === PROJ.name;
  });
})();

/* ── 초기화 ── */
renderTree();
showOverview();
document.getElementById("search").addEventListener("input", e => applyFilter(e.target.value));
