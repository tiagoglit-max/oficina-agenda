"use strict";
const $ = (id) => document.getElementById(id),
  app = $("app"),
  nav = $("nav");
const ST = ["Agendado", "Confirmado", "Em serviço", "Concluído"];
const CL = ["wait", "ok", "run", "done"];
const stat = (a) =>
  a.canceled
    ? ["off", "Cancelado"]
    : a.rescheduled && a.status === 0
      ? ["re", "Remarcado"]
      : [CL[a.status], ST[a.status]];
const HOURS = [
  "07:00",
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
];
const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const money = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const iso = (d) =>
  d.getFullYear() +
  "-" +
  String(d.getMonth() + 1).padStart(2, "0") +
  "-" +
  String(d.getDate()).padStart(2, "0");
const date = (s) => new Date(s + "T12:00");
const br = (s) =>
  date(s).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
const wd = (s) => date(s).getDay();
const add = (s, n) => {
  const d = date(s);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const btn = (a, t, c = "", x = "") =>
  `<button type="button" class="${c}" data-a="${a}" ${x}>${t}</button>`;
const chips = (a, list, cur) =>
  `<div class="chips">${list.map(([k, t]) => btn(a, t, k === cur ? "sel" : "", `data-v="${k}"`)).join("")}</div>`;
const plate = (p) => `<span class="plate"><small>BRASIL</small><b>${esc(p)}</b></span>`;

const IC = {
  oil: '<g class="a-drop"><path d="M24 5C24 5 11 20 11 29a13 13 0 0 0 26 0C37 20 24 5 24 5z"/></g><path d="M17 31a7 7 0 0 0 7 7"/>',
  align:
    '<path d="M7 6v36M41 6v36"/><g class="a-tilt"><rect x="16" y="9" width="16" height="30" rx="5"/><path d="M20 17h8M20 24h8M20 31h8"/></g>',
  balance:
    '<g class="a-spin"><circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="4"/><path d="M24 7v13M24 28v13M7 24h13M28 24h13"/><rect class="f" x="22" y="2" width="4" height="7" rx="1"/></g>',
  susp: '<path d="M12 5h24M12 43h24"/><path class="a-spring" d="M24 5v5l-11 4 22 6-22 6 22 6-11 4v7"/>',
  tire: '<g class="a-spin"><circle cx="24" cy="24" r="18" style="stroke-width:6" stroke-dasharray="7 5"/></g><circle cx="24" cy="24" r="9"/><circle cx="24" cy="24" r="2"/>',
  brake:
    '<g class="a-spin"><circle cx="21" cy="24" r="16"/><circle cx="21" cy="24" r="4"/><circle cx="21" cy="24" r="10" stroke-dasharray="2 5"/></g><g class="a-clamp"><path d="M35 9h8v30h-8"/></g>',
  wrench:
    '<g class="a-swing"><path d="M30 6a10 10 0 0 0-9 14L7 34a4 4 0 0 0 7 7l14-14a10 10 0 0 0 14-9l-6 5-6-2-2-6 5-6z"/></g>',
};
const norm = (s) =>
  String(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
function icon(n) {
  n = norm(n);
  const k = /oleo|filtro/.test(n)
    ? "oil"
    : /alinh/.test(n)
      ? "align"
      : /balanc/.test(n)
        ? "balance"
        : /suspens|amortec/.test(n)
          ? "susp"
          : /pneu|montagem|roda/.test(n)
            ? "tire"
            : /freio|pastilha/.test(n)
              ? "brake"
              : "wrench";
  return `<svg class="ic" viewBox="0 0 48 48" aria-hidden="true">${IC[k]}</svg>`;
}

const NOME = (typeof BRAND !== "undefined" && BRAND.nome) || "Sua Oficina";
document.title = NOME;
let logoSeen = false,
  openMedia = null,
  M = {},
  ph = {},
  editCar = null,
  draft = {},
  booted = false,
  entry = "home",
  flash = "",
  sb,
  user = null,
  D = null,
  adm = false,
  tab = "inicio",
  at = "agenda",
  view = "dia",
  day = iso(new Date()),
  mode = "entrar",
  pick = {},
  edit = null,
  ask = null,
  msg = "",
  q = "";

/* ---------- dados ---------- */
async function run(query) {
  const { data, error } = await query;
  if (error) throw error;
  return data;
}
async function load() {
  const since = add(iso(new Date()), -60);
  const [profiles, vehicles, services, settings, appts, notices, busy, sp] = await Promise.all([
    run(sb.from("profiles").select("*").order("name")),
    run(sb.from("vehicles").select("*").order("id")),
    run(sb.from("services").select("*").order("id")),
    run(sb.from("settings").select("*").single()),
    run(sb.from("appointments").select("*").gte("day", since).order("day").order("hour")),
    run(sb.from("notices").select("*").order("id", { ascending: false }).limit(50)),
    run(sb.rpc("busy", { from_day: iso(new Date()) })),
    run(sb.from("service_photos").select("id,appointment_id,caption,created_at").order("id")),
  ]);
  D = {
    profiles,
    vehicles,
    services,
    settings,
    appts,
    notices,
    busy,
    sp,
    me: profiles.find((p) => p.id === user.id),
  };
  if (!D.me) {
    D = null;
    const err = new Error("Esta conta não tem cadastro no sistema.");
    err.noProfile = true;
    throw err;
  }
}
// cadastro com carro: se a conta só pôde entrar depois (confirmação de e-mail), o carro é gravado no primeiro acesso
async function claimPending() {
  try {
    const p = JSON.parse(localStorage.getItem("pendveh") || "null");
    if (!p || !user.email || p.email !== String(user.email).toLowerCase()) return;
    localStorage.removeItem("pendveh");
    if (mine(D.vehicles).some((v) => v.plate === p.plate)) return;
    await run(
      sb
        .from("vehicles")
        .insert({
          owner: user.id,
          model: p.model,
          plate: p.plate,
          ...(p.photo ? { photo: p.photo } : {}),
        }),
    );
    D.vehicles = await run(sb.from("vehicles").select("*").order("id"));
  } catch (e) {}
}
async function loadMedia(id) {
  try {
    M[id] = await run(
      sb
        .from("service_photos")
        .select("id,photo,caption,created_at")
        .eq("appointment_id", id)
        .order("id"),
    );
  } catch (e) {
    msg = fe(e.message);
    M[id] = [];
  }
}
async function refresh() {
  try {
    await load();
    await claimPending();
    if (entry === "staff" && !D.me.is_admin) {
      flash = "Este acesso é só para a equipe da oficina.";
      await sb.auth.signOut();
      return;
    }
  } catch (e) {
    if (e.noProfile) {
      flash =
        "Esta conta não tem cadastro no sistema. Se for a conta da equipe, rode o 2-ativar-equipe.sql no Supabase. Se for de cliente, crie a conta pelo app.";
      await sb.auth.signOut();
      return;
    }
    msg = authMsg(e.message);
  }
  render();
}
// traduz erros do login e da conexão
const authMsg = (m) =>
  /Invalid login credentials/i.test(m)
    ? "E-mail ou senha incorretos."
    : /Email not confirmed/i.test(m)
      ? "E-mail ainda não confirmado. Confirme pelo link enviado ao seu e-mail."
      : /already registered|already been registered/i.test(m)
        ? "Esse e-mail já tem conta. Toque em Entrar."
        : /Failed to fetch|NetworkError|Load failed/i.test(m)
          ? "Sem conexão com o Supabase. Confira a internet e o arquivo config.js. Toque em Testar conexão na tela inicial."
          : /Invalid API key|No API key|apikey/i.test(m)
            ? "Chave do Supabase inválida. Confira o arquivo config.js."
            : /rate limit|too many|security purposes/i.test(m)
              ? "Muitas tentativas. Espere alguns minutos e tente de novo."
              : /Password should be|at least 6/i.test(m)
                ? "A senha precisa ter pelo menos 6 caracteres."
                : /Database error|relation .* does not exist|schema cache/i.test(m)
                  ? "O banco ainda não foi criado ou está incompleto. Rode o arquivo 1-banco-do-zero.sql no Supabase."
                  : m;
// executa uma alteração, recarrega e mostra erro do banco, se houver
const fe = (m) =>
  /relation .* does not exist|schema cache|Could not find the table/i.test(m)
    ? "O banco ainda não foi criado. Rode o arquivo 1-banco-do-zero.sql no Supabase."
    : /vehicles_owner_plate_key|duplicate key/.test(m)
    ? "Essa placa já está cadastrada."
    : /vehicles_plate_check/.test(m)
      ? "Placa inválida. Use ABC1D23 ou ABC1234."
      : /(vehicles|service_photos)_photo_check/.test(m)
        ? "Não foi possível salvar essa foto. Tente outra."
        : m;
async function act(query) {
  msg = "";
  try {
    await run(query);
  } catch (e) {
    msg = fe(e.message);
    await refresh();
    return false;
  }
  await refresh();
  return true;
}

const by = (list, id) => list.find((x) => String(x.id) === String(id));
const mine = (list) => list.filter((x) => x.owner === user.id);
const days = () => {
  const a = [];
  let d = iso(new Date());
  for (let i = 0; i < 90 && a.length < 12; i++) {
    d = add(d, 1);
    if (D.settings.days.includes(wd(d))) a.push(d);
  }
  return a;
};
const slots = (d) => D.settings.hours.filter((t) => wd(d) !== 6 || t < D.settings.sat).sort();
const full = (d, t) =>
  D.busy.filter((b) => b.day === d && b.hour === t).reduce((n, b) => n + Number(b.total), 0) >=
  D.settings.cap;
const what = (a) =>
  `${by(D.services, a.service_id).name} (placa ${by(D.vehicles, a.vehicle_id).plate}) em ${br(a.day)} às ${a.hour}`;
const open = (a) => !a.canceled && a.status < 3;

/* ---------- peças ---------- */
const CARICON =
  '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 30l3-10a4 4 0 0 1 4-3h22a4 4 0 0 1 4 3l3 10v8h-5v-4H11v4H6z"/><circle cx="14" cy="28" r="2"/><circle cx="34" cy="28" r="2"/></svg>';
const thumb = (v, c = "") =>
  v.photo
    ? `<img class="vph ${c}" src="${esc(v.photo)}" alt="Foto do veículo ${esc(v.plate)}">`
    : `<div class="vph ${c}" aria-hidden="true">${CARICON}</div>`;
function shrink(file, max = 640) {
  return new Promise((ok, no) => {
    const u = URL.createObjectURL(file),
      i = new Image();
    i.onload = () => {
      const k = Math.min(1, max / Math.max(i.width, i.height)),
        c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(i.width * k));
      c.height = Math.max(1, Math.round(i.height * k));
      const x = c.getContext("2d");
      x.fillStyle = "#fff";
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(i, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      let q = 0.75,
        d = c.toDataURL("image/jpeg", q);
      while (d.length > 140000 && q > 0.35) {
        q -= 0.1;
        d = c.toDataURL("image/jpeg", q);
      }
      d.length > 149000 || !d.startsWith("data:image/jpeg;base64,") ? no() : ok(d);
    };
    i.onerror = () => {
      URL.revokeObjectURL(u);
      no();
    };
    i.src = u;
  });
}
function showPrev(k, d, err) {
  const el = document.getElementById("pv-" + k);
  if (!el) return;
  el.hidden = false;
  el.innerHTML = d
    ? `<img class="vph big" src="${esc(d)}" alt="Prévia da foto">`
    : `<span class="err">${esc(err)}</span>`;
}
const vrow = (v) =>
  `<div class="vrow">${thumb(v)}<div style="min-width:0">${plate(v.plate)}<div>${esc(v.model)}</div><div class="chips">${btn("vedit", "Editar", "", `data-v="${v.id}"`)}${btn("rmcar", ask === "v" + v.id ? "Toque para confirmar" : "Remover", "", `data-v="${v.id}"`)}</div></div></div>${editCar === v.id ? vform(v) : ""}`;
const vform = (v) =>
  `<form class="vform vedit" data-id="${v.id}"><h3>Corrigir veículo</h3><label>Modelo e ano<input name="model" required maxlength="60" value="${esc(v.model)}"></label><label>Placa<input name="plate" required maxlength="8" value="${esc(v.plate)}"></label><label>${v.photo ? "Trocar a foto" : "Foto do veículo"} (opcional)<input type="file" accept="image/*" data-ph="edit"></label><div id="pv-edit" ${v.photo ? "" : "hidden"}>${v.photo ? `<img class="vph big" src="${esc(v.photo)}" alt="Foto atual">` : ""}</div>${v.photo ? '<label><input type="checkbox" name="rmphoto">Remover a foto atual</label>' : ""}<div class="chips"><button class="p">Salvar correção</button>${btn("vcancel", "Cancelar")}</div></form>`;
const phone10 = (t) => {
  const n = String(t || "").replace(/\D/g, "");
  return n.length >= 10 && n.length <= 11 ? n : null;
};

function zap(a) {
  const p = by(D.profiles, a.owner);
  let n = (p.phone || "").replace(/\D/g, "");
  if (n.length === 10 || n.length === 11) n = "55" + n;
  const t = a.canceled
    ? "Seu agendamento foi cancelado: "
    : a.rescheduled && a.status === 0
      ? "Seu agendamento foi remarcado: "
      : [
          "Recebemos seu pedido: ",
          "Lembrete do seu agendamento: ",
          "Seu veículo está em serviço: ",
          "Serviço concluído, pode retirar o veículo: ",
        ][a.status];
  return `<a class="wa" target="_blank" rel="noopener" href="https://wa.me/${n}?text=${encodeURIComponent("Oficina Agenda. " + t + what(a) + ".")}">Avisar no WhatsApp</a>`;
}
function picker(skip) {
  // datas e horários
  const d = pick.day;
  return `<h3>Data</h3><div class="days">${days()
    .map((x) => btn("pday", br(x).replace(",", "<br>"), d === x ? "sel" : "", `data-v="${x}"`))
    .join("")}</div>
  <h2>Horário</h2>${
    d
      ? `<div class="grid">${slots(d)
          .map((t) =>
            btn(
              "phour",
              t,
              pick.hour === t ? "sel" : "",
              `data-v="${t}" ${full(d, t) ? "disabled" : ""}`,
            ),
          )
          .join("")}</div>`
      : '<div class="mut">Escolha a data.</div>'
  }`;
}

function mediaBlock(a, staff) {
  const n = (D.sp || []).filter((x) => x.appointment_id === a.id).length;
  if (!staff && !n) return "";
  let h = `<div class="chips">${btn("media", `${staff ? "Fotos do serviço" : "Ver fotos do serviço"} (${n})`, openMedia === a.id ? "sel" : "", `data-v="${a.id}"`)}</div>`;
  if (openMedia !== a.id) return h;
  const L = M[a.id];
  h += !L
    ? '<div class="mut">Carregando fotos…</div>'
    : L.length
      ? `<div class="sgrid">${L.map((x) => `<figure class="sph"><img src="${esc(x.photo)}" alt="Foto do serviço"><figcaption>${x.caption ? esc(x.caption) : '<span class="mut">Sem descrição</span>'}</figcaption>${staff ? btn("delph", ask === "p" + x.id ? "Toque para confirmar" : "Excluir foto", "", `data-v="${x.id}"`) : ""}</figure>`).join("")}</div>`
      : '<div class="mut">Nenhuma foto ainda.</div>';
  if (staff)
    h += `<form class="vform svcf" data-id="${a.id}"><label>Foto do serviço ou da peça trocada<input type="file" accept="image/*" data-ph="svc"></label><div id="pv-svc" hidden></div><label>O que foi feito (opcional)<input name="caption" maxlength="200" placeholder="Ex.: Troca das pastilhas dianteiras"></label><button class="p">Adicionar foto</button></form>`;
  return h;
}
function card(a, staff) {
  const s = by(D.services, a.service_id),
    v = by(D.vehicles, a.vehicle_id),
    k = `data-v="${a.id}"`,
    p = by(D.profiles, a.owner);
  const canMove = open(a) && (staff || a.status < 2);
  const [sc, sl] = stat(a);
  return `<div class="card st s-${sc}"><div class="row"><h3>${staff ? a.hour + " · " : ""}${esc(s.name)}</h3><span class="badge">${sl}</span></div>
  <div class="vline">${v.photo ? thumb(v, "s") : ""}<div class="mut">${br(a.day)} às ${a.hour} · placa ${esc(v.plate)}${a.canceled ? " · Cancelado" : ""}</div></div>${staff ? `<div>${esc(p.name)} · ${esc(p.phone)}</div>` : ""}
  ${a.canceled ? "" : `<div class="steps">${ST.map((n, i) => (staff && open(a) && i > a.status ? `<button type="button" class="stp k${i}" data-a="setst" data-v="${a.id}:${i}" aria-label="Marcar como ${n}">${n}</button>` : `<span class="k${i} ${i <= a.status ? "on" : ""}">${n}</span>`)).join("")}</div>${staff && open(a) ? '<div class="mut" style="margin:-6px 0 8px;font-size:12px">Toque numa etapa para marcar.</div>' : ""}`}
  <div class="chips">${staff && open(a) ? btn("next", ["Confirmar", "Iniciar serviço", "Concluir"][a.status], "p", k) : ""}${canMove ? btn("move", "Remarcar", "", k) + btn("cancel", ask === "c" + a.id ? "Toque para confirmar" : "Cancelar", "", k) : ""}</div>
  ${edit === a.id ? picker() + `<div class="chips">${btn("savemove", "Salvar novo horário", "p", k)}</div>` : ""}${mediaBlock(a, staff)}${staff ? zap(a) : ""}</div>`;
}

/* ---------- cliente ---------- */
const client = {
  inicio() {
    const cars = mine(D.vehicles).filter((v) => v.active),
      next = mine(D.appts).find((a) => open(a) && a.day >= iso(new Date()));
    return `<h2>Próximo serviço</h2>${next ? card(next) : '<div class="card">Nenhum serviço marcado.</div>'}${btn("tab", "Agendar serviço", "p", 'data-v="agendar" style="width:100%"')}
    <h2>Meus veículos</h2>${cars.length ? `<div class="card">${cars.map(vrow).join("")}</div>` : '<div class="card mut">Nenhum veículo cadastrado.</div>'}
    <form class="card" id="car"><h3>Cadastrar veículo</h3><label>Modelo e ano<input name="model" required maxlength="60"></label><label>Placa<input name="plate" required maxlength="8" placeholder="ABC1D23"></label><label>Foto do veículo (opcional)<input type="file" accept="image/*" data-ph="new"></label><div id="pv-new" hidden></div><button class="p">Salvar veículo</button></form>`;
  },
  conta() {
    return `<h2>Meus dados</h2><form class="card" id="me"><label>Nome<input name="name" required maxlength="80" value="${esc(D.me.name)}"></label><label>WhatsApp com DDD<input name="phone" inputmode="numeric" required maxlength="20" value="${esc(D.me.phone)}"></label><button class="p">Salvar dados</button></form>${user.email ? `<p class="mut">E-mail de acesso: ${esc(user.email)}. Para trocar o e-mail, fale com a oficina.</p>` : ""}
    <h2>Excluir minha conta</h2><div class="zone"><p style="margin-top:0">Apaga seu cadastro, seus veículos e seus agendamentos. Não dá para desfazer.</p>${btn("delme", ask === "delme" ? "Toque de novo para excluir para sempre" : "Excluir minha conta", "danger" + (ask === "delme" ? " on" : ""))}</div>`;
  },
  servicos() {
    return `<h2>Nossos serviços</h2><div class="svcs">${D.services
      .filter((s) => s.active)
      .map(
        (s) =>
          `<div class="tile"><div class="icbox">${icon(s.name)}</div><h3>${esc(s.name)}</h3><div class="mut">cerca de ${s.minutes} min</div>${btn("serv", "Agendar", "p", `data-v="${s.id}"`)}</div>`,
      )
      .join(
        "",
      )}</div><p class="mut">Os valores são combinados com a oficina no atendimento. Aqui você só agenda.</p>`;
  },
  agendar() {
    const cars = mine(D.vehicles).filter((v) => v.active);
    if (!cars.length)
      return `<h2>Agendar</h2><div class="card">Cadastre um veículo antes de agendar.<div class="chips">${btn("tab", "Cadastrar veículo", "p", 'data-v="inicio"')}</div></div>`;
    if (!by(cars, pick.car)) pick.car = cars[0].id;
    return `<h2>Agendar</h2><label>Veículo<select id="selcar">${cars.map((c) => `<option value="${c.id}" ${String(c.id) === String(pick.car) ? "selected" : ""}>${esc(c.plate)} · ${esc(c.model)}</option>`).join("")}</select></label>
    <label>Serviço<select id="selserv"><option value="">Escolha o serviço</option>${D.services
      .filter((s) => s.active)
      .map(
        (s) =>
          `<option value="${s.id}" ${String(s.id) === String(pick.serv) ? "selected" : ""}>${esc(s.name)}</option>`,
      )
      .join("")}</select></label>
    ${picker()}<div class="chips">${btn("book", "Confirmar agendamento", "p")}</div>`;
  },
  historico() {
    const l = mine(D.appts).slice().reverse();
    return `<h2>Meus serviços</h2>${l.length ? l.map((a) => card(a)).join("") : '<div class="card">Seus agendamentos aparecem aqui.</div>'}`;
  },
  avisos() {
    return `<h2>Confirmações e avisos</h2>${D.notices.length ? D.notices.map((n) => `<div class="card">${esc(n.body)}<div class="mut">${new Date(n.created_at).toLocaleString("pt-BR")}</div></div>`).join("") : '<div class="card">Nenhum aviso ainda.</div>'}`;
  },
};

/* ---------- oficina ---------- */
const onDay = (d) => D.appts.filter((a) => a.day === d && !a.canceled);
const list = (d) =>
  D.appts
    .filter((a) => a.day === d)
    .map((a) => card(a, true))
    .join("") || '<div class="card mut">Nenhum agendamento neste dia.</div>';
const cell = (d) =>
  btn(
    "day",
    `${+d.slice(8)}<small>${onDay(d).length || "–"}</small>`,
    d === day ? "sel" : "",
    `data-v="${d}" aria-label="${br(d)}: ${onDay(d).length} agendamentos"`,
  );
const staff = {
  agenda() {
    let body;
    const head = `<div class="row">${btn("shift", "‹", "", 'data-v="-1" aria-label="Anterior"')}<b>${view === "mes" ? date(day).toLocaleDateString("pt-BR", { month: "long", year: "numeric" }) : br(day)}</b>${btn("shift", "›", "", 'data-v="1" aria-label="Próximo"')}</div>`;
    if (view === "dia") body = list(day);
    else if (view === "semana") {
      const m = add(day, -((wd(day) + 6) % 7));
      body = `<div class="cal">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<div><div class="mut">${WD[wd(add(m, i))]}</div>${cell(add(m, i))}</div>`).join("")}</div><h2>${br(day)}</h2>${list(day)}`;
    } else {
      const f = day.slice(0, 8) + "01";
      let h = WD.map((w) => `<div class="mut">${w}</div>`).join("") + "<div></div>".repeat(wd(f));
      for (let d = f; d.slice(0, 7) === day.slice(0, 7); d = add(d, 1)) h += cell(d);
      body = `<div class="cal">${h}</div><h2>${br(day)}</h2>${list(day)}`;
    }
    return (
      chips(
        "view",
        [
          ["dia", "Dia"],
          ["semana", "Semana"],
          ["mes", "Mês"],
        ],
        view,
      ) +
      head +
      `<div style="margin-top:10px">${body}</div>`
    );
  },
  clientes() {
    const l = D.profiles.filter((p) =>
      (
        p.name +
        " " +
        p.phone +
        " " +
        D.vehicles
          .filter((v) => v.owner === p.id)
          .map((v) => v.plate + " " + v.model)
          .join(" ")
      )
        .toLowerCase()
        .includes(q.toLowerCase()),
    );
    return `<form id="search"><label>Buscar por nome, telefone ou placa<input name="q" value="${esc(q)}"></label><button>Buscar</button></form><h2>Clientes (${l.length})</h2>${l
      .map((p) => {
        const vs = D.vehicles.filter((v) => v.owner === p.id && v.active),
          abertos = D.appts.filter((a) => a.owner === p.id && open(a)).length;
        return `<div class="card"><form class="cli" data-id="${p.id}"><label>Nome<input name="name" value="${esc(p.name)}" required></label><label>WhatsApp<input name="phone" value="${esc(p.phone)}"></label><button>Salvar dados</button></form>
      <h3 style="margin:14px 0 8px">Veículos</h3>${vs.length ? vs.map(vrow).join("") : '<div class="mut">Sem veículo cadastrado.</div>'}
      ${p.is_admin ? '<div class="mut">Conta da equipe</div>' : `<div class="zone">${abertos ? `<p class="mut" style="margin-top:0">Tem ${abertos} agendamento(s) em aberto, que serão apagados junto.</p>` : ""}${btn("delcli", ask === "d" + p.id ? "Toque de novo para excluir para sempre" : "Excluir cliente", "danger" + (ask === "d" + p.id ? " on" : ""), `data-v="${p.id}"`)}</div>`}</div>`;
      })
      .join("")}`;
  },
  valores() {
    const f = (s) =>
      `<form class="card sv" data-id="${s ? s.id : ""}"><label>Serviço<input name="name" required value="${esc(s?.name)}"></label><div class="row" style="flex-wrap:nowrap"><label>Minutos<input name="minutes" type="number" min="5" required value="${s ? s.minutes : ""}"></label></div><div class="chips"><button class="${s ? "" : "p"}">${s ? "Salvar" : "Adicionar serviço"}</button>${s ? btn("off", s.active ? "Desativar" : "Reativar", "", `data-v="${s.id}"`) : ""}</div></form>`;
    return `<h2>Novo serviço</h2>${f()}<h2>Serviços</h2>${D.services.map(f).join("")}`;
  },
  horarios() {
    const c = D.settings;
    return `<h2>Dias de atendimento</h2><div class="chips">${WD.map((w, i) => btn("wday", w, c.days.includes(i) ? "sel" : "", `data-v="${i}" aria-pressed="${c.days.includes(i)}"`)).join("")}</div>
    <h2>Horários oferecidos</h2><div class="grid">${HOURS.map((t) => btn("hour", t, c.hours.includes(t) ? "sel" : "", `data-v="${t}" aria-pressed="${c.hours.includes(t)}"`)).join("")}</div>
    <h2>Regras</h2><label>Sábado: atender até<select id="sat">${HOURS.map((t) => `<option ${t === c.sat ? "selected" : ""}>${t}</option>`).join("")}</select></label><label>Carros por horário<input id="cap" type="number" min="1" max="10" value="${c.cap}"></label>`;
  },
};

function gp(cx, cy, ro, ri, n, hr) {
  const P = (r, t) => (cx + r * Math.cos(t)).toFixed(1) + " " + (cy + r * Math.sin(t)).toFixed(1);
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n,
      w = (Math.PI / n) * 0.5;
    d +=
      (i ? "L" : "M") +
      P(ri, a - w * 1.2) +
      "L" +
      P(ro, a - w * 0.65) +
      "L" +
      P(ro, a + w * 0.65) +
      "L" +
      P(ri, a + w * 1.2);
  }
  return (
    d +
    "ZM" +
    (cx + hr) +
    " " +
    cy +
    "a" +
    hr +
    " " +
    hr +
    " 0 1 0 " +
    -2 * hr +
    " 0a" +
    hr +
    " " +
    hr +
    " 0 1 0 " +
    2 * hr +
    " 0Z"
  );
}
function logo(w) {
  const t = (performance.now() / 1000).toFixed(2),
    intro = logoSeen ? "" : " intro";
  queueMicrotask(() => {
    logoSeen = true;
  });
  return `<div class="blogo${intro}" style="width:min(100%,${w}px);--t:${t}" role="img" aria-label="${esc(NOME)}, especializada Renault"><span class="shine"></span><span class="dia"></span><svg class="gsvg" viewBox="0 0 600 228" aria-hidden="true"><defs><clipPath id="gc"><rect x="100" y="156.6" width="200" height="40"/></clipPath></defs><g fill="#f3f3f3" fill-rule="evenodd"><path d="M113 154.7L150 152.9H189V156.5H150Z"/><path d="M218 152.9H257L293 154.7L257 156.5H218Z"/><g clip-path="url(#gc)"><path class="g2" d="${gp(171.5, 157, 12.5, 10, 8, 5.5)}"/><path class="g2" d="${gp(236.8, 157, 12.5, 10, 8, 5.5)}"/></g><path class="g1" d="${gp(203.7, 154.7, 15, 12, 8, 6.3)}"/></g></svg></div>`;
}
function brandName() {
  const w = NOME.trim().split(/\s+/),
    l = w.pop();
  return (w.length ? esc(w.join(" ")) + " " : "") + `<em>${esc(l)}</em>`;
}
const backBtn = () => `<div class="back">${btn("enter", "‹ Voltar", "", 'data-v="home"')}</div>`;
function landing(note = "") {
  return `<div class="hero"><h1 class="sr">${esc(NOME)}</h1>${logo(380)}${note}<p class="mut">Agende seu serviço online</p><div class="mini">${["oleo", "alinhamento", "balanceamento", "pneu", "freio"].map(icon).join("")}</div><div class="enter">${btn("enter", "Sou cliente", "p", 'data-v="client"')}${btn("enter", "Equipe da oficina", "", 'data-v="staff"')}</div><button type="button" class="lnk" data-a="diag">Testar conexão</button></div>`;
}
const staffForm = (note) =>
  `${backBtn()}${logo(240)}<h1 style="margin-top:12px">Equipe <em>da oficina</em></h1><p class="mut">Acesso restrito aos funcionários.</p>${note}<form class="card" id="staff"><h2 style="margin-top:0">Entrar no painel</h2><label>E-mail<input name="email" type="email" required autocomplete="username" value="${esc(draft.email)}"></label><label>Senha<input name="password" type="password" required autocomplete="current-password"></label><button class="p">Entrar</button></form><p class="mut">As contas da equipe são criadas pelo responsável da oficina. Não há cadastro por aqui.</p>`;
/* ---------- tela ---------- */
function render() {
  const note = msg ? `<div class="note" role="alert">${esc(msg)}</div>` : "";
  if (!user) {
    nav.hidden = true;
    const c = mode === "criar";
    if (entry === "home") {
      app.innerHTML = landing(note);
      return;
    }
    if (entry === "staff") {
      app.innerHTML = staffForm(note);
      return;
    }
    app.innerHTML = `${backBtn()}${logo(300)}<p class="mut" style="margin-top:12px">Agende o serviço do seu carro sem precisar ligar.</p>${note}<form class="card" id="auth"><h2 style="margin-top:0">${c ? "Criar conta" : "Entrar"}</h2>${c ? `<label>Nome<input name="name" required maxlength="80" value="${esc(draft.name)}"></label><label>WhatsApp com DDD<input name="phone" inputmode="numeric" required maxlength="20" value="${esc(draft.phone)}"></label>` : ""}<label>E-mail<input name="email" type="email" required autocomplete="email" value="${esc(draft.email)}"></label><label>Senha<input name="password" type="password" required minlength="8" autocomplete="${c ? "new" : "current"}-password"></label>${c ? `<h3 style="margin:6px 0 10px">Seu veículo</h3><label>Modelo e ano<input name="vmodel" required maxlength="60" value="${esc(draft.vmodel)}" placeholder="Ex.: Renault Sandero 2019"></label><label>Placa<input name="vplate" required maxlength="8" value="${esc(draft.vplate)}" placeholder="ABC1D23"></label><label>Foto do veículo (opcional)<input type="file" accept="image/*" data-ph="reg"></label><div id="pv-reg" ${ph.reg ? "" : "hidden"}>${ph.reg ? `<img class="vph big" src="${esc(ph.reg)}" alt="Prévia da foto">` : ""}</div>` : ""}<div class="chips"><button class="p">${c ? "Criar conta" : "Entrar"}</button>${btn("mode", c ? "Já tenho conta" : "Criar conta")}</div></form>`;
    return;
  }
  if (!D) {
    nav.hidden = true;
    app.innerHTML =
      note + `<div class="chips">${btn("reload", "Tentar de novo")}${btn("out", "Sair")}</div>`;
    return;
  }
  adm = !!D.me.is_admin;
  const tabs = adm
    ? [
        ["agenda", "Agenda"],
        ["clientes", "Clientes"],
        ["valores", "Serviços"],
        ["horarios", "Horários"],
      ]
    : [
        ["inicio", "Início"],
        ["servicos", "Serviços"],
        ["agendar", "Agendar"],
        ["historico", "Acompanhar"],
        ["avisos", "Avisos"],
      ];
  app.innerHTML = `<header><div>${logo(150)}${adm ? '<h1 style="font-size:20px;margin-top:6px">Painel da <em>oficina</em></h1>' : `<div class="mut" style="margin-top:6px">Olá, ${esc(D.me.name)}</div>`}</div><div class="row">${btn("reload", "Atualizar")}${adm ? "" : btn("tab", "Conta", "", 'data-v="conta"')}${btn("out", "Sair")}</div></header>${note}${adm ? staff[at]() : client[tab]()}`;
  nav.hidden = false;
  nav.innerHTML = tabs
    .map(([k, t]) =>
      btn(adm ? "at" : "tab", t, (adm ? at : tab) === k ? "sel" : "", `data-v="${k}"`),
    )
    .join("");
}
const go = () => {
  openMedia = null;
  edit = null;
  ask = null;
  msg = "";
  pick = {};
  ph = {};
  editCar = null;
};
// pede um segundo toque antes de cancelar ou remover
const twice = (key) => {
  if (ask === key) {
    ask = null;
    return true;
  }
  ask = key;
  render();
  return false;
};

const actions = {
  // confere se o site fala com o Supabase e se o banco existe
  async diag() {
    const out = [];
    try {
      const h = await fetch(CONFIG.url + "/auth/v1/health", { headers: { apikey: CONFIG.key } });
      out.push(
        h.ok
          ? "Conexão com o Supabase: OK"
          : h.status === 401 || h.status === 403
            ? "Chave do Supabase recusada (erro " + h.status + "). Confira a chave no config.js."
            : "Supabase respondeu com erro " + h.status + ". Confira o endereço no config.js.",
      );
    } catch (e) {
      out.push("Sem conexão com o Supabase. Confira a internet e o endereço no config.js.");
    }
    try {
      const r = await sb.from("services").select("id").limit(1);
      const t = r.error ? r.error.message + " " + (r.error.code || "") : "";
      out.push(
        !r.error || /permission denied|42501/i.test(t)
          ? "Banco de dados: OK (tabelas encontradas)"
          : /does not exist|schema cache|PGRST205|42P01/i.test(t)
            ? "Banco de dados: tabelas não encontradas. Rode o 1-banco-do-zero.sql no Supabase."
            : "Banco de dados: " + r.error.message,
      );
    } catch (e) {
      out.push("Banco de dados: não foi possível consultar.");
    }
    msg = out.join("\n");
  },
  mode() {
    mode = mode === "criar" ? "entrar" : "criar";
    msg = "";
  },
  async out() {
    await sb.auth.signOut();
  },
  reload() {
    msg = "";
    refresh();
  },
  enter(v) {
    entry = v;
    draft = {};
  },
  tab(v) {
    tab = v;
    go();
  },
  at(v) {
    at = v;
    go();
  },
  view(v) {
    view = v;
  },
  day(v) {
    day = v;
    edit = null;
  },
  shift(v) {
    edit = null;
    if (view === "mes") {
      const d = date(day.slice(0, 8) + "01");
      d.setMonth(d.getMonth() + Number(v));
      day = iso(d);
    } else day = add(day, v * (view === "dia" ? 1 : 7));
  },
  serv(v) {
    go();
    pick.serv = v;
    tab = "agendar";
  },
  pday(v) {
    pick.day = v;
    pick.hour = null;
  },
  phour(v) {
    pick.hour = v;
  },
  async book() {
    if (!pick.serv || !pick.day || !pick.hour) {
      msg = "Escolha serviço, data e horário.";
      return;
    }
    if (
      await act(
        sb
          .from("appointments")
          .insert({
            owner: user.id,
            vehicle_id: Number(pick.car),
            service_id: Number(pick.serv),
            day: pick.day,
            hour: pick.hour,
          }),
      )
    ) {
      pick = {};
      tab = "historico";
      render();
    }
  },
  move(v) {
    pick = {};
    edit = edit === Number(v) ? null : Number(v);
  },
  async savemove(v) {
    if (!pick.day || !pick.hour) {
      msg = "Escolha data e horário.";
      return;
    }
    if (await act(sb.from("appointments").update({ day: pick.day, hour: pick.hour }).eq("id", v))) {
      edit = null;
      pick = {};
      render();
    }
  },
  async next(v) {
    const a = by(D.appts, v);
    await actions.setst(v + ":" + (a.status + 1));
  },
  // marca o andamento do serviço e lembra de avisar o cliente
  async setst(v) {
    const [id, st] = String(v).split(":"),
      n = Number(st),
      a = by(D.appts, id);
    if (!a || !(n > a.status) || n > 3) return;
    if (await act(sb.from("appointments").update({ status: n }).eq("id", id)))
      msg =
        "Marcado como " +
        ST[n] +
        ". O cliente já recebeu o aviso no app. Para avisar também pelo WhatsApp, toque em Avisar no WhatsApp neste cartão.";
  },
  cancel(v) {
    if (twice("c" + v)) return act(sb.from("appointments").update({ canceled: true }).eq("id", v));
  },
  async media(v) {
    const id = Number(v);
    if (openMedia === id) {
      openMedia = null;
      return;
    }
    openMedia = id;
    ph.svc = null;
    await loadMedia(id);
  },
  async delph(v) {
    if (!twice("p" + v)) return;
    const id = openMedia;
    if (await act(sb.from("service_photos").delete().eq("id", v))) await loadMedia(id);
  },
  vedit(v) {
    ph.edit = null;
    editCar = editCar === Number(v) ? null : Number(v);
  },
  vcancel() {
    editCar = null;
    ph.edit = null;
  },
  async delme() {
    if (!twice("delme")) return;
    try {
      await run(sb.rpc("delete_my_account"));
    } catch (e) {
      msg = fe(e.message);
      return;
    }
    flash = "Sua conta foi excluída.";
    await sb.auth.signOut();
  },
  async delcli(v) {
    if (!twice("d" + v)) return;
    await act(sb.rpc("delete_client", { target_id: v }));
  },
  rmcar(v) {
    if (D.appts.some((a) => String(a.vehicle_id) === v && open(a))) {
      msg = "Cancele ou conclua os serviços deste veículo antes.";
      return;
    }
    if (twice("v" + v)) return act(sb.from("vehicles").update({ active: false }).eq("id", v));
  },
  off(v) {
    return act(
      sb
        .from("services")
        .update({ active: !by(D.services, v).active })
        .eq("id", v),
    );
  },
  wday(v) {
    const n = Number(v),
      l = D.settings.days;
    return act(
      sb
        .from("settings")
        .update({ days: l.includes(n) ? l.filter((x) => x !== n) : [...l, n] })
        .eq("id", 1),
    );
  },
  hour(v) {
    const l = D.settings.hours;
    return act(
      sb
        .from("settings")
        .update({ hours: l.includes(v) ? l.filter((x) => x !== v) : [...l, v].sort() })
        .eq("id", 1),
    );
  },
};
document.addEventListener("click", async (e) => {
  const z = e.target.closest(".sph img");
  if (z) {
    z.closest(".sph").classList.toggle("zoom");
    return;
  }
  const b = e.target.closest("[data-a]");
  if (!b) return;
  const a = b.dataset.a;
  if (!["cancel", "rmcar", "delme", "delcli", "delph"].includes(a)) ask = null;
  msg = "";
  await actions[a](b.dataset.v);
  render();
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.type === "file" && t.dataset.ph) {
    const k = t.dataset.ph,
      f = t.files[0];
    ph[k] = null;
    if (!f) return;
    shrink(f, k === "svc" ? 800 : 640)
      .then((d) => {
        ph[k] = d;
        showPrev(k, d);
      })
      .catch(() => {
        t.value = "";
        showPrev(k, null, "Não consegui ler essa foto. Tente outra, em JPG ou PNG.");
      });
    return;
  }
  if (t.id === "selcar") pick.car = t.value;
  if (t.id === "selserv") pick.serv = t.value;
  if (t.id === "sat") act(sb.from("settings").update({ sat: t.value }).eq("id", 1));
  if (t.id === "cap")
    act(
      sb
        .from("settings")
        .update({ cap: Number(t.value) })
        .eq("id", 1),
    );
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  msg = "";
  const f = e.target,
    d = Object.fromEntries(new FormData(f));
  if (f.id === "auth") {
    draft = {
      name: d.name || "",
      phone: d.phone || "",
      email: d.email,
      vmodel: d.vmodel || "",
      vplate: d.vplate || "",
    };
    if (mode === "criar") {
      const vp = (d.vplate || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!phone10(d.phone)) {
        msg = "Informe o WhatsApp com DDD, com 10 ou 11 números.";
        render();
        return;
      }
      if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(vp)) {
        msg = "Placa inválida. Use ABC1D23 ou ABC1234.";
        render();
        return;
      }
      try {
        localStorage.setItem(
          "pendveh",
          JSON.stringify({
            email: d.email.trim().toLowerCase(),
            model: d.vmodel.trim(),
            plate: vp,
            photo: ph.reg || null,
          }),
        );
      } catch (e) {}
    }
    const r =
      mode === "criar"
        ? await sb.auth.signUp({
            email: d.email,
            password: d.password,
            options: { data: { name: d.name.trim(), phone: d.phone.replace(/\D/g, "") } },
          })
        : await sb.auth.signInWithPassword({ email: d.email, password: d.password });
    if (r.error) {
      if (mode === "criar")
        try {
          localStorage.removeItem("pendveh");
        } catch (e) {}
      msg = authMsg(r.error.message);
      render();
    } else if (!r.data.session) {
      ph.reg = null;
      msg =
        "Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre. Seu veículo será cadastrado no primeiro acesso.";
      mode = "entrar";
      render();
    }
    return;
  }
  if (f.id === "staff") {
    draft = { email: d.email };
    const r = await sb.auth.signInWithPassword({ email: d.email, password: d.password });
    if (r.error) {
      msg = authMsg(r.error.message);
      render();
    }
    return;
  }
  if (f.id === "search") {
    q = d.q;
    render();
    return;
  }
  if (f.id === "car") {
    const p = d.plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(p)) {
      msg = "Placa inválida. Use ABC1D23 ou ABC1234.";
      render();
      return;
    }
    const old = mine(D.vehicles).find((v) => v.plate === p),
      ph1 = ph.new ? { photo: ph.new } : {};
    if (
      await act(
        old
          ? sb
              .from("vehicles")
              .update({ model: d.model, active: true, ...ph1 })
              .eq("id", old.id)
          : sb.from("vehicles").insert({ owner: user.id, model: d.model, plate: p, ...ph1 }),
      )
    ) {
      ph = {};
      render();
    }
    return;
  }
  if (f.classList.contains("vedit")) {
    const p = d.plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!/^[A-Z]{3}\d[A-Z0-9]\d{2}$/.test(p)) {
      msg = "Placa inválida. Use ABC1D23 ou ABC1234.";
      render();
      return;
    }
    const row = { model: d.model.trim(), plate: p };
    if (ph.edit) row.photo = ph.edit;
    else if (d.rmphoto) row.photo = null;
    if (await act(sb.from("vehicles").update(row).eq("id", f.dataset.id))) {
      editCar = null;
      ph = {};
      render();
    }
    return;
  }
  if (f.classList.contains("svcf")) {
    if (!ph.svc) {
      msg = "Escolha a foto do serviço.";
      render();
      return;
    }
    const id = Number(f.dataset.id);
    if (
      await act(
        sb
          .from("service_photos")
          .insert({ appointment_id: id, photo: ph.svc, caption: (d.caption || "").trim() }),
      )
    ) {
      ph.svc = null;
      await loadMedia(id);
      render();
    }
    return;
  }
  if (f.id === "me") {
    const n = phone10(d.phone);
    if (!n) {
      msg = "Informe o WhatsApp com DDD, com 10 ou 11 números.";
      render();
      return;
    }
    if (
      await act(sb.from("profiles").update({ name: d.name.trim(), phone: n }).eq("id", user.id))
    ) {
      msg = "Dados salvos.";
      render();
    }
    return;
  }
  if (f.classList.contains("cli")) {
    await act(sb.from("profiles").update({ name: d.name, phone: d.phone }).eq("id", f.dataset.id));
    return;
  }
  if (f.classList.contains("sv")) {
    const row = { name: d.name, minutes: Number(d.minutes) };
    await act(
      f.dataset.id
        ? sb.from("services").update(row).eq("id", f.dataset.id)
        : sb.from("services").insert(row),
    );
  }
});

/* ---------- início ---------- */
if (!window.supabase || CONFIG.url.includes("SEU-PROJETO")) {
  app.innerHTML =
    '<h1>Oficina <em>Agenda</em></h1><div class="note">' +
    (window.supabase
      ? "Preencha o arquivo config.js com os dados do seu projeto Supabase. Veja o LEIA-ME."
      : "Não foi possível carregar o app. Confira a internet e recarregue.") +
    "</div>";
} else {
  sb = window.supabase.createClient(CONFIG.url, CONFIG.key);
  sb.auth.onAuthStateChange((_e, session) => {
    const u = session?.user || null;
    if (booted && u?.id === user?.id && (D || !u)) return;
    booted = true;
    const keep = flash;
    flash = "";
    user = u;
    D = null;
    adm = false;
    tab = "inicio";
    go();
    msg = keep;
    if (!u && !keep) entry = "home";
    setTimeout(() => (u ? refresh() : render()), 0);
  });
  // atualiza ao voltar para o app, sem apagar o que está sendo digitado
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && user && !/INPUT|SELECT/.test(document.activeElement?.tagName))
      refresh();
  });
}
