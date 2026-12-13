/* The prototype script, moved unchanged. Split into modules in later commits. */
{
  const $ = (id) => document.getElementById(id),
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    fmt = (n) => Math.round(n).toLocaleString('en-US');
  const SITES = { sp: { lotW: 20, avenue: 80, street: 60 }, sg: { lotW: 31, avenue: 100, street: 60 } };
  const DEF = {
    site: 'sp',
    secX: 3,
    secZ: 4,
    blockLen: 600,
    lotW: 20,
    lotD: 100,
    street: 60,
    avenue: 80,
    water: true,
    walk: 3,
    swMode: 'mult',
    mN: [2, 1.5, 1],
    mW: [2.5, 2, 1.25],
    swFN: [120, 90, 60],
    swFW: [200, 160, 100],
    pts: 6,
    cornerUp: 20,
    addType: 'mixed',
    elev: {},
    hwyW: 140,
    elevRailH: 25,
    elevHwyH: 35,
    addRing: 'auto',
    addLots: [3, 2, 1],
    minLotSF: [6000, 4000, 2000],
    sidewalk: 15,
    edgeDims: false,
    minWall: 45,
    reach: 100,
    minAreaUp: 0,
    swVarMin: 70,
    stepMin: 10,
    comMode: 'floors',
    comFl: [3, 1, 0],
    comPct: [25, 10, 0],
    comH: 15,
    resH: 10,
    comWhere: 'all',
    bayW: 20,
    mfgShare: 20,
    mfgFl: 1,
    mfgH: 18,
    rear: 30,
    rearFrom: 'g',
    areas: [],
    areaShare: 0.5,
    minWallR: [45, 45, 45],
    stepMinR: [10, 10, 10],
    rearR: [30, 30, 30],
    rearFromR: ['g', 'g', 'g'],
    capN: [200, 150, 100],
    capW: [250, 200, 125],
    slopeN: [4, 3, 2],
    slopeW: [5, 4, 2.5],
    slopeFrom: 'built',
    cornerRear: 'std',
    ringView: 'side',
    varMin: 55,
    ptsShare: 20,
    tower: true,
    towerPct: 25,
    towerShare: 35,
    towerArea: 6000,
    towerFl: 12,
    lotsMin: [2, 2, 1],
    lotsMax: [6, 4, 3],
    hold: [10, 20, 35],
    colorBy: 'ring',
    overlay: 'none',
    zv: false,
    sfo: false,
    outlines: true,
    tool: 'inspect',
    paint: 'r1',
    scope: 'building',
    isolate: false,
    measure: true,
    seed: 1,
    drag: 'orbit',
    ringFollow: true,
    stations: null,
    center: null,
    centerAuto: true,
    infill: true,
    infillPct: 100,
    infillNear: true,
    mix: { groc: 1, food: 1, shop: 1, serv: 1, health: 1, care: 1, civic: 1, vac: 1 },
    sf: {},
    open: { 'Lots and streets': true, Infill: true, Display: true },
    zones: null,
    av: null,
    st: null,
    station: null,
    groups: {},
    bo: {},
  };
  const KEY = 'hub-massing-lab-v2';
  const copy = (o) => JSON.parse(JSON.stringify(o));
  let S = (() => {
    const d = copy(DEF);
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && typeof s === 'object')
        for (const k in d) if (k in s && (typeof s[k] === typeof d[k] || s[k] === null)) d[k] = s[k];
    } catch (e) {}
    if (!d.groups) d.groups = {};
    if (!d.bo) d.bo = {};
    return d;
  })();
  if (!['inspect', 'zone', 'street', 'eye', 'custom'].includes(S.tool)) S.tool = 'inspect';
  if (S.open && S.open['Lots and streets'] === undefined) S.open['Lots and streets'] = true;
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch (e) {}
  }
  function rnd(a, b, c, d, e) {
    let h = Math.imul((S.seed | 0) + 1, 0x9e3779b1);
    for (const v of [a, b, c, d, e]) {
      h = Math.imul(h ^ ((v | 0) + 0x7f4a7c15), 0x85ebca6b);
      h ^= h >>> 13;
      h = Math.imul(h, 0xc2b2ae35);
      h ^= h >>> 16;
    }
    return (h >>> 0) / 4294967296;
  }
  const ZN = {
    r1: ['Ring 1', 'HN-05, 5 min'],
    r2: ['Ring 2', 'HN-10, 10 min'],
    r3: ['Ring 3', 'HN-20, 20 min'],
    ex: ['Existing', 'outside the rings'],
    park: ['Park', 'open space'],
    ind: ['Industrial', 'context only'],
    blank: ['Empty', 'cleared lots'],
  };
  const AREA = { park: 'Park', ind: 'Industrial' },
    SHN = { 0.25: 'a quarter', 0.5: 'half', 0.75: 'three quarters', 1: 'all' },
    SHARES = [
      [0.25, 'Quarter'],
      [0.5, 'Half'],
      [0.75, 'Three quarters'],
      [1, 'Whole block'],
    ];
  const ZCOL = { r1: '--z1', r2: '--z2', r3: '--z3', ex: '--row', park: '--park', ind: '--ind', blank: '--block' };
  const ZVOL = { r1: 'z1', r2: 'z2', r3: 'z3', ex: 'zx', ind: 'zi' };
  const TYPES = {
    today: 'Existing, not rebuilt yet',
    empty: 'Empty lot',
    mixed: 'Mixed use',
    res: 'Residential',
    office: 'Office',
    mfg: 'Manufacturing base',
    hold: 'Holdout, kept existing',
    exist: 'Existing row house',
    ind: 'Industrial building',
  };
  const FN = ['West avenue front', 'East avenue front', 'North street front', 'South street front'];
  const SF = [
    ['groc', 'Grocery', '#10b981'],
    ['food', 'Restaurant or café', '#f97316'],
    ['shop', 'Shop', '#f59e0b'],
    ['serv', 'Services', '#437efc'],
    ['health', 'Health', '#ef4444'],
    ['care', 'Childcare', '#8b5cf6'],
    ['civic', 'Community', '#06b6d4'],
    ['vac', 'Vacant', '#737373'],
  ];
  const SFN = Object.fromEntries(SF.map((t) => [t[0], t]));
  function pickSF(a, b, c, d) {
    const w = (t) => Math.max(0, +S.mix[t[0]] || 0),
      tot = SF.reduce((x, t) => x + w(t), 0);
    if (!tot) return 'vac';
    let x = rnd(a, b, c, d, 41) * tot;
    for (const t of SF) {
      x -= w(t);
      if (x < 0) return t[0];
    }
    return 'vac';
  }

  /* ---------- board layout ---------- */
  let G = {};
  function layout() {
    const nbx = S.secX * 3,
      nbz = S.secZ * 3,
      L = S.blockLen,
      D = 2 * S.lotD;
    if (!Array.isArray(S.av) || S.av.length !== nbx + 1) S.av = Array(nbx + 1).fill('w');
    if (!Array.isArray(S.st) || S.st.length !== nbz + 1) S.st = Array(nbz + 1).fill('n');
    const EV = S.elev || {},
      aw = S.av.map((t, i) => {
        const w = t === 'w' ? S.avenue : S.street;
        return EV['a' + i] === 'hwy' ? Math.max(w, S.hwyW) : w;
      }),
      sw = S.st.map((t, k) => {
        const w = t === 'w' ? S.avenue : S.street;
        return EV['s' + k] === 'hwy' ? Math.max(w, S.hwyW) : w;
      });
    const ax = [],
      bx = [],
      az = [],
      bz = [];
    let x = 0,
      z = 0;
    for (let i = 0; i <= nbx; i++) {
      ax.push(x);
      x += aw[i];
      if (i < nbx) {
        bx.push(x);
        x += L;
      }
    }
    for (let k = 0; k <= nbz; k++) {
      az.push(z);
      z += sw[k];
      if (k < nbz) {
        bz.push(z);
        z += D;
      }
    }
    const sx = (v) => v - x / 2,
      sz = (v) => v - z / 2;
    G = {
      nbx,
      nbz,
      L,
      D,
      aw,
      sw,
      ax: ax.map(sx),
      bx: bx.map(sx),
      az: az.map(sz),
      bz: bz.map(sz),
      W: x,
      Z: z,
      faceSizes: {},
    };
    if (!Array.isArray(S.stations) || !S.stations.length)
      S.stations = [Array.isArray(S.station) ? S.station : [Math.round(nbx * 0.55), Math.round(nbz / 2)]];
    S.stations = S.stations.filter((q) => Array.isArray(q) && q[0] <= nbx && q[1] <= nbz);
    if (!S.stations.length) S.stations = [[Math.round(nbx * 0.55), Math.round(nbz / 2)]];
    if (!Array.isArray(S.zones) || S.zones.length !== nbx * nbz) {
      S.zones = Array(nbx * nbz).fill('r3');
      autoZones(false);
      if (S.water) for (let k = 0; k < nbz; k++) S.zones[k * nbx] = 'ind';
      const pi = S.stations[0][0] - 1,
        pk = S.stations[0][1];
      if (pi > 0 && pk < nbz) S.zones[pk * nbx + pi] = 'park';
    }
  }
  const interXY = (q) => [G.ax[q[0]] + G.aw[q[0]] / 2, G.az[q[1]] + G.sw[q[1]] / 2];
  function centerXY() {
    if (!S.centerAuto && Array.isArray(S.center)) return S.center;
    const p = (S.stations || []).map(interXY);
    if (!p.length) return [0, 0];
    return [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
  }
  function stationXY() {
    return centerXY();
  }
  function ringOf(i, k) {
    const [sx, sz] = stationXY(),
      m = (Math.abs(G.bx[i] + G.L / 2 - sx) + Math.abs(G.bz[k] + G.D / 2 - sz)) / (S.walk * 88);
    return m <= 5 ? 'r1' : m <= 10 ? 'r2' : m <= 20 ? 'r3' : 'ex';
  }
  function autoZones(keep) {
    for (let k = 0; k < G.nbz; k++)
      for (let i = 0; i < G.nbx; i++) {
        const j = k * G.nbx + i;
        if (keep && (S.zones[j] === 'park' || S.zones[j] === 'ind' || (keep === 'follow' && S.zones[j] === 'blank')))
          continue;
        S.zones[j] = ringOf(i, k);
      }
  }

  /* ---------- geometry accumulators ---------- */
  let lotFill = [],
    lotLines = [],
    boardSF = {},
    accs,
    gaccs,
    oaccs,
    edges,
    gedges,
    trees,
    dashes,
    B,
    blockH;
  const Acc = () => ({ p: [], n: [], uv: [], ix: [], bids: [] });
  function pushBox(A, x0, x1, y0, y1, z0, z1, fh, bid, E) {
    const F = [
      [
        [0, 1, 0],
        [
          [x0, y1, z0],
          [x0, y1, z1],
          [x1, y1, z1],
          [x1, y1, z0],
        ],
        1,
      ],
      [
        [1, 0, 0],
        [
          [x1, y0, z1],
          [x1, y0, z0],
          [x1, y1, z0],
          [x1, y1, z1],
        ],
      ],
      [
        [-1, 0, 0],
        [
          [x0, y0, z0],
          [x0, y0, z1],
          [x0, y1, z1],
          [x0, y1, z0],
        ],
      ],
      [
        [0, 0, 1],
        [
          [x0, y0, z1],
          [x1, y0, z1],
          [x1, y1, z1],
          [x0, y1, z1],
        ],
      ],
      [
        [0, 0, -1],
        [
          [x1, y0, z0],
          [x0, y0, z0],
          [x0, y1, z0],
          [x1, y1, z0],
        ],
      ],
    ];
    const t = (y1 - y0) / (fh || 1e9);
    for (const [nm, vs, top] of F) {
      const b = A.p.length / 3;
      vs.forEach((v, q) => {
        A.p.push(...v);
        A.n.push(...nm);
        A.uv.push(top ? 0.5 : q === 1 || q === 2 ? 1 : 0, top ? 0.5 : q >= 2 ? t : 0);
      });
      A.ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    if (bid != null) A.bids.push(bid);
    if (E)
      E.push(
        x0,
        y1,
        z0,
        x1,
        y1,
        z0,
        x1,
        y1,
        z0,
        x1,
        y1,
        z1,
        x1,
        y1,
        z1,
        x0,
        y1,
        z1,
        x0,
        y1,
        z1,
        x0,
        y1,
        z0,
        x0,
        y0,
        z0,
        x0,
        y1,
        z0,
        x1,
        y0,
        z0,
        x1,
        y1,
        z0,
        x1,
        y0,
        z1,
        x1,
        y1,
        z1,
        x0,
        y0,
        z1,
        x0,
        y1,
        z1,
      );
  }
  function colKey(kind, r, type) {
    if (kind === 'pts') return 'pts';
    if (kind === 'row') return 'row';
    if (kind === 'ind') return 'ind';
    if (S.colorBy === 'ring') return 'g' + (kind === 'tower' ? 0 : r);
    if (kind === 'res' || kind === 'tower')
      return type === 'mixed' ? 'resMix' : type === 'mfg' ? 'resMfg' : type === 'office' ? 'off' : 'res';
    return kind;
  }
  function acc(key) {
    if (!accs.has(key)) accs.set(key, Acc());
    return accs.get(key);
  }
  function gbox(x0, x1, z0, z1, y0, y1, k) {
    if (!gaccs.has(k)) gaccs.set(k, Acc());
    pushBox(gaccs.get(k), x0, x1, y0, y1, z0, z1, 0, null, null);
  }
  function obox(F, u0, u1, v0, v1, y0, y1, k) {
    const p1 = F.pt(u0, v0),
      p2 = F.pt(u1, v1);
    if (!oaccs.has(k)) oaccs.set(k, Acc());
    pushBox(
      oaccs.get(k),
      Math.min(p1[0], p2[0]),
      Math.max(p1[0], p2[0]),
      y0 + 0.8,
      y1 + 0.8,
      Math.min(p1[1], p2[1]),
      Math.max(p1[1], p2[1]),
      0,
      null,
      null,
    );
  }

  /* ---------- rules ---------- */
  function floorsFor(type, r, n, wide) {
    const out = [];
    let nb = 0,
      bh = S.comH,
      bk = 'com';
    if (type === 'office') {
      nb = n;
      bk = 'off';
    } else if (type === 'mfg') {
      nb = Math.min(n, S.mfgFl);
      bh = S.mfgH;
      bk = 'mfg';
    } else if (type === 'mixed' && !(S.comWhere === 'wide' && !wide))
      nb = Math.min(n, S.comMode === 'pct' ? Math.round((S.comPct[r] / 100) * n) : S.comFl[r]);
    for (let j = 0; j < n; j++) out.push(j < nb ? [bh, bk] : [S.resH, 'res']);
    return out;
  }
  const sumH = (fl) => fl.reduce((a, f) => a + f[0], 0);
  function massing(b) {
    const r = b.r,
      m = b.wide ? S.mW[r] : S.mN[r],
      Wc = clamp(b.W, 60, 100),
      Ld = S.lotD,
      w = b.u1 - b.u0,
      area = w * Ld;
    const swA = S.swMode === 'fixed' ? (b.wide ? S.swFW : S.swFN)[r] : Wc * m,
      cap = (b.wide ? S.capW : S.capN)[r],
      slope = Math.max(0.1, (b.wide ? S.slopeW : S.slopeN)[r]),
      mw = S.minWallR[r],
      stp = S.stepMinR[r];
    const small = S.minAreaUp > 0 && area < S.minAreaUp,
      pts = b.pts && !small,
      cu = (b.endA || b.endB) && !small ? S.cornerUp : 0,
      lim = small ? Math.min(swA, cap) : cap + (pts ? S.pts * 10 : 0) + cu;
    const fF = (n) => floorsFor(b.type, r, n, b.wide),
      tgt = Math.min(lim, Math.max(Math.min(mw, lim), lim * b.frac) + cu),
      swT = Math.max(Math.min(mw, swA), swA * (b.swFrac || 1));
    let n = 0;
    while (n < 300 && sumH(fF(n + 1)) <= tgt + 0.01) n++;
    while (n < 300 && sumH(fF(n)) < mw - 0.01 && sumH(fF(n + 1)) <= lim + 0.01) n++;
    const cRear = S.cornerRear === 'none' && (b.endA || b.endB),
      rear = cRear ? 0 : Math.min(S.rearR[r], Ld - 15);
    let fl,
      np,
      H,
      d,
      cut = false;
    for (;;) {
      fl = fF(n);
      let y = 0;
      np = 0;
      for (const f of fl) {
        if (y + f[0] <= swT + 0.01) {
          y += f[0];
          np++;
        } else break;
      }
      if (!np && n) np = 1;
      H = sumH(fl);
      d =
        n > np
          ? Math.max((Math.min(H, cap) - (S.slopeFrom === 'built' ? sumH(fl.slice(0, np)) : swA)) / slope, stp)
          : 0;
      if (n > np && (Ld - rear - d < 15 || w - (b.endA ? d : 0) - (b.endB ? d : 0) < 15)) {
        n--;
        cut = true;
        continue;
      }
      break;
    }
    const nBase = fl.filter((f) => f[1] !== 'res').length,
      full = S.rearFromR[r] === 'c' ? Math.max(1, nBase) : 1;
    const bx = [];
    let y = 0;
    fl.forEach((f, j) => {
      const up = j >= np,
        top = y + f[0],
        kind = top > cap + 0.01 ? 'pts' : f[1];
      const v0 = up ? d : 0,
        v1 = !up && j < full ? Ld : Ld - rear,
        a0 = b.u0 + (up && b.endA ? d : 0),
        a1 = b.u1 - (up && b.endB ? d : 0),
        l = bx[bx.length - 1];
      if (l && l.kind === kind && l.v0 === v0 && l.v1 === v1 && l.a0 === a0 && l.a1 === a1 && l.fh === f[0]) l.y1 = top;
      else bx.push({ a0, a1, v0, v1, y0: y, y1: top, kind, fh: f[0] });
      y = top;
    });
    let tH = 0;
    const towerOK = b.tower && !small && area >= S.towerArea;
    if (towerOK) {
      const ta = (S.towerPct / 100) * area,
        A0 = b.u0 + (n > np && b.endA ? d : 0),
        A1 = b.u1 - (n > np && b.endB ? d : 0),
        V0 = n > np ? d : 0,
        V1 = Ld - rear;
      const tw = Math.min(A1 - A0, Math.sqrt(ta)),
        td = Math.min(V1 - V0, ta / Math.max(tw, 1));
      if (tw >= 15 && td >= 15 && S.towerFl > 0) {
        const cu = (A0 + A1) / 2,
          cv = (V0 + V1) / 2;
        tH = S.towerFl * S.resH;
        bx.push({
          a0: cu - tw / 2,
          a1: cu + tw / 2,
          v0: cv - td / 2,
          v1: cv + td / 2,
          y0: H,
          y1: H + tH,
          kind: 'tower',
          fh: S.resH,
        });
      }
    }
    let gfa = 0;
    for (const q of bx) gfa += (q.a1 - q.a0) * (q.v1 - q.v0) * Math.round((q.y1 - q.y0) / q.fh);
    const cnt = (k) => fl.filter((f) => f[1] === k).length,
      bays = Math.max(1, Math.floor(w / S.bayW + 1e-6)),
      gCom = fl[0] && fl[0][1] === 'com';
    Object.assign(b, {
      m,
      swA,
      swT,
      cap,
      slope,
      lim,
      area,
      small,
      ptsUsed: pts,
      towerBlocked: b.tower && !towerOK,
      fl,
      nf: n,
      np,
      H,
      Hall: H + tH,
      tH,
      d,
      rear,
      full,
      swBuilt: sumH(fl.slice(0, np)),
      gfa,
      boxes: bx,
      nCom: cnt('com'),
      nOff: cnt('off'),
      nRes: cnt('res'),
      nMfg: cnt('mfg'),
      nPts: fl.reduce((a, f, j) => a + (sumH(fl.slice(0, j + 1)) > cap + 0.01 ? 1 : 0), 0),
      cut,
      bays,
      storefronts: gCom ? bays : 0,
      upperCom: Math.max(0, cnt('com') - (gCom ? 1 : 0)) * bays,
    });
  }

  /* ---------- selection ---------- */
  let sel = null;
  function inSel(b) {
    if (!sel) return false;
    if (sel.kind === 'row') return b.fk === sel.fk;
    if (sel.kind === 'blk') return b.i === sel.i && b.k === sel.k;
    if (sel.kind === 'ind') return b.type === 'ind' && b.i === sel.i && b.k === sel.k && b.q === sel.q;
    return b.fk != null && b.fk === sel.fk && b.start === sel.start && (sel.lot == null || b.lot === sel.lot);
  }
  const ghosting = () => S.tool === 'inspect' && !!sel && (S.isolate || sel.kind === 'b');
  const selList = () => B.filter(inSel);

  /* ---------- blocks ---------- */
  function defType(r, i, k, f, p) {
    if (rnd(i, k, f, p, 11) < S.hold[r] / 100) return 'hold';
    if (r === 2 && rnd(i, k, f, p, 12) < S.mfgShare / 100) return 'mfg';
    return (S.comMode === 'pct' ? S.comPct[r] : S.comFl[r]) > 0 ? 'mixed' : 'res';
  }
  const lotsFor = (r, sf) => Math.max(1, Math.ceil(((sf != null ? sf : S.minLotSF[r]) - 0.01) / (S.lotW * S.lotD)));
  function defSizes(n, r, i, k, f) {
    const a = [];
    let p = 0;
    const mn = Math.max(1, Math.min(lotsFor(r), S.lotsMax[r])),
      mx = Math.max(mn, S.lotsMax[r]);
    while (p < n) {
      const c = Math.min(n - p, mn + Math.floor(rnd(i, k, f, p, 5) * (mx - mn + 1)));
      a.push(c);
      p += c;
    }
    return a;
  }
  function emit(b, F) {
    const gh = ghosting() && !inSel(b);
    b.wb = [];
    for (const q of b.boxes) {
      const p1 = F.pt(q.a0, q.v0),
        p2 = F.pt(q.a1, q.v1),
        wb = [
          Math.min(p1[0], p2[0]),
          Math.max(p1[0], p2[0]),
          q.y0 + 0.8,
          q.y1 + 0.8,
          Math.min(p1[1], p2[1]),
          Math.max(p1[1], p2[1]),
        ];
      b.wb.push(wb);
      pushBox(
        acc(gh ? 'ghost' : colKey(q.kind, b.r, b.type)),
        wb[0],
        wb[1],
        wb[2],
        wb[3],
        wb[4],
        wb[5],
        q.fh,
        b.id,
        gh ? gedges : edges,
      );
    }
    const bi = b.k * G.nbx + b.i;
    if (b.Hall > blockH[bi]) blockH[bi] = b.Hall;
    if (!gh && S.sfo && b.fl) panels(b, F);
  }
  function panels(b, F) {
    const bw = (b.u1 - b.u0) / b.bays;
    let y = 0;
    b.fl.forEach((f, j) => {
      const y0 = y,
        y1 = y + f[0];
      y = y1;
      if (j >= b.np || f[1] === 'res') return;
      for (let q = 0; q < b.bays; q++) {
        const a = b.u0 + q * bw,
          k = f[1] === 'mfg' ? 'fm' : j === 0 && f[1] === 'com' ? 'sf_' + (b.sfTypes[q] || 'vac') : q % 2 ? 'f4' : 'f3';
        obox(F, a + 0.8, a + bw - 0.8, -0.8, 0, y0 + 1.2, y1 - 1.2, k);
        if (j === 0 && f[1] !== 'mfg')
          obox(F, a + 2.5, a + 2.5 + Math.min(5, bw / 3), -1.4, -0.8, 0.2, Math.min(9, y1 - 1.5), 'door');
      }
    });
  }
  function rowHouse(base, F, u0, u1, lot) {
    const fl = rnd(base.i, base.k, base.f, lot, 21) < 0.5 ? 2 : 3,
      h = fl * S.resH,
      dep = S.lotD - Math.min(S.rear, S.lotD - 15);
    const b = Object.assign({}, base, {
      id: B.length,
      lot,
      u0,
      u1,
      nGroup: base.n,
      nf: fl,
      Hall: h,
      H: h,
      gfa: (u1 - u0) * dep * fl,
      boxes: [{ a0: u0, a1: u1, v0: 0, v1: dep, y0: 0, y1: h, kind: 'row', fh: S.resH }],
    });
    B.push(b);
    emit(b, F);
  }
  function genFace(i, k, r, zone, F) {
    const n = Math.max(1, Math.floor(F.len / S.lotW)),
      uw = F.len / n,
      fk = `${i},${k},${F.f}`;
    let sizes = r < 0 ? Array(n).fill(1) : S.groups[fk];
    if (r >= 0 && (!Array.isArray(sizes) || sizes.reduce((a, c) => a + c, 0) !== n || sizes.some((c) => !(c >= 1))))
      sizes = defSizes(n, r, i, k, F.f);
    const AR = (S.areas || []).filter((a) => a.i === i && a.k === k),
      BLK = new Set(),
      EMP = new Set();
    if (AR.length) {
      const Lb = G.L,
        Ld = S.lotD,
        cx = (j) => (F.f === 0 ? Ld / 2 : F.f === 1 ? Lb - Ld / 2 : Ld + (j + 0.5) * uw),
        bl = (j) => AR.some((a) => cx(j) > a.a0 && cx(j) < a.a1);
      if (Array.from({ length: n }, (_, j) => bl(j)).some(Boolean)) {
        const ns = [];
        let q = 0;
        for (const c of sizes) {
          const oe = (S.bo[fk + ':' + q] || {}).type === 'empty';
          let st = q,
            rb = bl(q);
          for (let j = q + 1; j <= q + c; j++) {
            if (j === q + c || bl(j) !== rb) {
              const st0 = ns.reduce((a, b) => a + b, 0);
              ns.push(j - st);
              if (rb) BLK.add(st0);
              else if (oe && st0 !== q) EMP.add(st0);
              st = j;
              rb = j < q + c ? bl(j) : rb;
            }
          }
          q += c;
        }
        sizes = ns;
      }
    }
    G.faceSizes[fk] = sizes;
    G.faces[fk] = F;
    let p = 0;
    sizes.forEach((c, gi) => {
      if (BLK.has(p)) {
        p += c;
        return;
      }
      const u0 = p * uw,
        u1 = (p + c) * uw,
        key = fk + ':' + p,
        o = S.bo[key] || (EMP.has(p) ? { type: 'empty' } : {}),
        base = { fk, gi, start: p, n: c, i, k, f: F.f, r, zone, face: F, lotW: uw };
      if (r < 0) rowHouse(Object.assign(base, { type: 'exist' }), F, u0, u1, p);
      else {
        const ro = o.ring && RI[o.ring] != null ? RI[o.ring] : r;
        base.r = ro;
        let type = o.type || defType(ro, i, k, F.f, p);
        if (type === 'mfg' && ro !== 2 && !o.var) type = 'mixed';
        base.variance =
          ro !== r
            ? `Ring ${ro + 1} rules on a Ring ${r + 1} block`
            : type === 'mfg' && ro !== 2
              ? 'manufacturing outside Ring 3'
              : '';
        if (!o.type && type !== 'hold') {
          let sc = rnd(i, k, F.f, p, 61);
          if (S.infillNear) {
            const c = centerXY(),
              bxc = G.bx[i] + G.L / 2,
              bzc = G.bz[k] + G.D / 2;
            sc = 0.5 * sc + 0.5 * Math.min(1, (Math.abs(bxc - c[0]) + Math.abs(bzc - c[1])) / ((G.W + G.Z) / 2));
          }
          if (!S.infill || sc >= S.infillPct / 100) type = 'today';
        }
        if (type === 'empty') {
          for (let j = 0; j < c; j++) {
            const a = F.pt(u0 + j * uw + 1.5, 1.5),
              q = F.pt(u0 + (j + 1) * uw - 1.5, S.lotD - 1.5),
              x0 = Math.min(a[0], q[0]),
              x1 = Math.max(a[0], q[0]),
              z0 = Math.min(a[1], q[1]),
              z1 = Math.max(a[1], q[1]),
              y = 1.3;
            lotFill.push(x0, y, z0, x1, y, z1, x1, y, z0, x0, y, z0, x0, y, z1, x1, y, z1);
            lotLines.push(x0, y, z0, x1, y, z0, x1, y, z0, x1, y, z1, x1, y, z1, x0, y, z1, x0, y, z1, x0, y, z0);
          }
        } else if (type === 'hold' || type === 'today') {
          for (let j = 0; j < c; j++)
            rowHouse(Object.assign({}, base, { type }), F, u0 + j * uw, u0 + (j + 1) * uw, p + j);
        } else {
          let W = F.W,
            src = 0;
          const dA = (F.off || 0) + u0,
            dB = (F.off || 0) + (F.len - u1),
            cA = F.corner && p === 0,
            cB = F.corner && p + c === n;
          if (o.side && (cA || cB)) {
            W = cA ? F.sides[0] : F.sides[1];
            src = 3;
          } else {
            if (W < 75 && F.sides[0] >= 75 && dA < S.reach) {
              W = F.sides[0];
              src = 1;
            }
            if (W < 75 && F.sides[1] >= 75 && dB < S.reach) {
              W = F.sides[1];
              src = 2;
            }
          }
          const rp = o.rp != null ? o.rp : p,
            area = (u1 - u0) * S.lotD,
            b = Object.assign(base, {
              id: B.length,
              type,
              W,
              src,
              wide: W >= 75,
              u0,
              u1,
              endA: F.corner && p === 0,
              endB: F.corner && p + c === n,
              pts: S.pts > 0 && (o.pts != null ? o.pts : rnd(i, k, F.f, rp, 13) < S.ptsShare / 100),
              tower:
                S.tower &&
                r === 0 &&
                (o.tower != null ? o.tower : area >= S.towerArea && rnd(i, k, F.f, rp, 14) < S.towerShare / 100),
              frac: o.frac != null ? o.frac : (S.varMin + rnd(i, k, F.f, rp, 15) * (100 - S.varMin)) / 100,
              swFrac: o.swFrac != null ? o.swFrac : (S.swVarMin + rnd(i, k, F.f, rp, 16) * (100 - S.swVarMin)) / 100,
              tag: o.label || '',
              own: o.frac != null || o.swFrac != null,
            });
          massing(b);
          b.sfTypes = Array.from(
            { length: b.storefronts },
            (_, q) => S.sf[fk + ':' + p + ':' + q] || pickSF(i, k, F.f, p * 64 + q),
          );
          B.push(b);
          emit(b, F);
        }
      }
      p += c;
    });
  }
  function genBlock(i, k) {
    const zone = S.zones[k * G.nbx + i],
      x0 = G.bx[i],
      z0 = G.bz[k],
      L = G.L,
      D = G.D,
      Ld = S.lotD;
    if (S.sidewalk > 0) {
      const aw = G.aw,
        sw = G.sw,
        w = (v) => Math.max(0, Math.min(S.sidewalk, v / 2 - 8)),
        a = w(aw[i]),
        b = w(aw[i + 1]),
        c = w(sw[k]),
        d = w(sw[k + 1]);
      gbox(x0 - a, x0 + L + b, z0 - c, z0 + D + d, 0, 0.45, 'walk');
    }
    gbox(x0, x0 + L, z0, z0 + D, 0, 0.8, zone === 'park' ? 'park' : 'block');
    (S.areas || [])
      .filter((a) => a.i === i && a.k === k)
      .forEach((a, ai) => {
        const xa = x0 + a.a0,
          xb = x0 + a.a1;
        if (a.t === 'park') {
          gbox(xa, xb, z0, z0 + D, 0.8, 1.1, 'park');
          const n = Math.round(((xb - xa) * D) / 3500);
          for (let t = 0; t < n; t++)
            trees.push([
              xa + 14 + rnd(i, k, t, ai, 41) * Math.max(1, xb - xa - 28),
              z0 + 14 + rnd(i, k, t, ai, 42) * (D - 28),
              7 + rnd(i, k, t, ai, 43) * 5,
            ]);
        } else {
          const parts = Math.max(1, Math.round((xb - xa) / 220)),
            w = (xb - xa - 20) / parts;
          for (let q = 0; q < parts; q++) {
            const h = 25 + Math.round(rnd(i, k, q, ai, 32) * 3) * 5,
              xq = xa + 10 + q * w,
              b = { id: B.length, type: 'ind', i, k, q: 100 + ai * 10 + q, zone, r: -1, Hall: h, H: h, gfa: 0 };
            B.push(b);
            const gh = ghosting() && !inSel(b),
              wb = [xq + 4, xq + w - 4, 0.8, h + 0.8, z0 + 10, z0 + D - 10];
            b.wb = [wb];
            pushBox(acc(gh ? 'ghost' : 'ind'), wb[0], wb[1], wb[2], wb[3], wb[4], wb[5], h, b.id, gh ? gedges : edges);
            const bi = k * G.nbx + i;
            if (h > blockH[bi]) blockH[bi] = h;
          }
        }
      });
    if (zone === 'blank') return;
    if (zone === 'park') {
      const n = Math.round((L * D) / 3500);
      for (let t = 0; t < n; t++)
        trees.push([
          x0 + 18 + rnd(i, k, t, 1) * (L - 36),
          z0 + 18 + rnd(i, k, t, 2) * (D - 36),
          7 + rnd(i, k, t, 3) * 5,
        ]);
      return;
    }
    if (zone === 'ind') {
      const parts = 2 + Math.floor(rnd(i, k, 0, 0, 31) * 2),
        w = (L - 20) / parts;
      for (let q = 0; q < parts; q++) {
        const h = 25 + Math.round(rnd(i, k, q, 0, 32) * 3) * 5,
          xa = x0 + 10 + q * w,
          b = { id: B.length, type: 'ind', i, k, q, zone, r: -1, Hall: h, H: h, gfa: 0 };
        B.push(b);
        const gh = ghosting() && !inSel(b),
          wb = [xa + 4, xa + w - 4, 0.8, h + 0.8, z0 + 10, z0 + D - 10];
        b.wb = [wb];
        pushBox(acc(gh ? 'ghost' : 'ind'), wb[0], wb[1], wb[2], wb[3], wb[4], wb[5], h, b.id, gh ? gedges : edges);
        const bi = k * G.nbx + i;
        if (h > blockH[bi]) blockH[bi] = h;
      }
      return;
    }
    const r = zone === 'r1' ? 0 : zone === 'r2' ? 1 : zone === 'r3' ? 2 : -1,
      inner = L - 2 * Ld,
      aw = G.aw,
      sw = G.sw;
    const faces = [
      {
        f: 0,
        W: aw[i],
        len: D,
        pt: (u, v) => [x0 + v, z0 + u],
        sides: [sw[k], sw[k + 1]],
        corner: true,
        front: 'avenue',
      },
      {
        f: 1,
        W: aw[i + 1],
        len: D,
        pt: (u, v) => [x0 + L - v, z0 + u],
        sides: [sw[k], sw[k + 1]],
        corner: true,
        front: 'avenue',
      },
    ];
    if (inner >= S.lotW)
      faces.push(
        {
          f: 2,
          W: sw[k],
          len: inner,
          off: Ld,
          pt: (u, v) => [x0 + Ld + u, z0 + v],
          sides: [aw[i], aw[i + 1]],
          front: 'street',
        },
        {
          f: 3,
          W: sw[k + 1],
          len: inner,
          off: Ld,
          pt: (u, v) => [x0 + Ld + u, z0 + D - v],
          sides: [aw[i], aw[i + 1]],
          front: 'street',
        },
      );
    for (const F of faces) genFace(i, k, r, zone, F);
    if (r < 0)
      for (let t = 0; t < L / 70; t++)
        trees.push([
          x0 + Ld + rnd(i, k, t, 4) * Math.max(inner, 1),
          z0 + D / 2 + (rnd(i, k, t, 5) - 0.5) * Math.min(S.rear, 40),
          6 + rnd(i, k, t, 6) * 4,
        ]);
  }

  /* ---------- three.js scene ---------- */
  if (!window.THREE || !THREE.OrbitControls) {
    $('load').textContent = 'The 3D library did not load. Check your connection and reload.';
  }
  const stage = $('stage'),
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.appendChild(renderer.domElement);
  $('load').hidden = true;
  const scene = new THREE.Scene(),
    pcam = new THREE.PerspectiveCamera(32, 1, 20, 60000),
    ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, -60000, 60000);
  let cam = ocam,
    ctl = new THREE.OrbitControls(cam, renderer.domElement);
  const TICO = {
    orbit: `<path d="M12 4a8 8 0 1 0 8 8"/><path d="M20 4v8h-8"/>`,
    pan: `<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>`,
    iso: `<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>`,
    persp: `<path d="M3 20L9 6h6l6 14z"/><path d="M6 13h12"/>`,
  };
  const tbtn = (k, l, t) => `<svg viewBox="0 0 24 24" aria-hidden="true">${TICO[k]}</svg><span>${l}</span>`;
  function cfgCtl() {
    ctl.enableDamping = true;
    ctl.screenSpacePanning = true;
    ctl.maxPolarAngle = Math.PI * (S.tool === 'eye' ? 0.62 : 0.47);
    ctl.enableRotate = true;
    const own = S.tool === 'zone' || S.tool === 'station',
      pan = S.drag === 'pan';
    ctl.mouseButtons = {
      LEFT: own ? -1 : pan ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: pan || own ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN,
    };
    ctl.touches = { ONE: own ? -1 : pan ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    {
      const b = document.getElementById('dragTog');
      if (b) {
        const o = S.drag === 'pan' ? 'orbit' : 'pan';
        b.innerHTML = tbtn(o, o === 'pan' ? 'Pan' : 'Orbit');
        b.title = S.drag === 'pan' ? 'Dragging pans. Switch to orbit' : 'Dragging orbits. Switch to pan';
      }
    }
  }
  cfgCtl();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8070, 0.62));
  const sun = new THREE.DirectionalLight(0xffffff, 0.78);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 1.2;
  scene.add(sun);
  scene.add(sun.target);
  let world = new THREE.Group(),
    selG = new THREE.Group();
  scene.add(world);
  scene.add(selG);
  const probe = document.createElement('span');
  probe.hidden = true;
  document.body.appendChild(probe);
  const C = {};
  function readColors() {
    for (const v of [
      '--scene',
      '--street',
      '--block',
      '--park',
      '--tree',
      '--water',
      '--dash',
      '--edge',
      '--g0',
      '--g1',
      '--g2',
      '--row',
      '--ind',
      '--pts',
      '--com',
      '--off',
      '--res',
      '--resMix',
      '--resMfg',
      '--mfg',
      '--z1',
      '--z2',
      '--z3',
      '--zx',
      '--zi',
      '--walk',
      '--elevS',
      '--f1',
      '--f2',
      '--f3',
      '--f4',
      '--fm',
      '--door',
      '--rule',
      '--dim',
    ]) {
      probe.hidden = false;
      probe.style.color = `var(${v})`;
      C[v.slice(2)] = new THREE.Color(getComputedStyle(probe).color);
      probe.hidden = true;
    }
    SF.forEach((t) => (C['sf_' + t[0]] = new THREE.Color(t[2])));
    scene.background = null;
  }
  const fc = document.createElement('canvas');
  fc.width = 8;
  fc.height = 64;
  {
    const g = fc.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 8, 64);
    g.fillStyle = '#a19a96';
    g.fillRect(0, 0, 8, 4);
  }
  const floorTex = new THREE.CanvasTexture(fc);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const sc = document.createElement('canvas');
  sc.width = sc.height = 64;
  {
    const g = sc.getContext('2d');
    g.fillStyle = '#1b1d20';
    g.beginPath();
    g.arc(32, 32, 24, 0, 7);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(32, 32, 16, 0, 7);
    g.stroke();
  }
  const stationTex = new THREE.CanvasTexture(sc);
  let pickables = [];
  function geom(A, uv) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(A.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(A.n, 3));
    if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(A.uv, 2));
    g.setIndex(A.ix);
    return g;
  }
  function clearGroup(g) {
    g.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
    while (g.children.length) g.remove(g.children[0]);
  }
  function lineSeg(arr, color, op, top) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    const l = new THREE.LineSegments(
      g,
      new THREE.LineBasicMaterial({ color, transparent: op < 1, opacity: op, depthTest: !top }),
    );
    if (top) l.renderOrder = 6;
    return l;
  }

  let lastGh = false;
  function build() {
    lastGh = ghosting();
    S.colorBy = S.zv ? 'use' : 'ring';
    S.overlay = 'none';
    hovKey = '';
    layout();
    clearGroup(world);
    scene.remove(world);
    world = new THREE.Group();
    scene.add(world);
    lotLines = [];
    lotFill = [];
    G.faces = {};
    accs = new Map();
    gaccs = new Map();
    oaccs = new Map();
    edges = [];
    gedges = [];
    trees = [];
    dashes = [];
    B = [];
    pickables = [];
    blockH = Array(G.nbx * G.nbz).fill(0);
    const W = G.W,
      Z = G.Z;
    gbox(-W / 2, W / 2, -Z / 2, Z / 2, -14, 0, 'street');
    if (S.water) {
      gbox(-W / 2 - 520, -W / 2, -Z / 2, Z / 2, -14, -2, 'water');
      for (let q = 1; q < 6; q++) {
        const zc = -Z / 2 + (q * Z) / 6;
        gbox(-W / 2 - 300, -W / 2, zc - 22, zc + 22, -14, -0.5, 'street');
      }
    }
    for (let k = 0; k < G.nbz; k++) for (let i = 0; i < G.nbx; i++) genBlock(i, k);
    for (const key in S.elev || {}) {
      const kind = S.elev[key],
        isA = key[0] === 'a',
        idx = +key.slice(1);
      if (isA ? idx > G.nbx : idx > G.nbz) continue;
      const sw0 = isA ? G.aw[idx] : G.sw[idx],
        c = (isA ? G.ax[idx] : G.az[idx]) + sw0 / 2,
        w = sw0 * (kind === 'hwy' ? 0.7 : 0.45),
        h = kind === 'hwy' ? S.elevHwyH : S.elevRailH,
        len = isA ? Z : W;
      const bx = (a0, a1, c0, c1, y0, y1) =>
        isA ? gbox(c0, c1, a0, a1, y0, y1, 'elevS') : gbox(a0, a1, c0, c1, y0, y1, 'elevS');
      bx(-len / 2, len / 2, c - w / 2, c + w / 2, h, h + (kind === 'hwy' ? 7 : 5));
      for (let a = -len / 2 + 30; a < len / 2 - 10; a += 90) {
        bx(a - 3, a + 3, c - w / 2 + 3, c - w / 2 + 9, 0, h);
        bx(a - 3, a + 3, c + w / 2 - 9, c + w / 2 - 3, 0, h);
      }
    }
    for (const q of S.stations || [])
      if (q[2] === 'e' && q[0] <= G.nbx && q[1] <= G.nbz) {
        const [x, z] = interXY(q),
          h = S.elevRailH;
        gbox(x - 18, x + 18, z - 120, z + 120, h, h + 14, 'elevS');
        gbox(x - 4, x + 4, z - 100, z - 92, 0, h, 'elevS');
        gbox(x - 4, x + 4, z + 92, z + 100, 0, h, 'elevS');
      }
    for (let i = 0; i <= G.nbx; i++)
      if (G.aw[i] >= 75) {
        const x = G.ax[i] + G.aw[i] / 2;
        for (let z = -Z / 2 + 10; z < Z / 2 - 20; z += 45) dashes.push([x, z + 10, 2, 20]);
      }
    for (let k = 0; k <= G.nbz; k++)
      if (G.sw[k] >= 75) {
        const z = G.az[k] + G.sw[k] / 2;
        for (let x = -W / 2 + 10; x < W / 2 - 20; x += 45) dashes.push([x + 10, z, 20, 2]);
      }
    for (const [k, A] of gaccs) {
      const m = new THREE.Mesh(geom(A, false), new THREE.MeshLambertMaterial({ color: C[k] }));
      m.receiveShadow = true;
      world.add(m);
    }
    for (const [k, A] of accs) {
      const gh = k === 'ghost',
        m = new THREE.Mesh(
          geom(A, !gh),
          gh
            ? new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.07, depthWrite: false })
            : new THREE.MeshLambertMaterial({ color: C[k], map: floorTex }),
        );
      m.castShadow = !gh;
      m.receiveShadow = !gh;
      m.userData.bids = A.bids;
      world.add(m);
      pickables.push(m);
    }
    for (const [k, A] of oaccs) {
      const m = new THREE.Mesh(geom(A, false), new THREE.MeshLambertMaterial({ color: C[k] }));
      world.add(m);
    }
    world.add(lineSeg(edges, C.edge, 0.55));
    if (lotLines.length) world.add(lineSeg(lotLines, '#60a5fa', 0.95));
    if (lotFill.length) {
      const fg = new THREE.BufferGeometry();
      fg.setAttribute('position', new THREE.Float32BufferAttribute(lotFill, 3));
      world.add(
        new THREE.Mesh(
          fg,
          new THREE.MeshBasicMaterial({
            color: '#437efc',
            transparent: true,
            opacity: 0.28,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        ),
      );
    }
    if (gedges.length) world.add(lineSeg(gedges, C.dash, 0.1));
    if (trees.length) {
      const tm = new THREE.InstancedMesh(
          new THREE.IcosahedronGeometry(1, 0),
          new THREE.MeshLambertMaterial({ color: C.tree }),
          trees.length,
        ),
        o = new THREE.Object3D();
      trees.forEach((t, j) => {
        o.position.set(t[0], t[2] + 1, t[1]);
        o.scale.set(t[2], t[2] * 0.9, t[2]);
        o.updateMatrix();
        tm.setMatrixAt(j, o.matrix);
      });
      tm.castShadow = true;
      world.add(tm);
    }
    if (dashes.length) {
      const dm = new THREE.InstancedMesh(
          new THREE.BoxGeometry(1, 1, 1),
          new THREE.MeshBasicMaterial({ color: C.dash }),
          dashes.length,
        ),
        o = new THREE.Object3D();
      dashes.forEach((d, j) => {
        o.position.set(d[0], 0.3, d[1]);
        o.scale.set(d[2], 0.4, d[3]);
        o.updateMatrix();
        dm.setMatrixAt(j, o.matrix);
      });
      world.add(dm);
    }
    if (S.zv) {
      const zop = 0.8,
        ZK = (j) => ZVOL[S.zones[j]],
        HK = {},
        tri = {},
        ln = {};
      for (let j = 0; j < G.nbx * G.nbz; j++) {
        const key = ZK(j);
        if (key) HK[key] = Math.max(HK[key] || 0, blockH[j] || 0);
      }
      for (const key in HK) HK[key] = Math.max(HK[key], 20) + 10;
      for (let k = 0; k < G.nbz; k++)
        for (let i = 0; i < G.nbx; i++) {
          const j = k * G.nbx + i,
            key = ZK(j);
          if (!key) continue;
          tri[key] = tri[key] || [];
          ln[key] = ln[key] || [];
          const T = tri[key],
            E = ln[key],
            h = HK[key],
            y0 = 0.9;
          const x0 = G.bx[i] - (i ? G.aw[i] / 2 : 6),
            x1 = G.bx[i] + G.L + (i < G.nbx - 1 ? G.aw[i + 1] / 2 : 6),
            z0 = G.bz[k] - (k ? G.sw[k] / 2 : 6),
            z1 = G.bz[k] + G.D + (k < G.nbz - 1 ? G.sw[k + 1] / 2 : 6);
          const q = (a, b, c, d) => T.push(...a, ...b, ...c, ...a, ...c, ...d);
          q([x0, h, z0], [x1, h, z0], [x1, h, z1], [x0, h, z1]);
          const nb = (ii, kk) => ii >= 0 && kk >= 0 && ii < G.nbx && kk < G.nbz && ZK(kk * G.nbx + ii) === key;
          const sides = [
            [!nb(i, k - 1), [x0, z0], [x1, z0]],
            [!nb(i, k + 1), [x0, z1], [x1, z1]],
            [!nb(i - 1, k), [x0, z0], [x0, z1]],
            [!nb(i + 1, k), [x1, z0], [x1, z1]],
          ];
          for (const [on, a, b] of sides)
            if (on) {
              q([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]]);
              E.push(a[0], h, a[1], b[0], h, b[1], a[0], y0, a[1], b[0], y0, b[1]);
            }
          const cs = [
            [x0, z0, 0, 2],
            [x1, z0, 0, 3],
            [x0, z1, 1, 2],
            [x1, z1, 1, 3],
          ];
          for (const [cx, cz, s1, s2] of cs) if (sides[s1][0] && sides[s2][0]) E.push(cx, y0, cz, cx, h, cz);
        }
      for (const key in tri) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(tri[key], 3));
        const m = new THREE.Mesh(
          g,
          new THREE.MeshBasicMaterial({
            color: C[key],
            transparent: true,
            opacity: (key === 'zx' ? 0.12 : 0.2) * zop,
            depthWrite: false,
            side: THREE.DoubleSide,
          }),
        );
        m.renderOrder = 3;
        world.add(m);
        if (ln[key].length) world.add(lineSeg(ln[key], C[key], 0.9));
      }
    } else if (S.outlines || S.tool === 'zone') {
      const by = { r1: [], r2: [], r3: [] };
      for (let k = 0; k < G.nbz; k++)
        for (let i = 0; i < G.nbx; i++) {
          const z = S.zones[k * G.nbx + i];
          if (!by[z]) continue;
          const a = G.bx[i] + 5,
            b = G.bx[i] + G.L - 5,
            c = G.bz[k] + 5,
            d = G.bz[k] + G.D - 5,
            y = 1.6;
          by[z].push(a, y, c, b, y, c, b, y, c, b, y, d, b, y, d, a, y, d, a, y, d, a, y, c);
        }
      for (const z in by) if (by[z].length) world.add(lineSeg(by[z], C[z.replace('r', 'z')], 1));
    }
    dimsL = [];
    if (S.edgeDims) {
      const DL = [],
        y = 1.2,
        zE = Z / 2 + 30,
        xE = -W / 2 - 30,
        lab = (x, z, t) => dimsL.push({ t, p: new THREE.Vector3(x, y, z) });
      const segX = (a, b, t, z) => {
          DL.push(a, y, z, b, y, z, a, y, z - 8, a, y, z + 8, b, y, z - 8, b, y, z + 8);
          lab((a + b) / 2, z, t);
        },
        segZ = (a, b, t, x) => {
          DL.push(x, y, a, x, y, b, x - 8, y, a, x + 8, y, a, x - 8, y, b, x + 8, y, b);
          lab(x, (a + b) / 2, t);
        };
      for (let i = 0; i <= G.nbx; i++) {
        segX(G.ax[i], G.ax[i] + G.aw[i], G.aw[i] + ' ft', zE + 28);
        if (i < G.nbx) segX(G.bx[i], G.bx[i] + G.L, G.L + ' ft block', zE);
      }
      for (let k = 0; k <= G.nbz; k++) {
        segZ(G.az[k], G.az[k] + G.sw[k], G.sw[k] + ' ft', xE - 28);
        if (k < G.nbz) segZ(G.bz[k], G.bz[k] + G.D, G.D + ' ft block', xE);
      }
      world.add(lineSeg(DL, C.rule, 0.9));
    }
    boardSF = {};
    let gfa = 0,
      lot = 0,
      nb = 0,
      ht = 0,
      sf = 0;
    for (const b of B) {
      (b.sfTypes || []).forEach((t) => (boardSF[t] = (boardSF[t] || 0) + 1));
      if (b.Hall > ht) ht = b.Hall;
      if (b.r >= 0 && b.type !== 'exist' && b.type !== 'ind') {
        gfa += b.gfa;
        if (b.type !== 'hold') {
          nb++;
          sf += b.storefronts || 0;
        }
      }
    }
    S.zones.forEach((z) => {
      if (z[0] === 'r') lot += G.L * G.D;
    });
    $('k-ht').textContent = fmt(ht) + ' ft';
    $('ssum').textContent = `${fmt(ht)} ft tallest, FAR ${lot ? (gfa / lot).toFixed(1) : '0'}, ${fmt(sf)} storefronts`;
    $('k-far').textContent = lot ? (gfa / lot).toFixed(1) : '0';
    $('k-sf').textContent = fmt(sf);
    $('k-n').textContent = fmt(nb);
    const R = Math.hypot(W, Z) * 0.58;
    sun.position.set(-R * 0.62, R * 1.15, R * 0.42);
    sun.target.position.set(0, 0, 0);
    Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 10, far: R * 4 });
    sun.shadow.camera.updateProjectionMatrix();
    legend();
    highlight();
    card();
    mixRows();
    save();
    if (focusNext) {
      focusNext = false;
      focusSel();
    }
  }
  let focusNext = false;
  function focusSel() {
    const L = selList();
    if (!L.length) return;
    let a = [1e9, -1e9, 0, 0, 1e9, -1e9];
    for (const b of L)
      for (const w of b.wb || []) {
        a[0] = Math.min(a[0], w[0]);
        a[1] = Math.max(a[1], w[1]);
        a[3] = Math.max(a[3], w[3]);
        a[4] = Math.min(a[4], w[4]);
        a[5] = Math.max(a[5], w[5]);
      }
    const c = new THREE.Vector3((a[0] + a[1]) / 2, a[3] / 3, (a[4] + a[5]) / 2),
      d = c.clone().sub(ctl.target);
    ctl.target.add(d);
    cam.position.add(d);
    if (cam === ocam) {
      const ext = Math.max(a[1] - a[0], a[5] - a[4], a[3]) * 1.4;
      cam.zoom = clamp((ocam.top - ocam.bottom) / ext / 1.6, 1, 40);
      cam.updateProjectionMatrix();
    }
    ctl.update();
  }
  let pend = false;
  let tags = [],
    tagEls = [],
    dimsL = [],
    dimEls = [];
  function renderDims() {
    $('dims').innerHTML = dimsL.map(() => '<span class="dlbl"></span>').join('');
    dimEls = [...$('dims').children];
    dimEls.forEach((e, j) => (e.textContent = dimsL[j].t));
  }
  function renderTags() {
    tags = B.filter((b) => b.tag && b.wb && b.wb.length).map((b) => {
      let h = 0,
        x = 0,
        z = 0;
      for (const w of b.wb) {
        h = Math.max(h, w[3]);
      }
      const w = b.wb[0];
      x = (w[0] + w[1]) / 2;
      z = (w[4] + w[5]) / 2;
      return { t: b.tag, p: new THREE.Vector3(x, h + 4, z) };
    });
    $('tags').innerHTML = tags.map((t) => '<span class="btag"></span>').join('');
    tagEls = [...$('tags').children];
    tagEls.forEach((e, j) => (e.textContent = tags[j].t));
  }
  const rebuild = () => {
    if (pend) return;
    pend = true;
    requestAnimationFrame(() => {
      pend = false;
      try {
        build();
        renderTags();
        renderDims();
        if (pendPlace) {
          const q = pendPlace;
          if (!blockHasEmpty(q.i, q.k) && !q.tried) {
            q.tried = 1;
            emptyBlock(q.i, q.k);
            rebuild();
          } else {
            pendPlace = null;
            placeAt(q.x, q.z, q);
          }
        }
      } catch (e) {
        console.error(e);
      }
    });
  };
  renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    window.__le = 0;
    rebuild();
  });

  /* ---------- highlight, measurements, labels ---------- */
  let labels = [],
    labelEls = [];
  function setLabels(list) {
    labels = list;
    $('labels').innerHTML = list.map((l) => `<span class="lbl">${l.t}</span>`).join('');
    labelEls = [...$('labels').children];
  }
  const boxEdges = (E, w) => {
    const [x0, x1, y0, y1, z0, z1] = w;
    E.push(
      x0,
      y1,
      z0,
      x1,
      y1,
      z0,
      x1,
      y1,
      z0,
      x1,
      y1,
      z1,
      x1,
      y1,
      z1,
      x0,
      y1,
      z1,
      x0,
      y1,
      z1,
      x0,
      y1,
      z0,
      x0,
      y0,
      z0,
      x0,
      y1,
      z0,
      x1,
      y0,
      z0,
      x1,
      y1,
      z0,
      x1,
      y0,
      z1,
      x1,
      y1,
      z1,
      x0,
      y0,
      z1,
      x0,
      y1,
      z1,
    );
  };
  let miniAnchor = null;
  function selRect(an) {
    const pts = [];
    if (sel && sel.i != null && sel.k != null && G.bx[sel.i] != null) {
      const x0 = G.bx[sel.i],
        z0 = G.bz[sel.k],
        h = Math.max(blockH[sel.k * G.nbx + sel.i] || 0, 10);
      for (const x of [x0, x0 + G.L]) for (const z of [z0, z0 + G.D]) for (const y of [0, h]) pts.push([x, y, z]);
    } else pts.push([an.x, an.y, an.z]);
    let r = [1e9, 1e9, -1e9, -1e9];
    for (const q of pts) {
      pv.set(q[0], q[1], q[2]).project(cam);
      const x = ((pv.x + 1) / 2) * VW,
        y = ((1 - pv.y) / 2) * VH;
      r = [Math.min(r[0], x), Math.min(r[1], y), Math.max(r[2], x), Math.max(r[3], y)];
    }
    if (pts.length === 1) {
      r[0] -= 8;
      r[2] += 8;
      r[1] -= 8;
      r[3] += 8;
    }
    return r;
  }
  function computeAnchor() {
    if (!sel) return null;
    if (sel.kind === 'station') {
      const q = S.stations[sel.idx];
      if (!q) return null;
      const p = interXY(q);
      return new THREE.Vector3(p[0], 0, p[1]);
    }
    if (sel.kind === 'center') {
      const p = centerXY();
      return new THREE.Vector3(p[0], 0, p[1]);
    }
    if (sel.kind === 'lot') {
      const F = G.faces[sel.fk];
      if (!F) return null;
      const p = F.pt((sel.lot + 0.5) * sel.uw, S.lotD / 2);
      return new THREE.Vector3(p[0], 2, p[1]);
    }
    const L = selList();
    if (!L.length)
      return sel.kind === 'blk' ? new THREE.Vector3(G.bx[sel.i] + G.L / 2, 20, G.bz[sel.k] + G.D / 2) : null;
    const a = [1e9, -1e9, 0, 1e9, -1e9];
    for (const b of L)
      for (const w of b.wb || []) {
        a[0] = Math.min(a[0], w[0]);
        a[1] = Math.max(a[1], w[1]);
        a[2] = Math.max(a[2], w[3]);
        a[3] = Math.min(a[3], w[4]);
        a[4] = Math.max(a[4], w[5]);
      }
    return new THREE.Vector3((a[0] + a[1]) / 2, a[2], (a[3] + a[4]) / 2);
  }
  function fat(arr, color, px) {
    if (!THREE.LineSegments2 || !THREE.LineMaterial) return lineSeg(arr, color, 1, true);
    const g = new THREE.LineSegmentsGeometry();
    g.setPositions(arr);
    const m = new THREE.LineMaterial({
      color: new THREE.Color(color).getHex(),
      linewidth: px,
      depthTest: false,
      transparent: true,
    });
    m.resolution.set(VW, VH);
    const o = new THREE.LineSegments2(g, m);
    o.renderOrder = 7;
    return o;
  }
  function highlight() {
    clearGroup(selG);
    miniAnchor = computeAnchor();
    if (sel && sel.kind === 'lot') {
      const F = G.faces[sel.fk];
      if (F) {
        const a = F.pt(sel.lot * sel.uw, 0),
          q = F.pt((sel.lot + sel.ntake) * sel.uw, S.lotD),
          x0 = Math.min(a[0], q[0]),
          x1 = Math.max(a[0], q[0]),
          z0 = Math.min(a[1], q[1]),
          z1 = Math.max(a[1], q[1]),
          y = 1.6;
        selG.add(
          lineSeg(
            [x0, y, z0, x1, y, z0, x1, y, z0, x1, y, z1, x1, y, z1, x0, y, z1, x0, y, z1, x0, y, z0],
            C.rule,
            1,
            true,
          ),
        );
      }
      setLabels([]);
      return;
    }
    const list = selList(),
      lab = [];
    if (!list.length || (S.tool !== 'inspect' && S.tool !== 'custom')) {
      setLabels([]);
      return;
    }
    const E = [];
    for (const b of list) for (const w of b.wb || []) boxEdges(E, w);
    selG.add(lineSeg(E, C.rule, 1, true));
    const M = [],
      V = (p, y) => new THREE.Vector3(p[0], y + 0.8, p[1]),
      push = (...vs) => vs.forEach((v) => M.push(v.x, v.y, v.z));
    if (sel.kind === 'b' && list[0].face) {
      const b = list[0],
        F = b.face,
        P = (u, v, y) => V(F.pt(u, v), y),
        off = -16,
        w = b.u1 - b.u0;
      if (b.swA) {
        const Ld = S.lotD,
          vr = Ld - b.rear,
          nf = Math.min(b.full || 1, b.fl.length),
          gH = sumH(b.fl.slice(0, nf)) || S.comH,
          stp = Math.min(S.stepMinR[b.r] || 0, vr - 1),
          hs = Math.min(b.cap, b.swA + b.slope * stp),
          dc = Math.min(Math.max(stp, (b.cap - b.swA) / b.slope), vr - 1);
        const prof = (pts) => {
          const L = [];
          for (const u of [b.u0, b.u1])
            for (let q = 0; q < pts.length - 1; q++) {
              const a = P(u, pts[q][0], pts[q][1]),
                c = P(u, pts[q + 1][0], pts[q + 1][1]);
              L.push(a.x, a.y, a.z, c.x, c.y, c.z);
            }
          for (const q of pts) {
            const a = P(b.u0, q[0], q[1]),
              c = P(b.u1, q[0], q[1]);
            L.push(a.x, a.y, a.z, c.x, c.y, c.z);
          }
          return L;
        };
        selG.add(
          fat(
            prof([
              [0, 0],
              [0, b.swA],
              [Math.min((b.cap - b.swA) / b.slope, vr - 1), b.cap],
              [vr, b.cap],
              [vr, gH],
              [Ld, gH],
              [Ld, 0],
              [0, 0],
            ]),
            '#ef4444',
            2.5,
          ),
        );
        if (b.lim > b.cap + 0.01)
          selG.add(
            fat(
              prof([
                [dc, b.cap],
                [dc, b.lim],
                [vr, b.lim],
                [vr, b.cap],
              ]),
              '#fb7185',
              2.5,
            ),
          );
      }
      if (S.measure) {
        push(
          P(b.u0, off, 0),
          P(b.u1, off, 0),
          P(b.u0, off - 6, 0),
          P(b.u0, off + 6, 0),
          P(b.u1, off - 6, 0),
          P(b.u1, off + 6, 0),
          P(b.u0, off, 0),
          P(b.u0, off, b.Hall),
        );
        lab.push(
          { p: P((b.u0 + b.u1) / 2, off - 30, 0), t: `${fmt(w)} ft, ${b.n} lot${b.n > 1 ? 's' : ''}` },
          { p: P(b.u0, off, b.Hall + 14), t: `${fmt(b.Hall)} ft` },
        );
        if (b.swBuilt && b.nf > b.np) {
          push(P(b.u0, off - 6, b.swBuilt), P(b.u0, off + 6, b.swBuilt));
          lab.push(
            { p: P(b.u0, off - 70, b.swBuilt), t: `street wall ${fmt(b.swBuilt)} ft` },
            { p: P((b.u0 + b.u1) / 2, b.d / 2, b.swBuilt + 10), t: `setback ${fmt(b.d)} ft` },
          );
        }
      }
    } else if (S.measure && sel.kind === 'row') {
      const F = list[0].face;
      if (F) {
        const P = (u, v, y) => V(F.pt(u, v), y),
          off = -16,
          nb = list.filter((b) => b.swA);
        push(
          P(0, off, 0),
          P(F.len, off, 0),
          P(0, off - 6, 0),
          P(0, off + 6, 0),
          P(F.len, off - 6, 0),
          P(F.len, off + 6, 0),
        );
        lab.push({ p: P(F.len / 2, off - 16, 0), t: `${fmt(F.len)} ft row, ${nb.length} new buildings` });
        if (nb.length <= 24)
          for (const b of nb) lab.push({ p: P((b.u0 + b.u1) / 2, (b.d || 0) + 20, b.Hall + 12), t: `${fmt(b.Hall)}` });
      }
    } else if (S.measure && sel.kind === 'blk') {
      const x0 = G.bx[sel.i],
        z0 = G.bz[sel.k],
        x1 = x0 + G.L,
        z1 = z0 + G.D,
        y = 1;
      M.push(x0, y, z1 + 16, x1, y, z1 + 16, x0 - 16, y, z0, x0 - 16, y, z1);
      lab.push(
        { p: new THREE.Vector3((x0 + x1) / 2, y, z1 + 34), t: `${fmt(G.L)} ft` },
        { p: new THREE.Vector3(x0 - 36, y, (z0 + z1) / 2), t: `${fmt(G.D)} ft` },
      );
      const tb = list.reduce((a, b) => (b.Hall > (a ? a.Hall : -1) ? b : a), null);
      if (tb && tb.wb) {
        const w = tb.wb[tb.wb.length - 1];
        lab.push({
          p: new THREE.Vector3((w[0] + w[1]) / 2, w[3] + 14, (w[4] + w[5]) / 2),
          t: `tallest ${fmt(tb.Hall)} ft`,
        });
      }
    }
    if (M.length) {
      const ml = lineSeg(M, C.dim, 1, true);
      ml.userData.meas = true;
      selG.add(ml);
    }
    setLabels(lab);
  }
  const blockName = (i, k) => `Block ${i + 1} across, ${k + 1} down`;
  const median = (a) => {
    const s = a.slice().sort((x, y) => x - y);
    return s.length ? s[Math.floor(s.length / 2)] : 0;
  };
  function statsHTML(list, lotArea) {
    const nb = list.filter((b) => b.swA),
      hold = list.filter((b) => b.type === 'hold').length,
      gfa = list.reduce((a, b) => a + (b.gfa || 0), 0),
      hs = nb.map((b) => b.Hall),
      sw = nb.map((b) => b.swBuilt);
    const sf = nb.reduce((a, b) => a + b.storefronts, 0),
      up = nb.reduce((a, b) => a + b.upperCom, 0),
      small = nb.filter((b) => b.small).length,
      tw = nb.filter((b) => b.tH).length;
    return `<dl><dt>Buildings</dt><dd>${nb.length} new, ${hold} holdouts${list.some((b) => b.type === 'exist') ? `, ${list.filter((b) => b.type === 'exist').length} existing` : ''}</dd>
 ${nb.length ? `<dt>Height</dt><dd>${fmt(Math.min(...hs))} to ${fmt(Math.max(...hs))} ft, median ${fmt(median(hs))} ft</dd><dt>Street wall</dt><dd>${fmt(Math.min(...sw))} to ${fmt(Math.max(...sw))} ft built</dd>` : ''}
 ${tw ? `<dt>Towers</dt><dd>${tw}</dd>` : ''}
 <dt>Storefronts</dt><dd>${sf} on the ground floor${up ? `, ${up} commercial units above` : ''}</dd>
 ${S.minAreaUp > 0 && nb.length ? `<dt>Small sites</dt><dd>${small} of ${nb.length} stop at the street wall</dd>` : ''}
 <dt>Floor area</dt><dd>${fmt(gfa)} sq ft${lotArea ? `, FAR ${(gfa / lotArea).toFixed(1)}` : ''}</dd></dl>${mixHTML(nb)}`;
  }
  function mixHTML(nb) {
    const c = {};
    nb.forEach((b) => (b.sfTypes || []).forEach((t) => (c[t] = (c[t] || 0) + 1)));
    const tot = Object.values(c).reduce((a, v) => a + v, 0);
    if (!tot) return '';
    const ts = SF.filter((t) => c[t[0]]);
    return `<div class="sfbar" role="img" aria-label="Storefront mix">${ts.map((t) => `<i style="width:${(c[t[0]] / tot) * 100}%;background:${t[2]}"></i>`).join('')}</div><div class="sflist">${ts.map((t) => `<span><span class="sw" style="background:${t[2]}"></span>${t[1]} ${c[t[0]]}</span>`).join('')}</div>`;
  }
  function oppKey(i, k, f) {
    const t = f === 0 ? [i - 1, k, 1] : f === 1 ? [i + 1, k, 0] : f === 2 ? [i, k - 1, 3] : [i, k + 1, 2];
    return t[0] >= 0 && t[0] < G.nbx && t[1] >= 0 && t[1] < G.nbz ? t.join(',') : null;
  }
  function sideStats(list) {
    const nb = list.filter((b) => b.swA);
    if (nb.length)
      return {
        sw: median(nb.map((b) => b.swBuilt)),
        H: median(nb.map((b) => b.H)),
        d: median(nb.map((b) => (b.nf > b.np ? b.d : 0))),
      };
    const h = list.filter((b) => b.H);
    return h.length ? { sw: median(h.map((b) => b.H)), H: median(h.map((b) => b.H)), d: 0 } : null;
  }
  function sectionHTML(W, Lt, Rt) {
    const dep = 70,
      base = W >= 75 ? 0.41 : 0.53,
      maxH = Math.max(Lt ? Lt.H : 0, Rt ? Rt.H : 0, 40),
      s = 200 / maxH,
      ww = (W + 2 * dep) * s,
      vw = Math.max(ww + 40, 300),
      ox = (vw - ww) / 2,
      gy = 232,
      xl = ox + dep * s,
      xr = ox + (dep + W) * s,
      tod = base * W;
    const side = (o, xs, g) => {
      if (!o)
        return `<text x="${xs + (g * dep * s) / 2}" y="${gy - 8}" text-anchor="middle" font-size="13" fill="currentColor" opacity=".6">no row</text>`;
      const xf = xs + g * dep * s,
        xd = xs + g * o.d * s;
      return `<path d="M${xf},${gy}L${xs},${gy}L${xs},${gy - o.sw * s}L${xd},${gy - o.sw * s}L${xd},${gy - o.H * s}L${xf},${gy - o.H * s}Z" fill="#a3a3a3" stroke="#0a0a0a"/><text x="${xs + (g * dep * s) / 2}" y="${gy - (o.sw * s) / 2 + 5}" text-anchor="middle" font-size="13" font-weight="600" fill="#141414">${fmt(o.sw)}</text><text x="${(xd + xf) / 2}" y="${gy - o.H * s - 5}" text-anchor="middle" font-size="13" fill="currentColor">${fmt(o.H)} ft</text>`;
    };
    const walls = [Lt, Rt].filter(Boolean),
      ratio = walls.length ? walls.reduce((a, o) => a + o.sw, 0) / walls.length / W : 0;
    return `<div class="sec"><svg viewBox="0 0 ${vw} 256" role="img" aria-label="Street section to scale"><line x1="${ox}" y1="${gy}" x2="${ox + ww}" y2="${gy}" stroke="currentColor"/>${side(Lt, xl, -1)}${side(Rt, xr, 1)}
 <line x1="${ox}" y1="${gy - tod * s}" x2="${ox + ww}" y2="${gy - tod * s}" stroke="#60a5fa" stroke-width="2" stroke-dasharray="5 4"/><text x="${xl + (xr - xl) / 2}" y="${gy + 18}" text-anchor="middle" font-size="13" fill="currentColor">${W} ft</text></svg>
 <p class="note" style="margin:6px 0 0">Section to scale, median buildings on each side. Street wall ÷ street width: <b>${ratio.toFixed(2)}</b>. Blue dashed line: today's median, ${base} × ${W} ft = ${fmt(tod)} ft, from your baseline (${W >= 75 ? 'wide' : 'narrow'} streets).</p></div>`;
  }
  function card() {
    const toMini = !!sel && (S.tool === 'inspect' || S.tool === 'custom');
    $('mini').hidden = !toMini;
    $('card').hidden = toMini || S.tool === 'inspect' || S.tool === 'custom';
    const el = toMini ? $('mbody') : $('card');
    if (sel && sel.kind === 'station') {
      const q = S.stations[sel.idx];
      if (!q) {
        sel = null;
        return card();
      }
      el.innerHTML = `<h3>Station ${sel.idx + 1}</h3><p class="where">Drag the pin to move it. It snaps to the nearest intersection. ${S.stations.length > 1 ? `There are ${S.stations.length} stations. The hub center sits between them unless you moved it.` : ''}</p><label class="chk"><input type="checkbox" id="rf" ${S.ringFollow ? 'checked' : ''}>Rings follow the pins</label>${S.stations.length > 1 ? '<div class="btns"><button class="btn" id="rmst">Remove this station</button></div>' : ''}`;
      $('rf').onchange = (e) => {
        S.ringFollow = e.target.checked;
        save();
      };
      if ($('rmst'))
        $('rmst').onclick = () => {
          S.stations.splice(sel.idx, 1);
          sel = null;
          if (S.ringFollow && S.centerAuto) autoZones('follow');
          rebuild();
        };
      return;
    }
    if (sel && sel.kind === 'center') {
      el.innerHTML = `<h3>Hub center</h3><p class="where">Walking rings are measured from this point. ${S.centerAuto ? `It sits at the midpoint of ${S.stations.length > 1 ? 'the stations' : 'the station'}.` : 'You placed it by hand.'}</p><label class="chk"><input type="checkbox" id="rf" ${S.ringFollow ? 'checked' : ''}>Rings follow the pins</label><div class="btns"><button class="btn" id="ctr">Reset to the stations</button><button class="btn" id="redraw">Redraw rings now</button></div><p class="note">Redrawing keeps parks and industrial blocks and repaints every other block.</p>`;
      $('rf').onchange = (e) => {
        S.ringFollow = e.target.checked;
        save();
      };
      $('ctr').onclick = () => {
        S.centerAuto = true;
        S.center = null;
        if (S.ringFollow) autoZones('follow');
        rebuild();
      };
      $('redraw').onclick = () => {
        autoZones(true);
        rebuild();
      };
      return;
    }
    if (sel && sel.kind === 'lot') {
      const avail = sel.gStart + sel.gSize - sel.lot,
        z = ZN[S.zones[sel.k * G.nbx + sel.i]],
        r = { r1: 0, r2: 1, r3: 2 }[S.zones[sel.k * G.nbx + sel.i]];
      sel.ntake = clamp(sel.ntake, 1, avail);
      el.innerHTML = `<h3>Empty lot</h3><p class="where">${blockName(sel.i, sel.k)}, ${z[0]}. ${avail} empty lot${avail > 1 ? 's' : ''} from here along the street, ${fmt(sel.uw)} ft each.</p><div class="crow"><label for="nty">Build</label><select id="nty">${typeOpts(r, 'mixed').replace(/<option value="empty"[^>]*>[^<]*<\/option>/, '')}</select></div><div class="crow frow"><span>Lots</span><span class="step"><button id="nm" aria-label="One lot fewer">−</button><span>${sel.ntake} ${sel.ntake > 1 ? 'lots' : 'lot'}, ${fmt(sel.ntake * sel.uw)} ft</span><button id="np" aria-label="One lot more">+</button></span></div><div class="btns"><button class="btn primary" id="nb">Build here</button></div>`;
      $('nm').onclick = () => {
        sel.ntake = Math.max(1, sel.ntake - 1);
        card();
        highlight();
      };
      $('np').onclick = () => {
        sel.ntake = Math.min(avail, sel.ntake + 1);
        card();
        highlight();
      };
      $('nb').onclick = () => buildOnLot($('nty').value);
      return;
    }
    if (S.tool === 'eye') {
      if (!eye) {
        el.innerHTML = `<h3>Street view</h3><p class="where" style="margin:2px 0 0">Tap any street or avenue to stand in the middle of it at eye level.</p>`;
        return;
      }
      const Lb = eye.L ? B.filter((b) => b.fk === eye.L) : [],
        Rb = eye.R ? B.filter((b) => b.fk === eye.R) : [];
      el.innerHTML = `<h3>On a ${eye.W} ft ${eye.W >= 75 ? 'wide' : 'narrow'} ${eye.name}</h3><p class="where">The two rows facing each other here. Drag to look around.</p>${sectionHTML(eye.W, Lb.length ? sideStats(Lb) : null, Rb.length ? sideStats(Rb) : null)}`;
      return;
    }
    if (S.tool === 'station') {
      el.innerHTML = `<h3>Station</h3><p class="where">Drag the station, or tap an intersection. It snaps to the nearest one. Rings are walking time along the street grid to each block centre at ${S.walk} mph.</p><label class="chk"><input type="checkbox" id="rf" ${S.ringFollow ? 'checked' : ''}>Rings follow the station</label><div class="btns" style="margin-top:6px"><button class="btn" id="redraw">Redraw rings now</button></div><p class="note">Redrawing keeps parks and industrial blocks and repaints every other block, so hand-painted rings are replaced.</p>`;
      $('redraw').onclick = () => {
        autoZones(true);
        rebuild();
      };
      $('rf').onchange = (e) => {
        S.ringFollow = e.target.checked;
        save();
      };
      return;
    }
    if (S.tool === 'street' && streetMode) {
      el.innerHTML = `<h3>${streetMode === 'rail' ? 'Elevated rail' : 'Elevated highway'}</h3><p class="where">Tap an avenue or street to add or remove it. The structure is schematic, and its heights are test values under Lots and streets. Zoning next to it does not change yet.</p>`;
      return;
    }
    if (S.tool === 'street') {
      el.innerHTML = `<h3>Streets</h3><p class="where">Tap a street to switch it between narrow (${S.street} ft) and wide (${S.avenue} ft). Wide means 75 ft or more, so it gets the wide street multiple and dashed lanes.</p>`;
      return;
    }
    if (sel && sel.kind === 'blk') {
      const { i, k } = sel,
        z = S.zones[k * G.nbx + i],
        bs = B.filter((b) => b.i === i && b.k === k);
      el.innerHTML = `<h3>${ZN[z][0]}, ${ZN[z][1]}</h3><p class="where">${blockName(i, k)}. ${fmt(G.L)} × ${fmt(G.D)} ft</p>
  <dl><dt>Avenues</dt><dd>${G.aw[i]} ft west, ${G.aw[i + 1]} ft east</dd><dt>Streets</dt><dd>${G.sw[k]} ft north, ${G.sw[k + 1]} ft south</dd></dl>
  ${z[0] === 'r' || z === 'ex' ? statsHTML(bs, G.L * G.D) : ''}
  <div class="chips">${Object.keys(ZN)
    .filter((q) => (q !== 'park' && q !== 'ind') || q === z)
    .map(
      (q) =>
        `<button data-z="${q}" aria-pressed="${q === z}"><span class="sw" style="background:var(${ZCOL[q]})"></span>${ZN[q][0]}</button>`,
    )
    .join('')}</div>`;
      if (z[0] === 'r') {
        el.insertAdjacentHTML(
          'beforeend',
          `<div class="btns"><button class="btn" id="bempty">Start this block empty</button>${blockHasEmpty(i, k) ? '<button class="btn" id="bfill">Refill with ring rules</button>' : ''}</div><p class="note">Empty lots show in blue. Tap one to place a building.</p>`,
        );
        $('bempty').onclick = () => {
          emptyBlock(i, k);
          rebuild();
        };
        if ($('bfill'))
          $('bfill').onclick = () => {
            fillBlock(i, k);
            rebuild();
          };
      }
      el.querySelectorAll('[data-z]').forEach(
        (x) =>
          (x.onclick = () => {
            S.zones[k * G.nbx + i] = x.dataset.z;
            fillBlock(i, k);
            S.areas = (S.areas || []).filter((a) => a.i !== i || a.k !== k);
            rebuild();
          }),
      );
      return;
    }
    if (sel && sel.kind === 'row') {
      const bs = selList(),
        F = bs[0] && bs[0].face;
      if (!F) {
        sel = null;
        return card();
      }
      const z = ZN[S.zones[sel.k * G.nbx + sel.i]];
      const op = oppKey(sel.i, sel.k, F.f),
        ol = op ? B.filter((b) => b.fk === op) : [];
      el.innerHTML = `<h3>${FN[F.f]}</h3><p class="where">${blockName(sel.i, sel.k)}, ${z[0]}. ${fmt(F.len)} ft of frontage on a ${F.W} ft ${F.W >= 75 ? 'wide' : 'narrow'} street</p>${statsHTML(bs, F.len * S.lotD)}${sectionHTML(F.W, ol.length ? sideStats(ol) : null, sideStats(bs))}`;
      return;
    }
    const list = selList(),
      b = sel && sel.kind !== 'row' ? list[0] : null;
    if (!b) {
      el.innerHTML = `<h3>Nothing selected</h3><p class="where" style="margin:2px 0 0">${S.tool === 'zone' ? 'Tap a block to convert it to the zone picked in the menu. It resets the block.' : `Tap a ${S.scope} to see its stats.`}</p>`;
      return;
    }
    if (b.type === 'ind') {
      el.innerHTML = `<h3>Industrial building</h3><p class="where">${blockName(b.i, b.k)}. Context massing only, ${b.H} ft. These heights are a placeholder, not data.</p>`;
      return;
    }
    const z = ZN[b.zone];
    if (b.type === 'exist' || b.type === 'hold' || b.type === 'today') {
      el.innerHTML = `<h3>${TYPES[b.type]}</h3><p class="where">${blockName(b.i, b.k)}, ${z[0]}</p>
  <dl><dt>Lot</dt><dd>1 lot, ${fmt(b.u1 - b.u0)} ft wide</dd><dt>Height</dt><dd>${b.nf} floors, ${b.H} ft</dd>${b.type !== 'exist' ? `<dt>Run</dt><dd>One of ${b.nGroup} lots in this site</dd>` : ''}</dl>
  ${b.type !== 'exist' ? `<div class="crow frow"><label for="ty">Redevelop as</label><select id="ty">${typeOpts(b.r, 'mixed')}</select></div>` : ''}`;
      if (b.type !== 'exist')
        $('ty').onchange = (e) => {
          setBo(b, { type: e.target.value });
          sel.lot = null;
          rebuild();
        };
      return;
    }
    const via =
        b.src === 3
          ? ` Faces the ${b.W} ft side street, so its street wall and height use that street's rules. Storefronts are still drawn on the avenue side.`
          : b.src
            ? ` Uses the ${b.W} ft street's rules, within ${S.reach} ft of it.`
            : '',
      fr = b.u1 - b.u0,
      swHow = S.swMode === 'fixed' ? 'fixed height' : `${clamp(b.W, 60, 100)} × ${b.m}`;
    el.innerHTML = `<h3>${TYPES[b.type]}</h3><p class="where">${blockName(b.i, b.k)}, ${z[0]} (${z[1]})</p>
 <div class="crow frow"><label for="bring">Ring</label><select id="bring">${[
   ['r1', 'Ring 1, 5 min'],
   ['r2', 'Ring 2, 10 min'],
   ['r3', 'Ring 3, 20 min'],
 ]
   .map(([v, l]) => `<option value="${v}" ${b.zone === v ? 'selected' : ''}>${l}</option>`)
   .join('')}</select></div>
 <div class="crow frow"><label for="ty">Type</label><select id="ty">${typeOpts(b.r, b.type)}</select></div>
 <div class="crow frow"><span>Lots</span><span class="step"><button id="lm" aria-label="One lot fewer">−</button><span>${b.n} ${b.n > 1 ? 'lots' : 'lot'}, ${fmt(fr)} ft</span><button id="lp" aria-label="One lot more">+</button></span></div>
 <div class="crow frow"><span>Move</span><span class="step"><button id="mvl" aria-label="Move one lot back">←</button><span>along the ${b.face.front === 'avenue' ? 'avenue' : 'street'}</span><button id="mvr" aria-label="Move one lot forward">→</button></span></div>
 <p class="note" style="margin:0 0 6px">Lots are added and moved along the ${b.face.front === 'avenue' ? 'avenue' : 'street'} it fronts, only into empty lots on this block. You can also drag the building itself. Drag anywhere else to move the view.</p>
 <div class="crow">${S.pts > 0 ? `<label class="chk"><input type="checkbox" id="cp" ${b.pts ? 'checked' : ''}>Uses points</label>` : ''}${S.tower && b.r === 0 ? `<label class="chk"><input type="checkbox" id="ct" ${b.tower ? 'checked' : ''}>Tower</label>` : ''}</div>
 <div class="crow frow"><label for="bvar">Variance</label><select id="bvar"><option value="">None, block rules</option>${['r1', 'r2', 'r3'].map((v) => `<option value="${v}" ${(S.bo[b.fk + ':' + b.start] || {}).ring === v ? 'selected' : ''}>${ZN[v][0]} rules</option>`).join('')}</select></div>${b.variance ? `<p class="note warn" style="margin:0 0 8px">Variance: ${b.variance}.</p>` : ''}
 ${b.endA || b.endB ? `<div class="row"><span>Corner faces</span><div class="seg" role="group" aria-label="Corner faces"><button id="fav" aria-pressed="${b.src !== 3}">Avenue</button><button id="fst" aria-pressed="${b.src === 3}">Side street</button></div></div>` : ''}
 <div class="own"><p class="eyebrow">This building only</p>
 <div class="row"><label for="oh">Height</label><span class="num"><input type="number" id="ohn" min="0" max="100" step="5" value="${Math.round(b.frac * 100)}">% of allowed</span><input type="range" id="oh" min="0" max="100" step="5" value="${Math.round(b.frac * 100)}" style="--p:${Math.round(b.frac * 100)}%" aria-label="Height, percent of allowed"></div>
 <div class="row"><label for="ow">Street wall</label><span class="num"><input type="number" id="own" min="30" max="100" step="5" value="${Math.round((b.swFrac || 1) * 100)}">% of allowed</span><input type="range" id="ow" min="30" max="100" step="5" value="${Math.round((b.swFrac || 1) * 100)}" style="--p:${Math.round((((b.swFrac || 1) * 100 - 30) / 70) * 100)}%" aria-label="Street wall, percent of allowed"></div>
 <div class="crow frow"><label for="otag">Label</label><input type="text" id="otag" maxlength="24" placeholder="Iteration A" value=""></div>
 ${b.own || b.tag ? '<button class="btn" id="oreset">Back to the ring rules</button>' : ''}
 <p class="note">Changes here move only this building. Rules still cap it: height stops at the allowed height, and the setback follows the slope.</p></div>
 <dl><dt>Fronts</dt><dd>${b.face.front === 'avenue' ? 'Avenue' : 'Street'}, ${b.face.W} ft, ${b.face.W >= 75 ? 'wide' : 'narrow'}.${via}</dd>
 <dt>Lot area</dt><dd>${fmt(b.area)} sq ft, ${S.lotD} ft deep${b.small ? `. <span class="warn">Under the ${fmt(S.minAreaUp)} sq ft minimum, so it stops at the street wall</span>` : ''}</dd>
 <dt>Multiple</dt><dd>${b.m} (${b.wide ? 'wide' : 'narrow'} street, ${z[0]})</dd>
 <dt>Street wall</dt><dd>${fmt(b.swA)} ft allowed (${swHow}), ${fmt(b.swBuilt)} ft built</dd>
 <dt>Setback</dt><dd>${b.nf > b.np ? `${b.d.toFixed(1)} ft, one step above the street wall, slope ${b.slope}:1` : 'None, the building stays under the street wall'}</dd>
 <dt>Height</dt><dd>${fmt(b.H)} ft of ${fmt(b.cap)} ft cap${b.ptsUsed ? `, ${fmt(b.lim)} ft with points` : ''}${b.tH ? `, tower to ${fmt(b.Hall)} ft` : ''}${b.cut ? '. Trimmed so the upper floors fit behind the slope and rear yard' : ''}${b.towerBlocked ? `. <span class="warn">A tower needs ${fmt(S.towerArea)} sq ft of lot</span>` : ''}</dd>
 <dt>Floors</dt><dd>${[b.nCom && `${b.nCom} commercial at ${S.comH} ft`, b.nOff && `${b.nOff} office at ${S.comH} ft`, b.nMfg && `${b.nMfg} manufacturing at ${S.mfgH} ft`, b.nRes && `${b.nRes} residential at ${S.resH} ft`].filter(Boolean).join(', ')}${b.nPts ? `. Top ${b.nPts} in points height` : ''}${b.tH ? `. Tower adds ${S.towerFl}` : ''}</dd>
 <dt>Storefronts</dt><dd>${b.storefronts ? `${b.storefronts} on the ground floor, ${fmt(fr / b.bays)} ft each` : 'None on the ground floor'}${b.upperCom ? `, ${b.upperCom} commercial units above` : ''}</dd>
 <dt>Rear yard</dt><dd>${b.rear} ft, above floor ${Math.min(b.full, b.np)}</dd>
 <dt>Floor area</dt><dd>${fmt(b.gfa)} sq ft, FAR ${(b.gfa / b.area).toFixed(1)} on its lot</dd></dl>${b.storefronts ? `<p class="note" style="margin:12px 0 6px">Ground-floor storefronts, in order along the street</p><div class="sfgrid">${b.sfTypes.map((t, q) => `<label><span class="sw" style="background:${SFN[t][2]}"></span><select data-q="${q}" aria-label="Storefront ${q + 1}">${SF.map((o) => `<option value="${o[0]}" ${o[0] === t ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label>`).join('')}</div>` : ''}`;
    el.querySelectorAll('.sfgrid select').forEach(
      (x) =>
        (x.onchange = () => {
          S.sf[b.fk + ':' + b.start + ':' + x.dataset.q] = x.value;
          rebuild();
        }),
    );
    $('ty').onchange = (e) => {
      setBo(b, { type: e.target.value });
      if (e.target.value === 'hold') sel.lot = b.start;
      if (e.target.value === 'empty') sel = null;
      rebuild();
    };
    $('lm').onclick = () => setLots(b, b.n - 1);
    $('lp').onclick = () => setLots(b, b.n + 1);
    if ($('mvl')) {
      $('mvl').onclick = () => moveBy(b, -1);
      $('mvr').onclick = () => moveBy(b, 1);
      $('mvl').disabled = !isE(readGroups(b.fk, b.gi)[b.gi - 1]);
      $('mvr').disabled = !isE(readGroups(b.fk, b.gi)[b.gi + 1]);
    }
    if ($('cp'))
      $('cp').onchange = (e) => {
        setBo(b, { pts: e.target.checked });
        rebuild();
      };
    if ($('ct'))
      $('ct').onchange = (e) => {
        setBo(b, { tower: e.target.checked });
        rebuild();
      };
    const own = (k, v) => {
      setBo(b, { [k]: v });
      rebuild();
    };
    if ($('bring'))
      $('bring').onchange = (e) => {
        S.zones[b.k * G.nbx + b.i] = e.target.value;
        rebuild();
      };
    if ($('bvar'))
      $('bvar').onchange = (e) => {
        setBo(b, { ring: e.target.value || null });
        rebuild();
      };
    if ($('fav')) {
      $('fav').onclick = () => own('side', false);
      $('fst').onclick = () => own('side', true);
    }
    if ($('oh')) {
      $('otag').value = b.tag;
      $('oh').onchange = $('ohn').onchange = (e) => own('frac', clamp(+e.target.value, 0, 100) / 100);
      $('ow').onchange = $('own').onchange = (e) => own('swFrac', clamp(+e.target.value, 30, 100) / 100);
      $('oh').oninput = (e) => {
        $('ohn').value = e.target.value;
        e.target.style.setProperty('--p', e.target.value + '%');
      };
      $('ow').oninput = (e) => {
        $('own').value = e.target.value;
        e.target.style.setProperty('--p', ((e.target.value - 30) / 70) * 100 + '%');
      };
      $('otag').onchange = (e) => own('label', e.target.value.trim().slice(0, 24));
      if ($('oreset'))
        $('oreset').onclick = () => {
          const k = b.fk + ':' + b.start,
            o = S.bo[k] || {};
          delete o.frac;
          delete o.swFrac;
          delete o.label;
          rebuild();
        };
    }
  }
  function typeOpts(r, cur) {
    return ['empty', 'mixed', 'res', 'office', ...(r === 2 ? ['mfg'] : []), 'hold']
      .map((t) => `<option value="${t}" ${t === cur ? 'selected' : ''}>${TYPES[t]}</option>`)
      .join('');
  }
  function setBo(b, o) {
    const k = b.fk + ':' + b.start;
    S.bo[k] = Object.assign(S.bo[k] || {}, o);
  }
  function pinMe(gs, b) {
    const m = gs.find((g) => g.me);
    if (m) {
      m.o = m.o || { type: b.type };
      if (m.o.rp == null) m.o.rp = b.start;
    }
  }
  function readGroups(fk, gi) {
    const old = G.faceSizes[fk].slice(),
      st = [];
    let p = 0;
    for (const c of old) {
      st.push(p);
      p += c;
    }
    return old.map((c, j) => ({
      n: c,
      o: S.bo[fk + ':' + st[j]] ? Object.assign({}, S.bo[fk + ':' + st[j]]) : null,
      me: j === gi,
    }));
  }
  function writeGroups(fk, gs, b) {
    gs = gs.filter((g) => g.n > 0);
    for (const key in S.bo) if (key.startsWith(fk + ':')) delete S.bo[key];
    let p = 0,
      ns = 0,
      ng = 0;
    gs.forEach((g, j) => {
      if (g.o) S.bo[fk + ':' + p] = g.o;
      if (g.me) {
        ns = p;
        ng = j;
      }
      p += g.n;
    });
    S.groups[fk] = gs.map((g) => g.n);
    G.faceSizes[fk] = S.groups[fk].slice();
    sel = { kind: 'b', fk, start: ns, lot: null, i: b.i, k: b.k };
    rebuild();
    return ng;
  }
  const isE = (g) => !!(g && g.o && g.o.type === 'empty');
  function moveBy(b, dir) {
    const gs = readGroups(b.fk, b.gi),
      gi = b.gi,
      nb = gs[gi + dir];
    if (!isE(nb)) return null;
    pinMe(gs, b);
    nb.n -= 1;
    const other = gs[gi - dir];
    if (isE(other)) other.n += 1;
    else gs.splice(dir > 0 ? gi : gi + 1, 0, { n: 1, o: { type: 'empty' } });
    return writeGroups(b.fk, gs, b);
  }
  function setLots(b, nn) {
    const fk = b.fk,
      old = G.faceSizes[fk].slice(),
      total = old.reduce((a, c) => a + c, 0);
    let gi = b.gi;
    nn = clamp(nn, 1, total);
    const st = [];
    {
      let p = 0;
      for (const c of old) {
        st.push(p);
        p += c;
      }
    }
    let gs = old.map((c, j) => ({
      n: c,
      o: S.bo[fk + ':' + st[j]] ? Object.assign({}, S.bo[fk + ':' + st[j]]) : null,
      me: j === gi,
    }));
    const cur = gs[gi].n;
    if (nn < cur) {
      const d = cur - nn;
      gs[gi].n = nn;
      const nx = gs[gi + 1];
      if (nx && nx.o && nx.o.type === 'empty') nx.n += d;
      else gs.splice(gi + 1, 0, { n: d, o: { type: 'empty' } });
    } else if (nn > cur) {
      let d = nn - cur;
      for (let j = gi + 1; j < gs.length && d > 0; j++) {
        const t = Math.min(gs[j].n, d);
        gs[j].n -= t;
        d -= t;
      }
      for (let j = gi - 1; j >= 0 && d > 0; j--) {
        const t = Math.min(gs[j].n, d);
        gs[j].n -= t;
        d -= t;
      }
      gs[gi].n = nn - d;
    }
    pinMe(gs, b);
    writeGroups(fk, gs, b);
  }

  /* ---------- picking and painting ---------- */
  const ray = new THREE.Raycaster(),
    mv = new THREE.Vector2(),
    gp = new THREE.Vector3(),
    plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let down = null,
    painting = false;
  function cast(e) {
    const rc = renderer.domElement.getBoundingClientRect();
    mv.set(((e.clientX - rc.left) / rc.width) * 2 - 1, (-(e.clientY - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(mv, cam);
    const hits = ray.intersectObjects(pickables, false),
      bld = hits.length ? B[hits[0].object.userData.bids[Math.floor(hits[0].faceIndex / 10)]] : null;
    return {
      bld,
      hit: hits.length ? hits[0].point : null,
      g: ray.ray.intersectPlane(plane, gp) ? { x: gp.x, z: gp.z } : null,
    };
  }
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
    dragPt = new THREE.Vector3();
  function castAt(e, y) {
    cast(e);
    dragPlane.constant = -y;
    return ray.ray.intersectPlane(dragPlane, dragPt) ? { x: dragPt.x, z: dragPt.z } : null;
  }
  function blockAt(x, z) {
    const i = G.bx.findIndex((v) => x >= v && x <= v + G.L),
      k = G.bz.findIndex((v) => z >= v && z <= v + G.D);
    return i >= 0 && k >= 0 ? { i, k } : null;
  }

  /* ---------- hover ---------- */
  const hovG = new THREE.Group();
  scene.add(hovG);
  let hovKey = '',
    hovRaf = 0,
    hovEv = null;
  const HC = { fill: new THREE.Color('#94a3b8'), hi: new THREE.Color('#2563eb') };
  function vLot(x, z) {
    const bk = blockAt(x, z);
    if (!bk) return null;
    const { i, k } = bk,
      x0 = G.bx[i],
      z0 = G.bz[k],
      L = G.L,
      D = G.D,
      Ld = S.lotD,
      lx = x - x0,
      lz = z - z0,
      inner = L - 2 * Ld;
    let f, u;
    if (lx < Ld) {
      f = 0;
      u = lz;
    } else if (lx > L - Ld) {
      f = 1;
      u = lz;
    } else if (inner < S.lotW) return { bk };
    else if (lz < D / 2) {
      f = 2;
      u = lx - Ld;
    } else {
      f = 3;
      u = lx - Ld;
    }
    const len = f < 2 ? D : inner,
      n = Math.max(1, Math.floor(len / S.lotW)),
      uw = len / n,
      pt = [
        (a, b) => [x0 + b, z0 + a],
        (a, b) => [x0 + L - b, z0 + a],
        (a, b) => [x0 + Ld + a, z0 + b],
        (a, b) => [x0 + Ld + a, z0 + D - b],
      ][f];
    return { bk, f, n, uw, pt, lot: clamp(Math.floor(u / uw), 0, n - 1) };
  }
  function rectPts(pt, u0, u1, v0, v1, y) {
    const a = pt(u0, v0),
      b = pt(u1, v0),
      c = pt(u1, v1),
      d = pt(u0, v1);
    return [a, b, c, d].map((q) => [q[0], y, q[1]]);
  }
  function addFill(quads, color, op) {
    const T = [];
    for (const [a, b, c, d] of quads) T.push(...a, ...b, ...c, ...a, ...c, ...d);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(T, 3));
    const m = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide }),
    );
    m.renderOrder = 5;
    hovG.add(m);
  }
  function addLoop(quads, color, op, top) {
    const E = [];
    for (const q of quads) for (let j = 0; j < 4; j++) E.push(...q[j], ...q[(j + 1) % 4]);
    hovG.add(lineSeg(E, color, op, top));
  }
  function boxQuads(w) {
    const [x0, x1, y0, y1, z0, z1] = w;
    return [
      [
        [x0, y0, z0],
        [x1, y0, z0],
        [x1, y0, z1],
        [x0, y0, z1],
      ],
      [
        [x0, y1, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      [
        [x0, y0, z0],
        [x0, y1, z0],
        [x0, y1, z1],
        [x0, y0, z1],
      ],
      [
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
        [x1, y0, z1],
      ],
    ];
  }
  function hoverNow(e) {
    const cv = renderer.domElement;
    if (!e || painting || pinDrag || (e.buttons && e.pointerType !== 'touch')) {
      return;
    }
    const { bld, g } = cast(e);
    let key = '',
      draw = null,
      cur = '',
      chip = '';
    if (S.tool === 'custom' && oneMode && S.addType === 'vac') {
      if (bld && bld.fk && bld.wb) {
        key = 'v' + bld.id;
        cur = 'pointer';
        chip = 'Tap to make these lots vacant';
        draw = () => {
          for (const w of bld.wb) addLoop(boxQuads(w), HC.hi, 1, true);
        };
      }
    } else if (S.tool === 'custom' && oneMode && AREA[S.addType] && g) {
      const ab = blockAt(g.x, g.z);
      if (ab) {
        const ex = areaAt(ab.i, ab.k, g.x),
          rm = ex && ex.t === S.addType,
          [a0, a1] = rm ? [ex.a0, ex.a1] : areaSnap(ab.i, ab.k, g.x),
          x0 = G.bx[ab.i],
          z0 = G.bz[ab.k],
          y = 1.8,
          Q = [
            [
              [x0 + a0, y, z0],
              [x0 + a1, y, z0],
              [x0 + a1, y, z0 + G.D],
              [x0 + a0, y, z0 + G.D],
            ],
          ];
        key = `A${ab.i},${ab.k},${a0},${a1},${S.addType},${rm}`;
        cur = 'pointer';
        const zz = S.zones[ab.k * G.nbx + ab.i];
        chip = rm
          ? `Tap to remove this ${AREA[ex.t].toLowerCase()}`
          : `${AREA[S.addType]}, ${SHN[S.areaShare]} of the block, ${Math.round(a1 - a0)} by ${Math.round(G.D)} ft${S.addType === 'ind' && zz && zz[0] === 'r' && zz !== 'r3' ? '. Variance: outside Ring 3' : ''}`;
        draw = () => {
          addFill(Q, S.addType === 'park' ? C.park : C.ind, rm ? 0.15 : 0.45);
          addLoop(Q, HC.hi, 1, true);
        };
      }
    } else if (S.tool === 'custom' && g) {
      const v = vLot(g.x, g.z);
      if (v) {
        const { i, k } = v.bk,
          x0 = G.bx[i],
          z0 = G.bz[k],
          zone = S.zones[k * G.nbx + i],
          rz0 = S.addRing !== 'auto' ? S.addRing : zone && zone[0] === 'r' ? zone : ringOf(i, k),
          rz = rz0[0] === 'r' ? rz0 : 'r3',
          take = RLOTS[rz] || 1;
        chip = `Ring ${rz[1]}, ${take} lot${take > 1 ? 's' : ''}${S.addRing === 'auto' ? ' by walk time' : ''}`;
        const onB = !blockMode && bld && bld.fk && bld.i === i && bld.k === k && blockHasEmpty(i, k) ? bld : null;
        if (blockMode) {
          chip = `Ring ${rz[1]} block, built by ring rules`;
          key = 'B' + i + ',' + k;
          cur = 'pointer';
          const y = 1.6,
            Q = [
              [
                [x0, y, z0],
                [x0 + G.L, y, z0],
                [x0 + G.L, y, z0 + G.D],
                [x0, y, z0 + G.D],
              ],
            ];
          draw = () => {
            addFill(Q, C['z' + rz[1]], 0.3);
            addLoop(Q, HC.hi, 1, true);
          };
        } else {
          if (onB && sel && sel.kind === 'b' && onB.fk === sel.fk && onB.start === sel.start) cur = 'grab';
          if (!cur) cur = 'pointer';
          if (onB) {
            key = 'b' + onB.id;
            draw = () => {
              for (const w of onB.wb) addLoop(boxQuads(w), HC.hi, 1, true);
            };
          } else {
            key = `c${i},${k},${v.f},${v.lot}`;
            draw = () => {
              const y = 1.6;
              addFill(
                [
                  [
                    [x0, y, z0],
                    [x0 + G.L, y, z0],
                    [x0 + G.L, y, z0 + G.D],
                    [x0, y, z0 + G.D],
                  ],
                ],
                C['z' + rz[1]],
                0.22,
              );
              const Q = [];
              for (let f = 0; f < 4; f++) {
                const w = vLot(
                  f === 0 ? x0 + 1 : f === 1 ? x0 + G.L - 1 : x0 + G.L / 2,
                  f === 2 ? z0 + 1 : f === 3 ? z0 + G.D - 1 : z0 + G.D / 2,
                );
                if (!w || w.f !== f) continue;
                for (let q = 0; q < w.n; q++)
                  Q.push(rectPts(w.pt, q * w.uw + 1, (q + 1) * w.uw - 1, 1, S.lotD - 1, y + 0.1));
              }
              addLoop(Q, HC.fill, 0.9);
              if (v.f != null) {
                const a = Math.min(v.lot, Math.max(0, v.n - take)),
                  T = [rectPts(v.pt, a * v.uw + 0.5, Math.min(v.n, a + take) * v.uw - 0.5, 0.5, S.lotD - 0.5, y + 0.3)];
                addFill(T, HC.hi, 0.3);
                addLoop(T, HC.hi, 1, true);
              }
            };
          }
        }
      }
    } else if (S.tool === 'inspect' && bld && bld.wb) {
      key = 'b' + bld.id;
      cur = 'pointer';
      draw = () => {
        for (const w of bld.wb) addLoop(boxQuads(w), HC.hi, 1, true);
      };
    } else if (S.tool === 'street' && g) {
      const { ai, sj } = nearStreet(g.x, g.z),
        y = 0.7,
        W2 = G.W / 2,
        Z2 = G.Z / 2;
      if (ai >= 0) {
        key = 'a' + ai;
        cur = 'pointer';
        const x0 = G.ax[ai],
          x1 = x0 + G.aw[ai];
        draw = () => {
          const Q = [
            [
              [x0, y, -Z2],
              [x1, y, -Z2],
              [x1, y, Z2],
              [x0, y, Z2],
            ],
          ];
          addFill(Q, HC.fill, 0.4);
          addLoop(Q, HC.hi, 1, true);
        };
      } else if (sj >= 0) {
        key = 's' + sj;
        cur = 'pointer';
        const z0 = G.az[sj],
          z1 = z0 + G.sw[sj];
        draw = () => {
          const Q = [
            [
              [-W2, y, z0],
              [W2, y, z0],
              [W2, y, z1],
              [-W2, y, z1],
            ],
          ];
          addFill(Q, HC.fill, 0.4);
          addLoop(Q, HC.hi, 1, true);
        };
      }
    } else if (S.tool === 'zone' && g) {
      const bk = blockAt(g.x, g.z);
      if (bk) {
        key = 'z' + bk.i + ',' + bk.k;
        cur = 'crosshair';
        const x0 = G.bx[bk.i],
          z0 = G.bz[bk.k],
          y = 1.6;
        draw = () => {
          const Q = [
            [
              [x0, y, z0],
              [x0 + G.L, y, z0],
              [x0 + G.L, y, z0 + G.D],
              [x0, y, z0 + G.D],
            ],
          ];
          addFill(Q, HC.fill, 0.3);
          addLoop(Q, HC.hi, 1, true);
        };
      }
    }
    if (
      (S.tool === 'custom' || S.tool === 'inspect') &&
      bld &&
      bld.fk &&
      sel &&
      sel.kind === 'b' &&
      bld.fk === sel.fk &&
      bld.start === sel.start
    ) {
      cur = 'grab';
      chip = 'Drag to move along the block';
      key = 'g' + bld.id;
      draw = () => {
        for (const w of bld.wb) addLoop(boxQuads(w), HC.hi, 1, true);
      };
    }
    cv.style.cursor = cur;
    {
      const hc = $('hchip');
      if (chip) {
        const r = cv.getBoundingClientRect();
        hc.textContent = chip;
        hc.style.left = e.clientX - r.left + 14 + 'px';
        hc.style.top = e.clientY - r.top - 18 + 'px';
        hc.hidden = false;
      } else hc.hidden = true;
    }
    if (key === hovKey) return;
    hovKey = key;
    clearGroup(hovG);
    if (draw) draw();
  }
  renderer.domElement.addEventListener('pointermove', (e) => {
    hovEv = e;
    if (!hovRaf)
      hovRaf = requestAnimationFrame(() => {
        hovRaf = 0;
        hoverNow(hovEv);
      });
  });
  renderer.domElement.addEventListener('pointerleave', () => {
    hovKey = '';
    $('hchip').hidden = true;
    clearGroup(hovG);
    renderer.domElement.style.cursor = '';
  });
  function stationAt(e, ground) {
    const rc = cast(e);
    let x, z;
    if (rc.hit && !ground) {
      x = rc.hit.x;
      z = rc.hit.z;
    } else if (rc.g) {
      x = rc.g.x;
      z = rc.g.z;
    } else return;
    let bi = 0,
      bj = 0,
      bd = 1e9,
      be = 1e9;
    G.ax.forEach((v, i) => {
      const d = Math.abs(v + G.aw[i] / 2 - x);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    });
    G.az.forEach((v, k) => {
      const d = Math.abs(v + G.sw[k] / 2 - z);
      if (d < be) {
        be = d;
        bj = k;
      }
    });
    if (S.station[0] !== bi || S.station[1] !== bj) {
      S.station = [bi, bj];
      if (S.ringFollow) {
        layout();
        autoZones('follow');
      }
      rebuild();
    }
  }
  const pinsEl = $('pins');
  let pinDrag = null;
  function renderPins() {
    if (!Array.isArray(S.stations)) return;
    const want = S.stations.length + 1;
    if (pinsEl.children.length !== want) {
      pinsEl.innerHTML =
        S.stations
          .map(
            (q, ix) =>
              `<button class="pin" data-kind="station" data-idx="${ix}" aria-label="Station ${ix + 1}. Drag to move it">Station${S.stations.length > 1 ? ' ' + (ix + 1) : ''}</button>`,
          )
          .join('') +
        '<button class="pin center" data-kind="center" aria-label="Hub center. Drag to move it">Hub center</button>';
    }
  }
  pinsEl.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.pin');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    pinDrag = { kind: b.dataset.kind, idx: +b.dataset.idx || 0, x: e.clientX, y: e.clientY, moved: false, el: b };
    try {
      b.setPointerCapture(e.pointerId);
    } catch (x) {}
    ctl.enabled = false;
    b.classList.add('drag');
  });
  pinsEl.addEventListener('pointermove', (e) => {
    const d = pinDrag;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
    d.moved = true;
    const rc = cast(e);
    if (!rc.g) return;
    if (d.kind === 'station') {
      let bi = 0,
        bj = 0,
        bd = 1e9,
        be = 1e9;
      G.ax.forEach((v, i) => {
        const q = Math.abs(v + G.aw[i] / 2 - rc.g.x);
        if (q < bd) {
          bd = q;
          bi = i;
        }
      });
      G.az.forEach((v, k) => {
        const q = Math.abs(v + G.sw[k] / 2 - rc.g.z);
        if (q < be) {
          be = q;
          bj = k;
        }
      });
      const cur = S.stations[d.idx];
      if (cur && (cur[0] !== bi || cur[1] !== bj)) {
        S.stations[d.idx] = [bi, bj];
        if (S.ringFollow && S.centerAuto) autoZones('follow');
        rebuild();
      }
    } else {
      const nx = Math.round(rc.g.x / 10) * 10,
        nz = Math.round(rc.g.z / 10) * 10,
        c = centerXY();
      if (nx !== c[0] || nz !== c[1]) {
        S.center = [nx, nz];
        S.centerAuto = false;
        if (S.ringFollow) autoZones('follow');
        rebuild();
      }
    }
  });
  const endPin = () => {
    const d = pinDrag;
    if (!d) return;
    pinDrag = null;
    ctl.enabled = true;
    d.el.classList.remove('drag');
    if (!d.moved) {
      sel = d.kind === 'center' ? { kind: 'center' } : { kind: 'station', idx: d.idx };
      highlight();
      card();
    } else save();
  };
  pinsEl.addEventListener('pointerup', endPin);
  pinsEl.addEventListener('pointercancel', endPin);
  const paintSeen = new Set();
  function paintAt(e) {
    const { bld, g } = cast(e),
      bk = bld ? { i: bld.i, k: bld.k } : g && blockAt(g.x, g.z);
    if (!bk) return;
    const j = bk.k * G.nbx + bk.i,
      pk = bk.i + ',' + bk.k;
    if (paintSeen.has(pk)) return;
    paintSeen.add(pk);
    S.areas = (S.areas || []).filter((a) => a.i !== bk.i || a.k !== bk.k);
    sel = { kind: 'blk', ...bk };
    if (S.paint === 'vac') {
      const z = S.zones[j];
      if (!(z && z[0] === 'r')) {
        const rr = ringOf(bk.i, bk.k);
        S.zones[j] = rr[0] === 'r' ? rr : 'r3';
      }
      fillBlock(bk.i, bk.k);
      rebuild();
      emptyBlock(bk.i, bk.k);
      rebuild();
      return;
    }
    S.zones[j] = S.paint;
    fillBlock(bk.i, bk.k);
    rebuild();
  }
  let dragB = null;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    down = [e.clientX, e.clientY, performance.now()];
    if ((S.tool === 'custom' || S.tool === 'inspect') && e.button === 0 && e.isPrimary && sel && sel.kind === 'b') {
      const { bld, hit } = cast(e);
      if (bld && bld.fk && bld.fk === sel.fk && bld.start === sel.start) {
        const lt0 = hit && lotAt(hit.x, hit.z),
          off = lt0 && lt0.fk === bld.fk ? clamp(lt0.lot - bld.start, 0, bld.n - 1) : Math.floor(bld.n / 2);
        dragB = {
          fk: bld.fk,
          gi: bld.gi,
          n: bld.n,
          i: bld.i,
          k: bld.k,
          start: bld.start,
          moved: false,
          y: hit ? hit.y : 0,
          hx: hit ? hit.x : 0,
          hz: hit ? hit.z : 0,
          off,
        };
        ctl.enabled = false;
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch (_) {}
        renderer.domElement.style.cursor = 'grabbing';
        $('hchip').hidden = true;
      }
    }
  });
  let foldT = 0,
    overPop = false;
  const foldNow = () => {
    if (overPop || ringWarn || pendPlace || $('addPop').hidden) return;
    popFold = true;
    $('addPop').hidden = true;
  };
  renderer.domElement.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(foldT);
    foldT = setTimeout(foldNow, 450);
  });
  $('addPop').addEventListener('pointerenter', () => {
    overPop = true;
    clearTimeout(foldT);
  });
  $('addPop').addEventListener('pointerleave', () => {
    overPop = false;
  });
  document.querySelector('.rail').addEventListener('pointerenter', () => clearTimeout(foldT));
  $('popX').onclick = (e) => {
    e.stopPropagation();
    popFold = true;
    overPop = false;
    $('addPop').hidden = true;
  };
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (painting && e.isPrimary) (S.tool === 'station' ? stationAt : paintAt)(e);
    if (dragB) {
      const q = castAt(e, dragB.y),
        lt = q && lotAt(q.x, q.z);
      if (!lt || lt.fk !== dragB.fk) return;
      const want = clamp(lt.lot - dragB.off, 0, 1e9);
      let guard = 0;
      while (guard++ < 40 && want !== dragB.start) {
        const dir = want > dragB.start ? 1 : -1,
          ng = moveBy(dragB, dir);
        if (ng == null) break;
        dragB.gi = ng;
        dragB.start += dir;
        dragB.moved = true;
      }
    }
  });
  renderer.domElement.addEventListener('dblclick', (e) => {
    if (S.tool === 'eye') return;
    const rc = cast(e),
      p = rc.hit || (rc.g && new THREE.Vector3(rc.g.x, 0, rc.g.z));
    if (!p) return;
    const d = new THREE.Vector3(p.x, 0, p.z).sub(ctl.target);
    d.y = 0;
    ctl.target.add(d);
    cam.position.add(d);
    if (cam === ocam) {
      cam.zoom = clamp(cam.zoom * 1.8, 1, 40);
      cam.updateProjectionMatrix();
    } else {
      const v = cam.position.clone().sub(ctl.target).multiplyScalar(0.55);
      cam.position.copy(ctl.target).add(v);
    }
    ctl.update();
  });
  addEventListener('pointerup', (e) => {
    painting = false;
    if (dragB) {
      const m = dragB.moved;
      dragB = null;
      ctl.enabled = true;
      renderer.domElement.style.cursor = '';
      if (m) {
        down = null;
        save();
        return;
      }
    }
    if (!down) return;
    const dx = e.clientX - down[0],
      dy = e.clientY - down[1],
      t = performance.now() - down[2];
    down = null;
    if (dx * dx + dy * dy < 49 && t < 700 && e.target === renderer.domElement) {
      if (S.tool === 'zone') {
        paintSeen.clear();
        paintAt(e);
        return;
      }
      if (S.tool === 'station') {
        stationAt(e);
        return;
      }
      pick(e);
    }
  });
  function lotAt(x, z) {
    const bk = blockAt(x, z);
    if (!bk) return null;
    const { i, k } = bk,
      x0 = G.bx[i],
      z0 = G.bz[k],
      L = G.L,
      D = G.D,
      Ld = S.lotD,
      lx = x - x0,
      lz = z - z0;
    let f, u;
    if (lx < Ld) {
      f = 0;
      u = lz;
    } else if (lx > L - Ld) {
      f = 1;
      u = lz;
    } else if (lz < D / 2) {
      f = 2;
      u = lx - Ld;
    } else {
      f = 3;
      u = lx - Ld;
    }
    const fk = `${i},${k},${f}`,
      F = G.faces[fk],
      sizes = G.faceSizes[fk];
    if (!F || !sizes) return null;
    const n = sizes.reduce((a, c) => a + c, 0),
      uw = F.len / n,
      lot = clamp(Math.floor(u / uw), 0, n - 1);
    let p = 0;
    for (const c of sizes) {
      if (lot < p + c) return { i, k, f, fk, lot, gStart: p, gSize: c, uw, n };
      p += c;
    }
    return null;
  }
  const isEmptyLot = (lt) => lt && (S.bo[lt.fk + ':' + lt.gStart] || {}).type === 'empty';
  const RI = { r1: 0, r2: 1, r3: 2 },
    RLOTS = new Proxy({}, { get: (o, z) => (RI[z] != null ? lotsFor(RI[z]) : undefined) }),
    lotSel = (lt) => {
      const t = RLOTS[S.zones[lt.k * G.nbx + lt.i]] || 1,
        lot = Math.max(lt.gStart, Math.min(lt.lot, lt.gStart + lt.gSize - t));
      return { kind: 'lot', ...lt, lot, ntake: Math.min(t, lt.gStart + lt.gSize - lot) };
    };
  let featMode = false,
    popFold = false,
    streetMode = null,
    parkMode = false,
    ringWarn = null,
    pendVar = null,
    bypassWarn = false,
    blockMode = false,
    oneMode = false,
    pendPlace = null;
  function placeAt(x, z, bk) {
    if (bk && bk.i != null) {
      x = clamp(x, G.bx[bk.i] + 1, G.bx[bk.i] + G.L - 1);
      z = clamp(z, G.bz[bk.k] + 1, G.bz[bk.k] + G.D - 1);
    }
    const lt = lotAt(x, z);
    if (!lt || !isEmptyLot(lt)) {
      sel = { kind: 'blk', ...bk };
      highlight();
      card();
      return;
    }
    sel = lotSel(lt);
    buildOnLot(S.addType || 'mixed', (bk && bk.v) || pendVar);
    pendVar = null;
  }
  function clearKeys(fk) {
    for (const o of [S.bo, S.sf]) for (const key in o) if (key.startsWith(fk + ':')) delete o[key];
  }
  function emptyBlock(i, k) {
    for (let f = 0; f < 4; f++) {
      const fk = `${i},${k},${f}`,
        sz = G.faceSizes[fk];
      if (!sz) continue;
      const n = sz.reduce((a, c) => a + c, 0);
      clearKeys(fk);
      S.groups[fk] = [n];
      S.bo[fk + ':0'] = { type: 'empty' };
    }
  }
  function fillBlock(i, k) {
    for (let f = 0; f < 4; f++) {
      const fk = `${i},${k},${f}`;
      clearKeys(fk);
      delete S.groups[fk];
    }
  }
  const blockHasEmpty = (i, k) =>
    Object.keys(S.bo).some((key) => key.startsWith(`${i},${k},`) && S.bo[key].type === 'empty');
  function buildOnLot(type, vring) {
    const t = sel,
      arr = G.faceSizes[t.fk].slice();
    let gi = -1,
      p = 0;
    for (let j = 0; j < arr.length; j++) {
      if (p === t.gStart) {
        gi = j;
        break;
      }
      p += arr[j];
    }
    if (gi < 0) return;
    const before = t.lot - t.gStart,
      n = Math.max(1, Math.min(t.ntake, t.gStart + t.gSize - t.lot)),
      after = t.gSize - before - n,
      parts = [];
    if (before > 0) parts.push(before);
    parts.push(n);
    if (after > 0) parts.push(after);
    arr.splice(gi, 1, ...parts);
    S.groups[t.fk] = arr;
    {
      const zb = S.zones[t.k * G.nbx + t.i],
        o = { type };
      if (vring && vring !== zb) o.ring = vring;
      if (type === 'mfg' && (vring || zb) !== 'r3') o.var = true;
      S.bo[t.fk + ':' + t.lot] = o;
    }
    if (after > 0) S.bo[t.fk + ':' + (t.lot + n)] = { type: 'empty' };
    sel = { kind: 'b', fk: t.fk, start: t.lot, lot: null, i: t.i, k: t.k };
    rebuild();
  }
  function addStation(kind) {
    const tx = ctl.target.x,
      tz = ctl.target.z;
    let ai = 0,
      sj = 0,
      bd = 1e9,
      be = 1e9;
    G.ax.forEach((v, i) => {
      const d = Math.abs(v + G.aw[i] / 2 - tx);
      if (d < bd) {
        bd = d;
        ai = i;
      }
    });
    G.az.forEach((v, k) => {
      const d = Math.abs(v + G.sw[k] / 2 - tz);
      if (d < be) {
        be = d;
        sj = k;
      }
    });
    while (S.stations.some((q) => q[0] === ai && q[1] === sj) && ai < G.nbx) ai++;
    S.stations.push(kind ? [ai, sj, kind] : [ai, sj]);
    if (S.ringFollow && S.centerAuto) autoZones('follow');
    sel = { kind: 'station', idx: S.stations.length - 1 };
    rebuild();
  }
  function nearStreet(x, z) {
    let ai = -1,
      da = 1e9,
      sj = -1,
      ds = 1e9;
    G.ax.forEach((v, i) => {
      const d = Math.abs(x - (v + G.aw[i] / 2)) - G.aw[i] / 2;
      if (d < da) {
        da = d;
        ai = i;
      }
    });
    G.az.forEach((v, k) => {
      const d = Math.abs(z - (v + G.sw[k] / 2)) - G.sw[k] / 2;
      if (d < ds) {
        ds = d;
        sj = k;
      }
    });
    if (Math.min(da, ds) > 60) return { ai: -1, sj: -1 };
    return da <= ds ? { ai, sj: -1 } : { ai: -1, sj };
  }
  function areaAt(i, k, x) {
    const lx = x - G.bx[i];
    return (S.areas || []).find((a) => a.i === i && a.k === k && lx >= a.a0 && lx <= a.a1);
  }
  function areaSnap(i, k, x) {
    const L = G.L,
      Ld = S.lotD,
      inner = L - 2 * Ld,
      c = [0];
    if (inner >= S.lotW) {
      const n = Math.max(1, Math.floor(inner / S.lotW)),
        uw = inner / n;
      for (let j = 0; j <= n; j++) c.push(Ld + j * uw);
    } else c.push(L / 2);
    c.push(L);
    if (S.areaShare >= 1) return [0, L];
    const w = S.areaShare * L,
      cx = clamp(x - G.bx[i], w / 2, L - w / 2),
      sn = (v) => c.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
    let a0 = sn(cx - w / 2),
      a1 = sn(cx + w / 2);
    if (a1 <= a0 + 0.1) a1 = c.find((v) => v > a0 + 0.1) || L;
    return [a0, a1];
  }
  function addArea(bk, x) {
    S.areas = S.areas || [];
    const ex = areaAt(bk.i, bk.k, x);
    if (ex && ex.t === S.addType) S.areas = S.areas.filter((a) => a !== ex);
    else {
      const [a0, a1] = areaSnap(bk.i, bk.k, x);
      S.areas = S.areas.filter((a) => !(a.i === bk.i && a.k === bk.k && a.a0 < a1 - 0.1 && a.a1 > a0 + 0.1));
      const zz = S.zones[bk.k * G.nbx + bk.i];
      S.areas.push({
        i: bk.i,
        k: bk.k,
        a0,
        a1,
        t: S.addType,
        var: S.addType === 'ind' && zz !== 'r3' && !!zz && zz[0] === 'r',
      });
    }
    sel = { kind: 'blk', i: bk.i, k: bk.k };
    hovKey = '';
    rebuild();
  }
  function customTap(bld, g) {
    if (oneMode && S.addType === 'vac') {
      if (bld && bld.fk) {
        S.bo[bld.fk + ':' + bld.start] = { type: 'empty' };
        sel = { kind: 'blk', i: bld.i, k: bld.k };
        hovKey = '';
        rebuild();
      }
      return;
    }
    if (oneMode && AREA[S.addType]) {
      const ab = (g && blockAt(g.x, g.z)) || (bld && bld.i != null ? { i: bld.i, k: bld.k } : null);
      if (ab && g) addArea(ab, g.x);
      return;
    }
    if (oneMode && g) {
      const ab = blockAt(g.x, g.z);
      if (ab && areaAt(ab.i, ab.k, g.x)) return;
    }
    const gb = g && blockAt(g.x, g.z),
      bk = oneMode
        ? gb || (bld && bld.i != null ? { i: bld.i, k: bld.k } : null)
        : bld && bld.i != null
          ? { i: bld.i, k: bld.k }
          : gb;
    if (!bk) return;
    {
      const j = bk.k * G.nbx + bk.i,
        old = S.zones[j];
      if (
        !bypassWarn &&
        S.addRing !== 'auto' &&
        old[0] === 'r' &&
        old !== S.addRing &&
        B.some((b) => b.i === bk.i && b.k === bk.k && b.fk && b.boxes && b.type !== 'today')
      ) {
        ringWarn = { bld, g: g && { x: g.x, z: g.z }, bk, old, target: S.addRing };
        $('ringWarnT').textContent = `This block is ${ZN[old][0]}, and its buildings follow ${ZN[old][0]} rules.`;
        $('wConv').textContent = blockMode
          ? `Rebuild the block as ${ZN[S.addRing][0]}`
          : `Make the whole block ${ZN[S.addRing][0]}`;
        $('wVar').textContent = `Variance: only the new building is ${ZN[S.addRing][0]}`;
        $('wVar').hidden = !!blockMode;
        syncUI();
        return;
      }
      bypassWarn = false;
      if (pendVar) {
      } else if (S.addRing !== 'auto') {
        if (S.zones[j] !== S.addRing) S.zones[j] = S.addRing;
      } else if (old[0] !== 'r') {
        const rg = ringOf(bk.i, bk.k);
        S.zones[j] = rg[0] === 'r' ? rg : 'r3';
      }
    }
    if (blockMode) {
      fillBlock(bk.i, bk.k);
      sel = { kind: 'blk', ...bk };
      rebuild();
      return;
    }
    if (oneMode) {
      if (bld && bld.fk && bld.i === bk.i && bld.k === bk.k && blockHasEmpty(bk.i, bk.k)) {
        sel = { kind: 'b', fk: bld.fk, start: bld.start, lot: null, i: bld.i, k: bld.k };
        highlight();
        card();
        return;
      }
      if (!g) return;
      if (!blockHasEmpty(bk.i, bk.k) || !G.faces[`${bk.i},${bk.k},0`]) {
        emptyBlock(bk.i, bk.k);
        pendPlace = { x: g.x, z: g.z, i: bk.i, k: bk.k, v: pendVar };
        pendVar = null;
        rebuild();
        return;
      }
      placeAt(g.x, g.z, bk);
      return;
    }
    if (!blockHasEmpty(bk.i, bk.k)) {
      emptyBlock(bk.i, bk.k);
      sel = { kind: 'blk', ...bk };
      rebuild();
      return;
    }
    if (bld && bld.fk) {
      sel = { kind: 'b', fk: bld.fk, start: bld.start, lot: null, i: bld.i, k: bld.k };
    } else {
      const lt = g && lotAt(g.x, g.z);
      sel = isEmptyLot(lt) ? lotSel(lt) : { kind: 'blk', ...bk };
    }
    highlight();
    card();
    return;
  }
  function pick(e) {
    if (S.tool === 'zone') return;
    const { bld, g } = cast(e);
    if (S.tool === 'custom') {
      customTap(bld, g);
      return;
    }
    if (S.tool === 'inspect') {
      if (bld) {
        if (bld.type === 'ind')
          sel =
            S.scope === 'building'
              ? { kind: 'ind', i: bld.i, k: bld.k, q: bld.q }
              : { kind: 'blk', i: bld.i, k: bld.k };
        else if (S.scope === 'block') sel = { kind: 'blk', i: bld.i, k: bld.k };
        else if (S.scope === 'row') sel = { kind: 'row', fk: bld.fk, i: bld.i, k: bld.k };
        else
          sel = {
            kind: 'b',
            fk: bld.fk,
            start: bld.start,
            lot: bld.type === 'hold' || bld.type === 'exist' ? bld.lot : null,
            i: bld.i,
            k: bld.k,
          };
      } else {
        const lt = g && lotAt(g.x, g.z);
        if (isEmptyLot(lt)) sel = lotSel(lt);
        else {
          const bk = g && blockAt(g.x, g.z);
          sel = bk ? { kind: 'blk', ...bk } : null;
        }
      }
      if (S.isolate) {
        focusNext = true;
        rebuild();
      } else if (ghosting() || lastGh) {
        rebuild();
      } else {
        highlight();
        card();
      }
      return;
    }
    if (!g) return;
    if (S.tool === 'eye') {
      const ai = G.ax.findIndex((v, i) => g.x >= v - 8 && g.x <= v + G.aw[i] + 8),
        sj = G.az.findIndex((v, k) => g.z >= v - 8 && g.z <= v + G.sw[k] + 8),
        near = (arr, len, v) => {
          let bi = 0,
            bd = 1e9;
          arr.forEach((a, j) => {
            const d = Math.abs(a + len / 2 - v);
            if (d < bd) {
              bd = d;
              bi = j;
            }
          });
          return bi;
        };
      if (ai >= 0) {
        const x = G.ax[ai] + G.aw[ai] / 2,
          k = near(G.bz, G.D, g.z);
        eye = {
          W: G.aw[ai],
          L: ai > 0 ? `${ai - 1},${k},1` : null,
          R: ai < G.nbx ? `${ai},${k},0` : null,
          name: 'avenue',
        };
        streetView([x, g.z], [0, g.z > 0 ? -1 : 1]);
      } else if (sj >= 0) {
        const z = G.az[sj] + G.sw[sj] / 2,
          i = near(G.bx, G.L, g.x);
        eye = {
          W: G.sw[sj],
          L: sj > 0 ? `${i},${sj - 1},3` : null,
          R: sj < G.nbz ? `${i},${sj},2` : null,
          name: 'street',
        };
        streetView([g.x, z], [g.x > 0 ? -1 : 1, 0]);
      }
      card();
      return;
    }
    if (S.tool === 'street') {
      if (!g) return;
      const { ai, sj } = nearStreet(g.x, g.z);
      if (streetMode) {
        const key = ai >= 0 ? 'a' + ai : sj >= 0 ? 's' + sj : null;
        if (key) {
          S.elev = S.elev || {};
          if (S.elev[key] === streetMode) delete S.elev[key];
          else S.elev[key] = streetMode;
          rebuild();
        }
        return;
      }
      if (ai >= 0) {
        S.av[ai] = S.av[ai] === 'w' ? 'n' : 'w';
        rebuild();
      } else if (sj >= 0) {
        S.st[sj] = S.st[sj] === 'w' ? 'n' : 'w';
        rebuild();
      }
      return;
    }
    if (S.tool === 'station') {
      let bi = 0,
        bj = 0,
        bd = 1e9,
        be = 1e9;
      G.ax.forEach((v, i) => {
        const d = Math.abs(v + G.aw[i] / 2 - g.x);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      });
      G.az.forEach((v, k) => {
        const d = Math.abs(v + G.sw[k] / 2 - g.z);
        if (d < be) {
          be = d;
          bj = k;
        }
      });
      S.station = [bi, bj];
      rebuild();
    }
  }

  /* ---------- panel ---------- */
  const SPEC = [
    { h: 'Lots and streets' },
    {
      k: 'site',
      l: 'Site',
      type: 'sel',
      opts: [
        ['sp', 'Sunset Park'],
        ['sg', 'St. George'],
        ['custom', 'Custom'],
      ],
      t: 'data',
      n: 'Sets lot width and street widths from your deck',
    },
    { k: 'secX', l: 'Sections across', min: 1, max: 5, st: 1, u: '× 3 blocks' },
    { k: 'secZ', l: 'Sections deep', min: 1, max: 5, st: 1, u: '× 3 blocks' },
    {
      k: 'blockLen',
      l: 'Block length, avenue to avenue',
      min: 300,
      max: 1000,
      st: 20,
      u: 'ft',
      t: 'ph',
      n: 'Waiting on PLUTO block lengths',
    },
    {
      k: 'lotW',
      l: 'Lot width',
      min: 15,
      max: 60,
      st: 1,
      u: 'ft',
      t: 'data',
      n: 'Sunset Park 20 ft (60% of lots), St. George 31 ft median',
    },
    {
      k: 'lotD',
      l: 'Lot depth',
      min: 60,
      max: 150,
      st: 5,
      u: 'ft',
      t: 'nyc',
      n: 'Block depth is two lots, back to back',
    },
    { k: 'street', l: 'Narrow street width', min: 40, max: 100, st: 5, u: 'ft', t: 'data', n: '60 ft at both sites' },
    {
      k: 'avenue',
      l: 'Wide street width',
      min: 60,
      max: 150,
      st: 5,
      u: 'ft',
      t: 'data',
      n: '80 ft avenues in Sunset Park, 100 ft in St. George',
    },
    {
      k: 'sidewalk',
      l: 'Sidewalk width',
      min: 0,
      max: 30,
      st: 1,
      u: 'ft',
      t: 'ph',
      n: 'Drawn inside each street, on both sides. A test value',
    },
    {
      k: 'hwyW',
      l: 'Street width under an elevated highway',
      min: 80,
      max: 250,
      st: 10,
      u: 'ft',
      t: 'ph',
      n: 'An elevated highway widens its street to at least this. A test value',
    },
    {
      k: 'elevRailH',
      l: 'Elevated rail deck height',
      min: 12,
      max: 60,
      st: 1,
      u: 'ft',
      t: 'ph',
      n: 'Schematic. A test value',
    },
    {
      k: 'elevHwyH',
      l: 'Elevated highway deck height',
      min: 12,
      max: 80,
      st: 1,
      u: 'ft',
      t: 'ph',
      n: 'Schematic. A test value',
    },
    { k: 'water', l: 'Waterfront edge', type: 'chk' },
    { h: 'Infill' },
    {
      k: 'infill',
      l: 'Show infill',
      type: 'chk',
      n: 'Off shows the board as it is today, every site as an existing row house',
    },
    {
      k: 'infillPct',
      l: 'Sites rebuilt',
      min: 0,
      max: 100,
      st: 5,
      u: '%',
      t: 'ph',
      n: 'Share of building sites rebuilt under the rules. The rest stay as they are today',
    },
    {
      k: 'infillNear',
      l: 'Sites near the hub center rebuild first',
      type: 'chk',
      t: 'ph',
      n: 'A test assumption, not data',
    },
    { rnd: true },
    { h: 'Walksheds' },
    {
      k: 'walk',
      l: 'Walking speed',
      min: 2,
      max: 4,
      st: 0.1,
      u: 'mph',
      t: 'ph',
      n: 'A common planning assumption. Used by Station, Redraw rings',
    },
    { h: 'Street wall and height' },
    {
      k: 'swMode',
      l: 'Street wall set by',
      type: 'seg',
      opts: [
        ['mult', 'Width × multiple'],
        ['fixed', 'Fixed heights'],
      ],
      t: 'rule',
      n: 'Your rule is width × multiple. Fixed heights test a ceiling per ring',
    },
    { ring: true },
    {
      k: 'swVarMin',
      l: 'Lowest built street wall',
      min: 30,
      max: 100,
      st: 5,
      u: '% of allowed',
      t: 'ph',
      n: 'Each building builds its wall somewhere between this and the full allowed height. 100 means every wall is at the max',
    },
    {
      k: 'pts',
      l: 'Points available',
      min: 0,
      max: 6,
      st: 1,
      u: 'points',
      t: 'rule',
      n: '10 ft each, so 6 points add 60 ft above the cap',
    },
    {
      k: 'cornerUp',
      l: 'Extra height on corners',
      min: 0,
      max: 60,
      st: 5,
      u: 'ft',
      t: 'ph',
      n: 'Corner buildings on the avenues rise this much higher. 0 turns it off. A test value until the corner rule is written',
    },
    {
      k: 'reach',
      l: 'Wide street rules reach',
      min: 0,
      max: 200,
      st: 10,
      u: 'ft',
      t: 'rule',
      n: 'Street lots that start closer than this to a wide street use its rules. Your notes: 100 ft, 150 ft on corners',
    },
    {
      k: 'minAreaUp',
      l: 'Lot area to build above the street wall',
      min: 0,
      max: 20000,
      st: 500,
      u: 'sq ft',
      t: 'ph',
      n: '0 means no minimum. Smaller sites stop at the street wall',
    },
    { h: 'Floors and storefronts' },
    {
      k: 'comMode',
      l: 'Commercial set by',
      type: 'seg',
      opts: [
        ['floors', 'Number of floors'],
        ['pct', 'Share of floors'],
      ],
      n: 'Share lets commercial and offices rise above the street wall',
    },
    {
      k: 'comWhere',
      l: 'Commercial floors on',
      type: 'sel',
      opts: [
        ['all', 'Every frontage'],
        ['wide', 'Wide streets only'],
      ],
      t: 'ph',
      n: 'Wide streets only keeps side streets residential',
    },
    {
      k: 'bayW',
      l: 'Storefront width',
      min: 10,
      max: 60,
      st: 1,
      u: 'ft',
      t: 'ph',
      n: 'Each commercial floor splits into units of about this width',
    },
    { k: 'comH', l: 'Commercial and office floor', min: 10, max: 20, st: 1, u: 'ft', t: 'rule', n: '15 ft' },
    { k: 'resH', l: 'Residential floor', min: 8, max: 14, st: 0.5, u: 'ft', t: 'rule', n: '10 ft' },
    {
      k: 'mfgShare',
      l: 'Ring 3 buildings with manufacturing',
      min: 0,
      max: 100,
      st: 5,
      u: '%',
      t: 'ph',
      n: 'Manufacturing is allowed only in Ring 3',
    },
    { k: 'mfgFl', l: 'Manufacturing floors', min: 1, max: 4, st: 1, u: 'floors', t: 'ph' },
    { k: 'mfgH', l: 'Manufacturing floor height', min: 12, max: 30, st: 1, u: 'ft', t: 'ph' },
    { h: 'Storefront mix' },
    {
      note: 'Each ground-floor storefront gets a type, picked at random by these weights. Tap a building to set its storefronts by hand. The weights are placeholders, not data.',
    },
    { mix: true },
    { h: 'Rear yard and setback' },
    {
      note: 'Minimum street wall, caps, slopes, setbacks and rear yards are set for each ring in Ring rules, at the top of this panel.',
    },
    { h: 'Variety' },
    {
      k: 'varMin',
      l: 'Shortest new building',
      min: 20,
      max: 100,
      st: 5,
      u: '% of allowed',
      t: 'ph',
      n: 'Each building takes a height between this and the full envelope',
    },
    { k: 'ptsShare', l: 'Buildings that use points', min: 0, max: 100, st: 5, u: '%', t: 'ph' },
    { h: 'Towers, Ring 1 only' },
    { k: 'tower', l: 'Allow towers', type: 'chk', t: 'rule', n: 'Towers only in the 5 min ring' },
    { k: 'towerPct', l: 'Tower footprint', min: 10, max: 50, st: 5, u: '% of lot', t: 'rule', n: '25% of the lot' },
    { k: 'towerArea', l: 'Lot area needed for a tower', min: 0, max: 40000, st: 500, u: 'sq ft', t: 'ph' },
    { k: 'towerShare', l: 'Eligible buildings with a tower', min: 0, max: 100, st: 5, u: '%', t: 'ph' },
    {
      k: 'towerFl',
      l: 'Tower floors above the building',
      min: 0,
      max: 40,
      st: 1,
      u: 'floors',
      t: 'ph',
      n: 'No tower limit is set in your rules yet',
    },
    { h: 'Display' },
    { k: 'zv', l: 'Zone volumes and use colours', type: 'chk', n: 'Off shows every building in its ring tone' },
    { k: 'sfo', l: 'Storefronts', type: 'chk', n: 'Ground-floor storefronts in their type colours' },
    { k: 'outlines', l: 'Zone outlines on the ground', type: 'chk' },
    { k: 'edgeDims', l: 'Street and block dimensions on the board edge', type: 'chk' },
  ];
  const TAG = {
    rule: ['t-rule', 'your rule'],
    ph: ['t-ph', 'placeholder'],
    nyc: ['t-nyc', 'NYC typical'],
    data: ['t-data', 'your data'],
  };
  function tagH(s) {
    return s.t || s.n
      ? `<div class="tag">${s.t ? `<em class="${TAG[s.t][0]}">${TAG[s.t][1]}</em>` : ''}${s.n || ''}</div>`
      : '';
  }
  function ctrlH(s, i) {
    if (s.rnd)
      return `<div class="btns" style="margin-top:4px"><button class="btn primary" id="rnd">Randomize</button></div><p class="note">Redraws which sites rebuild, their heights and how lots are assembled.</p>`;
    if (s.mix)
      return `<div class="scroll"><table class="rt"><thead><tr><th>Type</th><th>Weight</th><th>Share</th><th>On board</th></tr></thead><tbody id="mixb"></tbody></table></div>`;

    if (s.note) return `<p class="note" style="margin:4px 0 6px">${s.note}</p>`;
    if (s.ring)
      return `<div class="scroll"><table class="rt"><thead><tr><th></th><th>Ring 1<br>5 min</th><th>Ring 2<br>10 min</th><th>Ring 3<br>20 min</th></tr></thead><tbody id="rtb"></tbody><tbody id="rtd"></tbody></table></div><p class="note" style="margin:4px 0 4px" id="rtn"></p>`;
    if (s.type === 'chk')
      return `<div class="row"><label for="c-${s.k}">${s.l}</label><input type="checkbox" id="c-${s.k}" data-i="${i}">${tagH(s)}</div>`;
    if (s.type === 'sel')
      return `<div class="row"><label for="c-${s.k}">${s.l}</label><select id="c-${s.k}" data-i="${i}">${s.opts.map((o) => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select>${tagH(s)}</div>`;
    if (s.type === 'seg')
      return `<div class="row"><span>${s.l}</span><span></span><div class="seg" role="group" aria-label="${s.l}">${s.opts.map((o) => `<button data-i="${i}" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>${tagH(s)}</div>`;
    return `<div class="row"><label for="n-${s.k}">${s.l}</label><span class="num"><input type="number" inputmode="decimal" id="n-${s.k}" data-i="${i}" min="${s.min}" max="${s.max}" step="${s.st}">${s.u}</span><input type="range" id="c-${s.k}" data-i="${i}" min="${s.min}" max="${s.max}" step="${s.st}" aria-label="${s.l}">${tagH(s)}</div>`;
  }
  function renderCtrls() {
    let h = '',
      open = false;
    SPEC.forEach((s, i) => {
      if (s.h) {
        if (open) h += '</div></details>';
        h += `<details class="acc" data-sec="${s.h}" ${S.open[s.h] ? 'open' : ''}><summary>${s.h}</summary><div class="body">`;
        open = true;
        return;
      }
      h += ctrlH(s, i);
    });
    if (open) h += '</div></details>';
    $('ctrls').innerHTML = h;
    $('ctrls')
      .querySelectorAll('details.acc')
      .forEach((d) =>
        d.addEventListener('toggle', () => {
          S.open[d.dataset.sec] = d.open;
          save();
        }),
      );
  }
  function mixRows() {
    const mb = $('mixb');
    if (!mb || mb.contains(document.activeElement)) return;
    const tot = SF.reduce((x, t) => x + Math.max(0, +S.mix[t[0]] || 0), 0);
    mb.innerHTML = SF.map(
      (t) =>
        `<tr><td><span class="sw" style="background:${t[2]};display:inline-block;vertical-align:-1px;margin-right:6px"></span>${t[1]}</td><td><input type="number" inputmode="decimal" data-m="${t[0]}" min="0" step="1" value="${S.mix[t[0]]}" aria-label="${t[1]} weight"></td><td>${tot ? Math.round((Math.max(0, +S.mix[t[0]] || 0) / tot) * 100) : 0}%</td><td>${fmt(boardSF[t[0]] || 0)}</td></tr>`,
    ).join('');
  }
  function rtDefs() {
    const d = [
      ['mN', 'Narrow street multiple', 0.05],
      ['mW', 'Wide street multiple', 0.05],
    ];
    if (S.swMode === 'fixed')
      d.push(['swFN', 'Street wall, narrow street, ft', 5], ['swFW', 'Street wall, wide street, ft', 5]);
    d.push(
      [S.comMode === 'pct' ? 'comPct' : 'comFl', S.comMode === 'pct' ? 'Commercial share, %' : 'Commercial floors', 1],
      ['minLotSF', 'Smallest lot per building, sq ft', 500],
      ['lotsMax', 'Most lots per building', 1],
      ['hold', 'Holdouts, %', 5],
    );
    return d;
  }
  function ringRows() {
    const RH = rtDefs()
      .map(
        ([k, l, st]) =>
          `<tr><td>${l}</td>${[0, 1, 2].map((r) => `<td><input type="number" inputmode="decimal" data-a="${k}" data-r="${r}" step="${st}" min="0" value="${S[k][r]}" aria-label="${l}, Ring ${r + 1}"></td>`).join('')}</tr>`,
      )
      .join('');
    $('rtb').innerHTML = RH;
    $('rtn').innerHTML =
      `<span class="pill t-rule">your rule</span>multiples and commercial floors. <span class="pill t-ph">placeholder</span>${S.swMode === 'fixed' ? 'fixed street walls, ' : ''}lots per building and holdouts.`;
  }
  function ringDer() {
    const sw = (w, m) => Math.round(clamp(w, 60, 100) * m),
      aw = S.avenue >= 75,
      rows = [];
    if (S.swMode === 'mult')
      rows.push(
        ['Street wall, narrow', (r) => sw(S.street, S.mN[r]) + ' ft'],
        ['Street wall, wide', (r) => sw(S.avenue, aw ? S.mW[r] : S.mN[r]) + ' ft'],
      );
    rows.push(
      ['Cap, narrow / wide', (r) => `${S.capN[r]} / ${S.capW[r]}`],
      ['Slope, narrow / wide', (r) => `${S.slopeN[r]} / ${S.slopeW[r]}`],
    );
    $('rtd').innerHTML = rows
      .map(([l, f]) => `<tr class="der"><td>${l}</td>${[0, 1, 2].map((r) => `<td>${f(r)}</td>`).join('')}</tr>`)
      .join('');
  }
  function syncUI(skip) {
    SPEC.forEach((s) => {
      if (!s.k) return;
      const c = $('c-' + s.k);
      if (s.type === 'chk') {
        c.checked = !!S[s.k];
        return;
      }
      if (s.type === 'sel') {
        c.value = S[s.k];
        return;
      }
      if (s.type === 'seg') {
        document
          .querySelectorAll(`#ctrls button[data-i="${SPEC.indexOf(s)}"]`)
          .forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === S[s.k]));
        return;
      }
      c.value = S[s.k];
      c.style.setProperty('--p', ((S[s.k] - s.min) / (s.max - s.min)) * 100 + '%');
      const n = $('n-' + s.k);
      if (n !== skip) n.value = S[s.k];
    });
    document.querySelectorAll('#tools button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === S.tool));
    document.querySelectorAll('#scope button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.s === S.scope));
    $('scopeBox').hidden = S.tool !== 'inspect';
    $('iso').checked = S.isolate;
    $('meas').checked = S.measure;
    $('pal').hidden = S.tool !== 'zone';
    if ($('measBtn')) $('measBtn').setAttribute('aria-pressed', !!S.measure);
    document.querySelectorAll('[data-rt]').forEach((b) => {
      const v = b.dataset.rt;
      b.setAttribute(
        'aria-pressed',
        v === 'one'
          ? oneMode && S.tool === 'custom' && !featMode
          : v === 'block'
            ? blockMode && S.tool === 'custom'
            : v === 'station'
              ? S.tool === 'stn' || !!streetMode || (featMode && S.tool === 'custom') || (S.tool === 'zone' && parkMode)
              : v === 'street'
                ? S.tool === 'street' && !streetMode
                : v === 'zone'
                  ? S.tool === 'zone' && !parkMode
                  : S.tool === v,
      );
    });
    $('rpickW').hidden = S.tool !== 'custom';
    $('stnOpts').hidden = !(S.tool === 'stn' || (featMode && S.tool === 'custom'));
    $('stnOpts')
      .querySelectorAll('[data-so]')
      .forEach((b) =>
        b.setAttribute(
          'aria-pressed',
          (featMode && S.tool === 'custom' && b.dataset.so === S.addType) || streetMode === b.dataset.so,
        ),
      );
    $('tpickW').hidden = !(oneMode && S.tool === 'custom' && !featMode);
    $('ringWarn').hidden = !ringWarn;
    const isA = !!AREA[S.addType];
    $('shareW').hidden = !(isA && oneMode && S.tool === 'custom');
    $('rpickW').hidden = S.tool !== 'custom' || (oneMode && (isA || S.addType === 'vac'));
    $('sharePick').innerHTML = SHARES.map(
      ([v, l]) => `<button data-sh="${v}" aria-pressed="${S.areaShare === v}">${l}</button>`,
    ).join('');
    $('tpick').innerHTML = [
      ['mixed', 'Mixed use'],
      ['res', 'Residential'],
      ['office', 'Office'],
      ['mfg', 'Manufacturing'],
      ['hold', 'Holdout'],
      ['ind', 'Industrial'],
    ]
      .map(([v, l]) => `<button data-at="${v}" aria-pressed="${S.addType === v}">${l}</button>`)
      .join('');
    $('tpickN').textContent =
      S.addType === 'vac'
        ? 'Tap a building to clear it to vacant lots. Works in any zone.'
        : S.addType === 'park'
          ? 'Tap a block to lay a park across this share of it, street to street. Tap a park again to remove it.'
          : S.addType === 'ind'
            ? 'Tap a block to put industrial sheds across this share of it. Allowed in Ring 3. In Ring 1 or 2 it is marked as a variance. Context only, no zoning rules yet. Tap it again to remove it.'
            : S.addType === 'mfg'
              ? 'Manufacturing is allowed in Ring 3. Anywhere else it is placed as a variance.'
              : S.addType === 'hold'
                ? 'A holdout keeps an existing 2 to 3 story building that does not redevelop.'
                : '';
    $('rpick').innerHTML = [
      ['auto', 'Walk time'],
      ['r1', 'Ring 1'],
      ['r2', 'Ring 2'],
      ['r3', 'Ring 3'],
    ]
      .map(
        ([v, l]) =>
          `<button data-rp="${v}" aria-pressed="${S.addRing === v}">${v === 'auto' ? '' : `<span class="sw" style="background:var(--z${v[1]})"></span>`}${l}</button>`,
      )
      .join('');
    const am = ['zone', 'street', 'custom', 'stn'].includes(S.tool);
    $('addMode').hidden = !am;
    if (am) $('addPop').hidden = popFold && !ringWarn && !pendPlace;
    if (!am) popFold = false;
    $('addNote').textContent =
      featMode && S.tool === 'custom'
        ? S.addType === 'vac'
          ? 'Vacant lot: tap a building to clear it to empty lots. Works in any zone.'
          : 'Park: pick how much of the block it takes, then tap a block. Tap a park again to remove it. Works in any zone.'
        : oneMode && S.tool === 'custom' && AREA[S.addType]
          ? 'Pick how much of the block it takes, then tap a block. It replaces the lots it covers.'
          : blockMode && S.tool === 'custom'
            ? 'Tap a block to build it out with the ring rules: a full row of buildings on every frontage. Pick Walk time to let the hub center set the ring, or pick a ring for the block.'
            : oneMode && S.tool === 'custom'
              ? `Tap any lot to place one mixed-use building. Its smallest lot is ${fmt(S.minLotSF[0])} sq ft in Ring 1 (${RLOTS.r1} lots), ${fmt(S.minLotSF[1])} in Ring 2 (${RLOTS.r2}) and ${fmt(S.minLotSF[2])} in Ring 3 (${RLOTS.r3}). Change these in Ring rules. Pick Walk time to let the hub center set the ring, or pick a ring for the block. Tapping a full block clears it first.`
              : S.tool === 'street' && streetMode
                ? streetMode === 'rail'
                  ? 'Tap an avenue or street to run an elevated rail line along it. Tap it again to remove it. The structure is schematic.'
                  : `Tap an avenue or street to run an elevated highway along it. It widens that street to at least ${S.hwyW} ft. Tap it again to remove it.`
                : {
                    stn: 'Add a station, an elevated rail line or highway, a park or a vacant lot. Rules next to elevated structures do not change yet.',
                    zone: 'Pick a zone, then tap a block to convert it. Drag to move the view.',
                    street: 'Tap a street to switch it between narrow and wide.',
                    custom:
                      'Tap any block to empty it. Its lots turn blue. Tap a blue lot to place a building, or tap a building to change it.',
                  }[S.tool] || '';
    $('eyeBtn').setAttribute('aria-pressed', S.tool === 'eye');
    $('add').setAttribute('aria-pressed', am);
    if (S.paint === 'park' || S.paint === 'ind') S.paint = 'r1';
    $('pal').innerHTML = [...Object.keys(ZN).filter((q) => q !== 'park' && q !== 'ind'), 'vac']
      .map(
        (q) =>
          `<button data-p="${q}" aria-pressed="${q === S.paint}"><span class="sw" style="background:var(${q === 'vac' ? '--block' : ZCOL[q]});${q === 'vac' ? 'outline:1.5px dashed var(--brand);outline-offset:-2px' : ''}"></span>${q === 'vac' ? 'Vacant lots' : ZN[q][0]}</button>`,
      )
      .join('');
    $('hint').textContent = {
      inspect: 'Tap a building, row or block. Drag the Station and Hub center pins to move them.',
      zone: 'Pick a zone, then tap a block to convert it. Drag to move the view.',
      street: 'Tap a street to switch it between narrow and wide.',
      station: 'Drag the Station pin, or press and drag anywhere on the board. Right-drag or two fingers to orbit.',
      eye: 'Tap a street to stand in it at eye level. Drag to look around. Pick another tool to go back.',
    }[S.tool];
    if (!$('rtb').contains(document.activeElement)) ringRows();
    ringDer();
    cfgCtl();
  }
  renderCtrls();
  {
    const d = $('ctrls').querySelector('details[data-sec="Display"]');
    if (d) $('dispMod').appendChild(d);
  }
  $('rnd').onclick = () => {
    S.seed = (S.seed % 9973) + 1;
    S.groups = {};
    sel = null;
    rebuild();
  };
  $('statsAcc').open = !!S.open.Stats;
  $('statsAcc').addEventListener('toggle', () => {
    S.open.Stats = $('statsAcc').open;
    save();
  });
  const ctr = $('mods');
  ['input', 'change'].forEach((t) => $('mini').addEventListener(t, (e) => e.stopPropagation()));
  ctr.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.m) {
      const v = parseFloat(t.value);
      if (isNaN(v)) return;
      S.mix[t.dataset.m] = Math.max(0, v);
      rebuild();
      return;
    }
    if (t.dataset.a) {
      const v = parseFloat(t.value);
      if (isNaN(v)) return;
      S[t.dataset.a][+t.dataset.r] = Math.max(0, v);
      if (t.dataset.a === 'minLotSF' || t.dataset.a === 'lotsMax') S.groups = {};
      ringDer();
      rebuild();
      return;
    }
    const s = SPEC[+t.dataset.i];
    if (!s || !s.k) return;
    if (s.type === 'chk') S[s.k] = t.checked;
    else if (s.type === 'sel') {
      S[s.k] = t.value;
      if (s.k === 'site' && SITES[t.value]) {
        Object.assign(S, SITES[t.value]);
        S.groups = {};
      }
    } else {
      const v = parseFloat(t.value);
      if (isNaN(v)) return;
      S[s.k] = clamp(v, s.min, s.max * 4);
      if (['lotW', 'street', 'avenue'].includes(s.k)) S.site = 'custom';
      if (['lotW', 'blockLen', 'lotD', 'secX', 'secZ'].includes(s.k)) S.groups = {};
      if (s.k === 'secX' || s.k === 'secZ') {
        S.zones = null;
        S.areas = [];
        S.station = null;
        S.stations = null;
        S.center = null;
        S.centerAuto = true;
        S.bo = {};
        sel = null;
      }
    }
    syncUI(t.type === 'number' ? t : null);
    rebuild();
  });
  ctr.addEventListener('change', (e) => {
    if (e.target.type === 'number' && !e.target.dataset.a) syncUI();
  });
  ctr.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    const s = SPEC[+b.dataset.i];
    S[s.k] = b.dataset.v;
    if (s.k === 'comMode' || s.k === 'swMode') ringRows();
    syncUI();
    rebuild();
  });
  $('scope').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    S.scope = b.dataset.s;
    sel = null;
    syncUI();
    if (S.isolate) rebuild();
    else {
      highlight();
      card();
    }
  };
  $('iso').onchange = (e) => {
    S.isolate = e.target.checked;
    if (S.isolate && sel) focusNext = true;
    rebuild();
  };
  $('meas').onchange = (e) => {
    S.measure = e.target.checked;
    save();
    highlight();
  };
  $('pal').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    S.paint = b.dataset.p;
    syncUI();
  };
  $('reset').onclick = () => {
    S = copy(DEF);
    sel = null;
    syncUI();
    build();
    renderTags();
    renderDims();
    fitView();
  };
  $('shuffle').onclick = () => {
    S.seed = (S.seed % 9973) + 1;
    S.groups = {};
    rebuild();
  };
  $('view').onclick = () => {
    useCam(ocam);
    fitView();
  };
  $('dragTog').onclick = () => {
    S.drag = S.drag === 'pan' ? 'orbit' : 'pan';
    cfgCtl();
    save();
  };
  $('camTog').onclick = () => {
    (cam === ocam ? $('persp') : $('view')).click();
  };
  $('clear').onclick = () => {
    $('clearRow').hidden = !$('clearRow').hidden;
  };
  function setClear(o) {
    $('clearPop').hidden = !o;
    $('clearScrim').hidden = !o;
    if (o) {
      $('addPop').hidden = true;
      setTimeout(() => $('clearPop').querySelector('[data-clear="cancel"]').focus(), 0);
    }
  }
  $('clear2').onclick = () => setClear($('clearPop').hidden);
  $('clearScrim').onclick = () => setClear(false);
  $('add').onclick = () => {
    $('addPop').hidden = !$('addPop').hidden;
    $('clearPop').hidden = true;
  };
  const RK = [
    'mN',
    'mW',
    'swFN',
    'swFW',
    'minWallR',
    'capN',
    'capW',
    'slopeN',
    'slopeW',
    'stepMinR',
    'rearR',
    'rearFromR',
    'comFl',
    'comPct',
    'minLotSF',
    'lotsMax',
    'slopeFrom',
    'cornerRear',
    'pts',
  ];
  const jc = (v) => JSON.parse(JSON.stringify(v));
  let D = null;
  function withD(fn) {
    const S0 = S;
    S = Object.assign({}, S, D);
    try {
      return fn();
    } finally {
      S = S0;
    }
  }
  function dlgDefs() {
    const fx = S.swMode === 'fixed',
      pc = S.comMode === 'pct';
    return [
      [
        'Street wall',
        [
          ['mN', 'Narrow street multiple', 0.05],
          ['mW', 'Wide street multiple', 0.05],
          ...(fx
            ? [
                ['swFN', 'Fixed wall, narrow, ft', 5],
                ['swFW', 'Fixed wall, wide, ft', 5],
              ]
            : []),
          ['minWallR', 'Minimum street wall, ft', 5],
        ],
      ],
      [
        'Height',
        [
          ['capN', 'Cap, narrow street, ft', 5],
          ['capW', 'Cap, wide street, ft', 5],
          ['slopeN', 'Slope, narrow, ft up per ft back', 0.25],
          ['slopeW', 'Slope, wide, ft up per ft back', 0.25],
        ],
      ],
      [
        'Setback and rear yard',
        [
          ['stepMinR', 'Smallest setback, ft', 1],
          ['rearR', 'Rear yard depth, ft', 5],
          [
            'rearFromR',
            'Building fills the whole lot up to',
            0,
            [
              ['g', 'Ground floor'],
              ['c', 'Commercial floors'],
            ],
          ],
        ],
      ],
      [
        'Floors and lots',
        [
          [pc ? 'comPct' : 'comFl', pc ? 'Commercial share, %' : 'Commercial floors', 1],
          ['minLotSF', 'Smallest lot per building, sq ft', 500],
          ['lotsMax', 'Most lots per building', 1],
        ],
      ],
      [
        'Whole board',
        [
          ['pts', 'Points available, 10 ft each', 1, null, 1],
          [
            'slopeFrom',
            'Slope starts at',
            0,
            [
              ['built', 'The built street wall'],
              ['allowed', 'The allowed street wall'],
            ],
            1,
          ],
          [
            'cornerRear',
            'Corner buildings',
            0,
            [
              ['std', 'Rear yard like any lot'],
              ['none', 'No rear yard'],
            ],
            1,
          ],
        ],
      ],
    ];
  }
  function dlgRows() {
    const ctl = (k, st, opts, r) => {
      const v = r == null ? D[k] : D[k][r],
        dr = r == null ? '' : ` data-r="${r}"`;
      return opts
        ? `<select data-d="${k}"${dr}>${opts.map(([a, l]) => `<option value="${a}"${a === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`
        : `<input type="number" inputmode="decimal" data-d="${k}"${dr} step="${st}" min="0" value="${v}">`;
    };
    $('rtb2').innerHTML = dlgDefs()
      .map(
        ([g, rows]) =>
          `<tr class="grp"><td colspan="4">${g}</td></tr>` +
          rows
            .map(
              ([k, l, st, opts, glob]) =>
                `<tr><td>${l}</td>${glob ? `<td colspan="3" class="wide">${ctl(k, st, opts)}</td>` : [0, 1, 2].map((r) => `<td>${ctl(k, st, opts, r)}</td>`).join('')}</tr>`,
            )
            .join(''),
      )
      .join('');
  }
  function prof(r, wide) {
    const m = wide ? S.mW[r] : S.mN[r],
      W = wide ? Math.max(S.avenue, 75) : S.street,
      swA = S.swMode === 'fixed' ? (wide ? S.swFW : S.swFN)[r] : clamp(W, 60, 100) * m;
    const cap = (wide ? S.capW : S.capN)[r],
      sl = Math.max(0.1, (wide ? S.slopeW : S.slopeN)[r]),
      swMax = Math.min(swA, cap),
      mw = Math.min(S.minWallR[r], swMax),
      Ld = S.lotD,
      rear = Math.min(S.rearR[r], Ld - 15),
      vr = Ld - rear,
      stp = Math.min(S.stepMinR[r], vr),
      lim = cap + S.pts * 10;
    const fF = (n) => floorsFor('mixed', r, n, wide);
    let nMax = 0;
    while (nMax < 200 && sumH(fF(nMax + 1)) <= cap + 0.01) nMax++;
    const mk = (minMode) => {
      let n = nMax;
      for (;;) {
        const fl = fF(n);
        let np = 0,
          y = 0;
        if (minMode) {
          while (np < n && y < mw - 0.01) {
            y += fl[np][0];
            np++;
          }
          if (y > swMax + 0.01) {
            np = 0;
            y = 0;
          }
        }
        if (!minMode || !np) {
          np = 0;
          y = 0;
          for (const f of fl) {
            if (y + f[0] <= swMax + 0.01) {
              y += f[0];
              np++;
            } else break;
          }
        }
        if (!np && n) np = 1;
        const H = sumH(fl),
          wb = sumH(fl.slice(0, np)),
          d = n > np ? Math.max((H - (S.slopeFrom === 'built' ? wb : swA)) / sl, stp) : 0;
        if (n > np && vr - d < 15) {
          n--;
          continue;
        }
        return { fl, n, np, H, wb, d };
      }
    };
    const A = mk(0),
      B = mk(1),
      nc = A.fl.filter((f) => f[1] !== 'res').length,
      full = S.rearFromR[r] === 'c' ? Math.max(1, nc) : 1,
      fullH = sumH(A.fl.slice(0, full));
    const vAt = (h, w0) => Math.min(vr, Math.max(stp, (h - w0) / sl));
    const env = (w0) => {
      const a = [[0, w0]];
      if (w0 < cap) {
        const v = (cap - w0) / sl;
        a.push(v <= vr ? [v, cap] : [vr, w0 + sl * vr]);
      }
      return a;
    };
    return {
      r,
      wide,
      W,
      swA,
      swMax,
      mw,
      cap,
      sl,
      lim,
      Ld,
      rear,
      vr,
      stp,
      A,
      B,
      nc,
      full,
      fullH,
      comTop: sumH(A.fl.slice(0, nc)),
      vAt,
      env,
    };
  }
  function secSvg(q, k, top, iso, Fr, Wmax) {
    const ox = iso ? Fr * 0.5 * k : 0,
      oy = iso ? Fr * 0.3 * k : 0,
      L = 8 + Wmax * k,
      TOP = 14 + oy,
      HH = TOP + top * k + 22,
      VW = L + q.Ld * k + ox + 108,
      R0 = L + q.Ld * k + ox + 6;
    const X = (v) => L + v * k,
      Y = (h) => TOP + (top - h) * k,
      pt = (v, h, b) => `${(X(v) + (b ? ox : 0)).toFixed(1)},${(Y(h) - (b ? oy : 0)).toFixed(1)}`,
      pl = (a, b) => a.map(([v, h]) => pt(v, h, b)).join(' '),
      f1 = (x) => Math.round(x * 10) / 10,
      zc = `var(--z${q.r + 1})`,
      o = [];
    const quad = (a, b, fill, st) =>
      `<polygon points="${pt(a[0], a[1])} ${pt(b[0], b[1])} ${pt(b[0], b[1], 1)} ${pt(a[0], a[1], 1)}" fill="${fill}"${st || ''}/>`;
    const gq = (v0, v1, fill) =>
      iso
        ? quad([v0, 0], [v1, 0], fill)
        : `<rect x="${X(v0)}" y="${Y(0)}" width="${(v1 - v0) * k}" height="4" fill="${fill}"/>`;
    o.push(gq(-q.W, 0, 'var(--street)'), gq(0, q.Ld, 'var(--block)'));
    const ev = [[0, 0], ...q.env(q.swMax)],
      lst = ev[ev.length - 1];
    if (lst[0] < q.vr) ev.push([q.vr, lst[1]]);
    ev.push([q.vr, q.fullH], [q.Ld, q.fullH], [q.Ld, 0]);
    const vc = q.vAt(q.cap, q.swMax),
      ptsOn = S.pts > 0 && vc < q.vr && lst[1] >= q.cap - 0.01,
      pp = ptsOn
        ? [
            [vc, q.cap],
            [vc, q.lim],
            [q.vr, q.lim],
            [q.vr, q.cap],
          ]
        : null;
    if (iso) {
      o.push(`<polygon points="${pl(ev, 1)}" fill="none" stroke="#ef4444" stroke-opacity=".45" stroke-width="1"/>`);
      ev.forEach(([v, h]) =>
        o.push(
          `<line x1="${X(v)}" y1="${Y(h)}" x2="${X(v) + ox}" y2="${Y(h) - oy}" stroke="#ef4444" stroke-opacity=".45" stroke-width="1"/>`,
        ),
      );
      if (pp)
        o.push(
          `<polygon points="${pl(pp, 1)}" fill="none" stroke="#fb7185" stroke-opacity=".5" stroke-dasharray="4 3"/>`,
        );
    }
    if (pp)
      o.push(
        `<polygon points="${pl(pp)}" fill="rgba(251,113,133,.12)" stroke="#fb7185" stroke-width="1.5" stroke-dasharray="4 3"/>`,
      );
    const segs = (b) => {
      const out = [];
      let y = 0;
      b.fl.forEach((f, j) => {
        const v0 = j < b.np ? 0 : b.d,
          v1 = j < q.full ? q.Ld : q.vr,
          t = y + f[0],
          l = out[out.length - 1];
        if (l && l.v0 === v0 && l.v1 === v1) {
          l.lines.push(y);
          l.y1 = t;
        } else out.push({ v0, v1, y0: y, y1: t, lines: [] });
        y = t;
      });
      return out;
    };
    const outline = (sg) => [
      ...sg.flatMap((s) => [
        [s.v0, s.y0],
        [s.v0, s.y1],
      ]),
      ...sg
        .slice()
        .reverse()
        .flatMap((s) => [
          [s.v1, s.y1],
          [s.v1, s.y0],
        ]),
    ];
    const sA = segs(q.A);
    sA.forEach((s) => {
      if (iso)
        o.push(
          quad([s.v1, s.y0], [s.v1, s.y1], 'var(--bs)', ' stroke="var(--mute)" stroke-width=".6"'),
          quad([s.v0, s.y1], [s.v1, s.y1], 'var(--bt)', ' stroke="var(--mute)" stroke-width=".6"'),
        );
      o.push(
        `<rect x="${X(s.v0)}" y="${Y(s.y1)}" width="${(s.v1 - s.v0) * k}" height="${(s.y1 - s.y0) * k}" fill="var(--bf)"/>`,
      );
    });
    {
      let y = 0;
      q.A.fl.forEach((f, j) => {
        if (f[1] !== 'res') {
          const v0 = j < q.A.np ? 0 : q.A.d,
            v1 = j < q.full ? q.Ld : q.vr;
          o.push(
            `<rect x="${X(v0)}" y="${Y(y + f[0])}" width="${(v1 - v0) * k}" height="${f[0] * k}" fill="${zc}" fill-opacity=".28"/>`,
          );
        }
        y += f[0];
      });
    }
    sA.forEach((s) =>
      s.lines.forEach((y) =>
        o.push(
          `<line x1="${X(s.v0)}" x2="${X(s.v1)}" y1="${Y(y)}" y2="${Y(y)}" stroke="var(--mute)" stroke-opacity=".45" stroke-width=".6"/>`,
        ),
      ),
    );
    if (sA.length) o.push(`<polygon points="${pl(outline(sA))}" fill="none" stroke="var(--mute)" stroke-width="1"/>`);
    o.push(`<polygon points="${pl(ev)}" fill="none" stroke="#ef4444" stroke-width="2" stroke-linejoin="round"/>`);
    if (pp)
      for (let h = q.cap + S.resH; h < q.lim - 0.01; h += S.resH)
        o.push(
          `<line x1="${X(vc)}" x2="${X(q.vr)}" y1="${Y(h)}" y2="${Y(h)}" stroke="#fb7185" stroke-width=".8" stroke-dasharray="3 3"/>`,
        );
    const dl = (x1, y1, x2, y2, c, w) =>
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c || 'var(--mute)'}" stroke-width="${w || 1}" stroke-dasharray="3 3"/>`;
    // carve-out: where the wall would rise without the setback
    if (q.cap > q.swMax + 0.5)
      o.push(dl(X(0), Y(q.swMax), X(0), Y(q.cap), '#ef4444', 0.9), dl(X(0), Y(q.cap), X(vc), Y(q.cap), '#ef4444', 0.9));
    // walls on the street side
    const xs = X(-q.W * 0.92);
    o.push(
      dl(xs, Y(q.swMax), X(0), Y(q.swMax)),
      `<text x="${xs}" y="${Y(q.swMax) - 3}">max wall <tspan class="v">${f1(q.swMax)}</tspan></text>`,
    );
    if (q.mw < q.swMax - 0.5) {
      const lo = (q.swMax - q.mw) * k < 13;
      o.push(
        dl(xs, Y(q.mw), X(0), Y(q.mw)),
        `<text x="${xs}" y="${Y(q.mw) + (lo ? 11 : -3)}">min wall <tspan class="v">${f1(q.mw)}</tspan></text>`,
      );
    }
    // slope
    if (q.cap > q.swMax + 0.5) {
      const h = (q.swMax + q.cap) / 2,
        v = Math.min(q.vr, (h - q.swMax) / q.sl);
      o.push(`<text x="${X(v) - 5}" y="${Y(h)}" text-anchor="end" class="e">slope ${f1(q.sl)}:1</text>`);
    }
    // setbacks
    const dim = (b, lab, below) => {
      if (!(b.d > 0)) return;
      const y = Y(b.wb) + (below ? 6 : -5);
      o.push(
        `<line x1="${X(0)}" x2="${X(b.d)}" y1="${y}" y2="${y}" stroke="var(--ink)" stroke-width="1"${below ? ' stroke-dasharray="3 2"' : ''}/><line x1="${X(b.d)}" x2="${X(b.d)}" y1="${y - 3}" y2="${y + 3}" stroke="var(--ink)"/>`,
        `<text x="${X(b.d) + 3}" y="${y + (below ? 9 : -1)}" class="v">${f1(b.d)} ft${lab}</text>`,
      );
    };
    dim(q.A, '', 0);
    // rear yard
    if (q.rear > 0) {
      const y = Y(0) + 9;
      o.push(
        dl(X(q.vr), Y(q.fullH), X(q.vr), Y(0) + 12),
        `<line x1="${X(q.vr)}" x2="${X(q.Ld)}" y1="${y}" y2="${y}" stroke="var(--mute)"/>`,
        `<text x="${(X(q.vr) + X(q.Ld)) / 2}" y="${y + 11}" text-anchor="middle">rear <tspan class="v">${f1(q.rear)}</tspan></text>`,
      );
    }
    o.push(`<text x="${X(-q.W / 2)}" y="${Y(0) + 20}" text-anchor="middle">${q.W} ft street</text>`);
    // right labels
    const rl = [[q.cap, `cap <tspan class="v">${f1(q.cap)}</tspan>`, '']];
    if (ptsOn) rl.push([q.lim, `<tspan class="v">${f1(q.lim)}</tspan> with points`, 'p']);
    if (q.nc) {
      rl.push([q.comTop, `${q.nc} commercial`, '']);
      o.push(dl(X(0), Y(q.comTop), R0 - 4, Y(q.comTop)));
    }
    const lab = rl.map(([h, t, c]) => ({ y: Y(h) + 3, t, c })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < lab.length; i++) if (lab[i].y - lab[i - 1].y < 12) lab[i].y = lab[i - 1].y + 12;
    lab.forEach((l) => o.push(`<text x="${R0}" y="${l.y}"${l.c ? ` class="${l.c}"` : ''}>${l.t}</text>`));
    return `<svg class="rs" viewBox="0 0 ${VW.toFixed(0)} ${HH.toFixed(0)}" role="img" aria-label="Ring ${q.r + 1}, ${q.wide ? 'wide' : 'narrow'} street section">${o.join('')}</svg>`;
  }
  function isoSvg(q, k, top, F, Wmax, Fm) {
    const c = 0.866,
      s = 0.5,
      x0 = 8 + Math.max(Wmax * c * k, 82),
      y0 = 14 + q.Ld * s * k + top * k,
      HH = y0 + (Wmax + Fm) * s * k + 24,
      VW = x0 + (Fm + q.Ld) * c * k + 112,
      R0 = x0 + (Fm + q.Ld) * c * k + 8;
    const P = (u, v, h) => [x0 + (u + v) * c * k, y0 - (v - u) * s * k - h * k],
      pt = (u, v, h) =>
        P(u, v, h)
          .map((n) => n.toFixed(1))
          .join(','),
      pg = (a, fill, ex) => `<polygon points="${a.map((p) => pt(...p)).join(' ')}" fill="${fill}"${ex || ''}/>`;
    const onF = (a) => a.map(([v, h]) => [F, v, h]),
      on0 = (a) => a.map(([v, h]) => [0, v, h]),
      f1 = (x) => Math.round(x * 10) / 10,
      zc = `var(--z${q.r + 1})`,
      o = [];
    const ln = (a, b, st) => {
      const A = P(...a),
        B = P(...b);
      return `<line x1="${A[0].toFixed(1)}" y1="${A[1].toFixed(1)}" x2="${B[0].toFixed(1)}" y2="${B[1].toFixed(1)}" ${st}/>`;
    };
    o.push(
      pg(
        [
          [0, -q.W, 0],
          [F, -q.W, 0],
          [F, 0, 0],
          [0, 0, 0],
        ],
        'var(--street)',
      ),
      pg(
        [
          [0, 0, 0],
          [F, 0, 0],
          [F, q.Ld, 0],
          [0, q.Ld, 0],
        ],
        'var(--block)',
      ),
    );
    const ev = [[0, 0], ...q.env(q.swMax)],
      lst = ev[ev.length - 1];
    if (lst[0] < q.vr) ev.push([q.vr, lst[1]]);
    ev.push([q.vr, q.fullH], [q.Ld, q.fullH], [q.Ld, 0]);
    const vc = q.vAt(q.cap, q.swMax),
      ptsOn = S.pts > 0 && vc < q.vr && lst[1] >= q.cap - 0.01,
      pp = ptsOn
        ? [
            [vc, q.cap],
            [vc, q.lim],
            [q.vr, q.lim],
            [q.vr, q.cap],
          ]
        : null;
    const faint = 'stroke="#ef4444" stroke-opacity=".4" stroke-width="1"';
    o.push(pg(on0(ev), 'none', ' ' + faint));
    ev.forEach(([v, h]) => o.push(ln([0, v, h], [F, v, h], faint)));
    if (pp) {
      o.push(pg(on0(pp), 'none', ' stroke="#fb7185" stroke-opacity=".5" stroke-dasharray="4 3"'));
      pp.forEach(([v, h]) =>
        o.push(ln([0, v, h], [F, v, h], 'stroke="#fb7185" stroke-opacity=".45" stroke-dasharray="4 3"')),
      );
    }
    const sA = [];
    {
      let y = 0;
      q.A.fl.forEach((f, j) => {
        const v0 = j < q.A.np ? 0 : q.A.d,
          v1 = j < q.full ? q.Ld : q.vr,
          t = y + f[0],
          l = sA[sA.length - 1];
        if (l && l.v0 === v0 && l.v1 === v1) {
          l.fl.push([y, t, f[1]]);
          l.y1 = t;
        } else sA.push({ v0, v1, y0: y, y1: t, fl: [[y, t, f[1]]] });
        y = t;
      });
    }
    const ed = ' stroke="var(--mute)" stroke-width=".6"';
    sA.forEach((g) => {
      const { v0, v1, y0, y1 } = g;
      o.push(
        pg(
          [
            [0, v0, y0],
            [F, v0, y0],
            [F, v0, y1],
            [0, v0, y1],
          ],
          'var(--bf)',
          ed,
        ),
        pg(
          [
            [F, v0, y0],
            [F, v1, y0],
            [F, v1, y1],
            [F, v0, y1],
          ],
          'var(--bs)',
          ed,
        ),
        pg(
          [
            [0, v0, y1],
            [F, v0, y1],
            [F, v1, y1],
            [0, v1, y1],
          ],
          'var(--bt)',
          ed,
        ),
      );
      g.fl.forEach(([a, b, kd], i) => {
        if (kd !== 'res')
          o.push(
            pg(
              [
                [0, v0, a],
                [F, v0, a],
                [F, v0, b],
                [0, v0, b],
              ],
              zc,
              ' fill-opacity=".28"',
            ),
            pg(
              [
                [F, v0, a],
                [F, v1, a],
                [F, v1, b],
                [F, v0, b],
              ],
              zc,
              ' fill-opacity=".22"',
            ),
          );
        if (i)
          o.push(
            ln([0, v0, a], [F, v0, a], 'stroke="var(--mute)" stroke-opacity=".45" stroke-width=".6"'),
            ln([F, v0, a], [F, v1, a], 'stroke="var(--mute)" stroke-opacity=".35" stroke-width=".6"'),
          );
      });
    });
    o.push(pg(onF(ev), 'none', ' stroke="#ef4444" stroke-width="2" stroke-linejoin="round"'));
    if (pp)
      for (let h = q.cap + S.resH; h < q.lim - 0.01; h += S.resH) {
        const st = 'stroke="#fb7185" stroke-width=".8" stroke-dasharray="3 3"';
        o.push(ln([0, vc, h], [F, vc, h], st), ln([F, vc, h], [F, q.vr, h], st));
      }
    if (pp) o.push(pg(onF(pp), 'rgba(251,113,133,.12)', ' stroke="#fb7185" stroke-width="1.5" stroke-dasharray="4 3"'));
    const dash = 'stroke="var(--mute)" stroke-dasharray="3 3"';
    if (q.cap > q.swMax + 0.5)
      o.push(
        ln([F, 0, q.swMax], [F, 0, q.cap], 'stroke="#ef4444" stroke-width=".9" stroke-dasharray="3 3"'),
        ln([F, 0, q.cap], [F, vc, q.cap], 'stroke="#ef4444" stroke-width=".9" stroke-dasharray="3 3"'),
      );
    const wl = (h, t, dy) => {
      const A = P(0, 0, h);
      o.push(
        `<line x1="${A[0] - 14}" x2="${A[0]}" y1="${A[1]}" y2="${A[1]}" ${dash}/>`,
        `<text x="${A[0] - 16}" y="${A[1] + dy}" text-anchor="end">${t}</text>`,
      );
    };
    wl(q.swMax, `max wall <tspan class="v">${f1(q.swMax)}</tspan>`, 3);
    if (q.mw < q.swMax - 0.5)
      wl(q.mw, `min wall <tspan class="v">${f1(q.mw)}</tspan>`, (q.swMax - q.mw) * k < 13 ? 12 : 3);
    if (q.cap > q.swMax + 0.5) {
      const h = (q.swMax + q.cap) / 2,
        A = P(F, Math.min(q.vr, (h - q.swMax) / q.sl), h);
      o.push(`<text x="${A[0] - 5}" y="${A[1]}" text-anchor="end" class="e">slope ${f1(q.sl)}:1</text>`);
    }
    const dim = (b, lab, below) => {
      if (!(b.d > 0)) return;
      const A = P(F, 0, b.wb),
        B = P(F, b.d, b.wb),
        dy = below ? 6 : -5;
      o.push(
        `<line x1="${A[0]}" y1="${A[1] + dy}" x2="${B[0]}" y2="${B[1] + dy}" stroke="var(--ink)"${below ? ' stroke-dasharray="3 2"' : ''}/>`,
        `<text x="${B[0] + 3}" y="${B[1] + dy + (below ? 9 : -1)}" class="v">${f1(b.d)}${lab}</text>`,
      );
    };
    dim(q.A, ' ft', 0);
    if (q.rear > 0) {
      const A = P(F, q.vr, 0),
        B = P(F, q.Ld, 0);
      o.push(
        `<line x1="${A[0]}" y1="${A[1] + 8}" x2="${B[0]}" y2="${B[1] + 8}" stroke="var(--mute)"/>`,
        `<text x="${(A[0] + B[0]) / 2 + 6}" y="${(A[1] + B[1]) / 2 + 22}">rear <tspan class="v">${f1(q.rear)}</tspan></text>`,
      );
    }
    {
      const A = P(F / 2, -q.W / 2, 0);
      o.push(`<text x="${A[0]}" y="${A[1] + 4}" text-anchor="middle">${q.W} ft street</text>`);
    }
    const rl = [[q.cap, `cap <tspan class="v">${f1(q.cap)}</tspan>`, '']];
    if (ptsOn) rl.push([q.lim, `<tspan class="v">${f1(q.lim)}</tspan> with points`, 'p']);
    if (q.nc) rl.push([q.comTop, `${q.nc} commercial`, '']);
    const lab = rl.map(([h, t, cl]) => ({ y: P(F, q.vr, h)[1] + 3, t, cl })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < lab.length; i++) if (lab[i].y - lab[i - 1].y < 12) lab[i].y = lab[i - 1].y + 12;
    lab.forEach((l) => o.push(`<text x="${R0}" y="${l.y}"${l.cl ? ` class="${l.cl}"` : ''}>${l.t}</text>`));
    return `<svg class="rs" viewBox="0 0 ${VW.toFixed(0)} ${HH.toFixed(0)}" role="img" aria-label="Ring ${q.r + 1}, ${q.wide ? 'wide' : 'narrow'} street, seen from the street">${o.join('')}</svg>`;
  }
  function ringDraw() {
    if (!D) return;
    const iso = S.ringView === 'iso';
    document
      .querySelectorAll('#rview button')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.rv === S.ringView));
    const P = withD(() => [0, 1, 2].map((r) => ({ n: prof(r, false), w: prof(r, true) })));
    const Wmax = Math.max(...P.map((q) => q.w.W), S.street),
      Ld = S.lotD,
      tp = (q) => Math.max(q.cap, S.pts > 0 ? q.cap + D.pts * 10 : 0),
      topN = Math.max(...P.map((q) => tp(q.n))),
      topW = Math.max(...P.map((q) => tp(q.w)));
    const F = (r) => Math.min(80, Math.max(20, lotsFor(r, D.minLotSF[r]) * S.lotW)),
      Fm = Math.max(F(0), F(1), F(2)),
      k = iso
        ? Math.min(220 / ((Wmax + Fm + Ld) * 0.866), 380 / (topW + (Ld + Wmax + Fm) * 0.5))
        : Math.min(240 / (Wmax + Ld), 370 / topW),
      sv = (q, t, r) => (iso ? isoSvg(q, k, t, F(r), Wmax, Fm) : secSvg(q, k, t, false, 0, Wmax));
    $('ringSvg').innerHTML = P.map(
      (q, r) =>
        `<figure><figcaption><span class="sw" style="background:var(--z${r + 1})"></span>Ring ${r + 1} <span style="font-weight:500;color:var(--mute)">${['5', '10', '20'][r]} min walk</span></figcaption><div class="sub">Narrow street</div>${sv(q.n, topN, r)}<div class="sub">Wide street</div>${sv(q.w, topW, r)}</figure>`,
    ).join('');
    const f1 = (x) => Math.round(x),
      rows = [
        ['Street wall built, max / min', (q) => `${f1(q.n.swMax)} / ${f1(q.n.mw)} · ${f1(q.w.swMax)} / ${f1(q.w.mw)}`],
        ['Setback at max wall, narrow · wide', (q) => `${f1(q.n.A.d)} · ${f1(q.w.A.d)}`],
        ['Tallest with points, narrow · wide', (q) => `${f1(q.n.lim)} · ${f1(q.w.lim)}`],
      ];
    {
      const n0 = (x) => Math.round(x),
        pc = S.comMode === 'pct';
      $('rattr').innerHTML = P.map(
        (q, r) =>
          `<tr><td><span class="sw" style="background:var(--z${r + 1})"></span>Ring ${r + 1}</td><td>${fmt(D.minLotSF[r])}</td><td>${lotsFor(r, D.minLotSF[r])}</td><td>${n0(q.n.swMax)} / ${n0(q.w.swMax)}</td><td>${n0(D.minWallR[r])}</td><td>${n0(q.n.cap)} / ${n0(q.w.cap)}</td><td>${q.n.sl}:1 / ${q.w.sl}:1</td><td>${n0(D.stepMinR[r])}</td><td>${n0(q.n.rear)}</td><td>${D.rearFromR[r] === 'c' ? 'Commercial' : 'Ground floor'}</td><td>${pc ? D.comPct[r] + '%' : D.comFl[r]}</td><td>+${n0(D.pts * 10)}</td></tr>`,
      ).join('');
      $('rattrN').textContent =
        `Heights, walls and yards in ft. Lots needed uses ${S.lotW} by ${S.lotD} ft lots, rounded up. Narrow street ${S.street} ft, wide street ${Math.max(S.avenue, 75)} ft. Draft values until you press Submit.`;
    }
    $('rtd2').innerHTML =
      `<tr class="grp"><td colspan="4">Result, ft</td></tr>` +
      rows.map(([l, f]) => `<tr class="der"><td>${l}</td>${P.map((q) => `<td>${f(q)}</td>`).join('')}</tr>`).join('');
    const c = RK.some((k) => JSON.stringify(D[k]) !== JSON.stringify(S[k]));
    $('rdOK').disabled = !c;
    $('rdState').textContent = c ? 'Draft, not on the board yet' : 'Same as the board';
  }
  function openRD() {
    D = jc(Object.fromEntries(RK.map((k) => [k, S[k]])));
    $('ringDlg').hidden = false;
    $('ringBtn').setAttribute('aria-pressed', true);
    dlgRows();
    ringDraw();
  }
  function closeRD() {
    D = null;
    $('ringDlg').hidden = true;
    $('ringBtn').setAttribute('aria-pressed', false);
  }
  $('ringBtn').onclick = () => {
    if ($('ringDlg').hidden) openRD();
    else closeRD();
  };
  $('ringX').onclick = closeRD;
  $('rdCancel').onclick = closeRD;
  $('rdOK').onclick = () => {
    if (!D) return;
    const lots = ['minLotSF', 'lotsMax'].some((k) => JSON.stringify(D[k]) !== JSON.stringify(S[k]));
    RK.forEach((k) => (S[k] = jc(D[k])));
    if (lots) S.groups = {};
    closeRD();
    syncUI();
    rebuild();
  };
  $('rdDef').onclick = () => {
    RK.forEach((k) => (D[k] = jc(DEF[k])));
    dlgRows();
    ringDraw();
  };
  $('rdMult').onclick = () => {
    for (let r = 0; r < 3; r++) {
      D.capN[r] = Math.round(100 * D.mN[r]);
      D.capW[r] = Math.round(100 * D.mW[r]);
      D.slopeN[r] = +(2 * D.mN[r]).toFixed(2);
      D.slopeW[r] = +(2 * D.mW[r]).toFixed(2);
    }
    dlgRows();
    ringDraw();
  };
  $('rview').onclick = (e) => {
    const b = e.target.closest('[data-rv]');
    if (!b) return;
    S.ringView = b.dataset.rv;
    save();
    ringDraw();
  };
  {
    const rdIn = (e) => {
      const t = e.target,
        k = t.dataset.d;
      if (!k || !D) return;
      let v = t.value;
      if (t.tagName !== 'SELECT') {
        v = parseFloat(v);
        if (isNaN(v)) return;
        v = Math.max(0, v);
      }
      if (t.dataset.r != null) D[k][+t.dataset.r] = v;
      else D[k] = v;
      ringDraw();
    };
    $('ringDlg').addEventListener('input', rdIn);
    $('ringDlg').addEventListener('change', rdIn);
  }
  $('addPop').addEventListener('click', (e) => {
    const q = e.target.closest('[data-rp]');
    if (q) {
      S.addRing = q.dataset.rp;
      hovKey = '';
      syncUI();
      save();
    }
    const t = e.target.closest('[data-at]');
    if (t) {
      S.addType = t.dataset.at;
      hovKey = '';
      syncUI();
      save();
    }
    const sh = e.target.closest('[data-sh]');
    if (sh) {
      S.areaShare = +sh.dataset.sh;
      hovKey = '';
      syncUI();
      save();
    }
    const so = e.target.closest('[data-so]');
    if (so) {
      const v = so.dataset.so;
      if (v === 'park' || v === 'vac') {
        featMode = true;
        oneMode = true;
        blockMode = false;
        streetMode = null;
        S.tool = 'custom';
        S.addType = v;
        sel = null;
        hovKey = '';
        syncUI();
        rebuild();
        return;
      }
      featMode = false;
      if (v === 'under' || v === 'elev') {
        addStation(v === 'elev' ? 'e' : null);
        syncUI();
        return;
      }
      streetMode = v;
      S.tool = 'street';
      sel = null;
      syncUI();
      rebuild();
      return;
    }
    const w = e.target.closest('[data-w]');
    if (w && ringWarn) {
      const r = ringWarn;
      ringWarn = null;
      if (w.dataset.w === 'cancel') {
        syncUI();
        return;
      }
      if (w.dataset.w === 'convert') {
        for (let f = 0; f < 4; f++) {
          const fk = `${r.bk.i},${r.bk.k},${f}`;
          for (const key in S.bo) if (key.startsWith(fk + ':') && S.bo[key].ring) delete S.bo[key].ring;
        }
        bypassWarn = true;
      } else {
        pendVar = r.target;
        bypassWarn = true;
      }
      syncUI();
      customTap(r.bld, r.g);
    }
  });
  $('addPop').onclick = (e) => {
    const b = e.target.closest('[data-add]');
    if (!b) return;
    let a = b.dataset.add;
    if (a === 'station') a = 'stn';
    streetMode = null;
    parkMode = false;
    ringWarn = null;
    if (S.tool === 'eye') {
      useCam(ocam);
      fitView();
    }
    featMode = false;
    oneMode = a === 'one';
    blockMode = a === 'block';
    if (oneMode && (S.addType === 'park' || S.addType === 'vac')) S.addType = 'mixed';
    S.tool = oneMode || blockMode ? 'custom' : a;
    sel = null;
    syncUI();
    rebuild();
  };
  $('addDone').onclick = () => {
    featMode = false;
    S.tool = 'inspect';
    streetMode = null;
    parkMode = false;
    ringWarn = null;
    pendVar = null;
    $('addPop').hidden = true;
    syncUI();
    rebuild();
  };
  $('eyeBtn').onclick = () => {
    if (S.tool === 'eye') {
      S.tool = 'inspect';
      useCam(ocam);
      fitView();
    } else {
      S.tool = 'eye';
      eye = null;
      sel = null;
      $('addPop').hidden = true;
    }
    syncUI();
    rebuild();
  };
  new MutationObserver(() => {
    const h = $('mbody').querySelector(':scope>h3');
    if (h) {
      $('mtitle').textContent = h.textContent;
      h.remove();
    }
  }).observe($('mbody'), { childList: true });
  $('mclose').onclick = () => {
    sel = null;
    rebuild();
  };
  $('measBtn').onclick = () => {
    S.measure = !S.measure;
    save();
    syncUI();
    highlight();
  };
  $('mzoom').onclick = () => focusSel();
  camPressed();
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.isContentEditable || (/^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(t.tagName) && t.tagName !== 'BUTTON')))
      return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && !$('clearPop').hidden) {
      setClear(false);
      return;
    }
    if (
      (e.key === 'Escape' && !$('addPop').hidden) ||
      (e.key === 'Escape' && ['custom', 'street', 'stn', 'zone'].includes(S.tool))
    ) {
      $('addDone').click();
      return;
    }
    const k = e.key.toLowerCase(),
      dir = {
        arrowup: [0, 1],
        w: [0, 1],
        arrowdown: [0, -1],
        s: [0, -1],
        arrowleft: [1, 0],
        a: [1, 0],
        arrowright: [-1, 0],
        d: [-1, 0],
      }[k];
    if (k === '+' || k === '=') {
      zoomBy(1.2);
      e.preventDefault();
      return;
    }
    if (k === '-' || k === '_') {
      zoomBy(1 / 1.2);
      e.preventDefault();
      return;
    }
    if (k === 'f') {
      if ($('fit')) $('fit').click();
      return;
    }
    if (!dir) return;
    e.preventDefault();
    const fwd = new THREE.Vector3();
    cam.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
    fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const span = cam === ocam ? (ocam.top - ocam.bottom) / ocam.zoom : cam.position.distanceTo(ctl.target),
      st = span * (e.shiftKey ? 0.16 : 0.06);
    const mv = right.multiplyScalar(dir[0] * st).add(fwd.multiplyScalar(dir[1] * st));
    cam.position.add(mv);
    ctl.target.add(mv);
    ctl.update();
  });
  document.querySelectorAll('[data-rt]').forEach((b) => {
    b.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse' && b.getAttribute('aria-pressed') === 'true' && popFold) {
        popFold = false;
        syncUI();
      }
    });
    b.onclick = () => {
      const v = b.dataset.rt,
        on = b.getAttribute('aria-pressed') === 'true';
      if (on) {
        if (popFold) {
          popFold = false;
          syncUI();
          return;
        }
        const d = $('addDone');
        if (d) d.click();
        return;
      }
      popFold = false;
      const t = $('addPop').querySelector(`[data-add="${v}"]`);
      if (t) t.click();
    };
  });
  $('zin').onclick = () => zoomBy(1.25);
  $('zout').onclick = () => zoomBy(1 / 1.25);
  function zoomBy(k) {
    if (cam === ocam) {
      ocam.zoom = clamp(ocam.zoom * k, 0.3, 40);
      ocam.updateProjectionMatrix();
    } else {
      cam.position
        .sub(ctl.target)
        .multiplyScalar(1 / k)
        .add(ctl.target);
    }
    ctl.update();
  }
  $('hideBtn').onclick = () => {
    const h = document.body.classList.toggle('nomods');
    $('hideBtn').setAttribute('aria-pressed', h);
  };
  $('clearPop').onclick = (e) => {
    if (e.target.closest('[data-clear]')) {
      setClear(false);
      $('clearRow').onclick(e);
    }
  };
  $('clearRow').onclick = (e) => {
    const b = e.target.closest('[data-clear]');
    if (!b) return;
    $('clearRow').hidden = true;
    if (b.dataset.clear === 'cancel') return;
    if (b.dataset.clear === 'canvas') {
      S.secX = 1;
      S.secZ = 1;
      S.stations = null;
      S.station = null;
      S.center = null;
      S.centerAuto = true;
      S.av = null;
      S.st = null;
      S.zones = Array(9).fill('blank');
      S.areas = [];
      S.groups = {};
      S.bo = {};
      S.sf = {};
      sel = null;
      syncUI();
      rebuild();
      setTimeout(fitView, 60);
      return;
    }
    S.zones = S.zones.map(() => 'blank');
    S.areas = [];
    S.elev = {};
    S.groups = {};
    S.bo = {};
    S.sf = {};
    sel = null;
    syncUI();
    rebuild();
  };
  $('fit').onclick = () => {
    if (S.tool === 'eye') {
      S.tool = 'inspect';
      syncUI();
      rebuild();
    }
    useCam(ocam);
    fitView();
  };
  $('persp').onclick = () => {
    useCam(pcam);
    fitView();
  };

  function legend() {
    const ring = S.colorBy === 'ring',
      sw = (c, l, b) =>
        `<span><i style="background:var(--${c})${b ? ';border-color:var(--' + c + ')' : ''}"></i>${l}</span>`;
    let h = (
      ring
        ? [
            ['g0', 'Ring 1'],
            ['g1', 'Ring 2'],
            ['g2', 'Ring 3'],
          ]
        : [
            ['com', 'Commercial base'],
            ['resMix', 'Mixed use, homes above'],
            ['res', 'Residential'],
            ['off', 'Office'],
            ['mfg', 'Manufacturing'],
          ]
    )
      .concat([
        ['pts', 'Points height'],
        ['row', 'Existing and holdouts'],
      ])
      .map(([c, l]) => sw(c, l))
      .join('');
    if (S.zv)
      h += [
        ['z1', 'Ring 1 zone'],
        ['z2', 'Ring 2 zone'],
        ['z3', 'Ring 3 zone'],
        ['zi', 'Industrial'],
      ]
        .map(([c, l]) => sw(c, l, 1))
        .join('');
    if (S.sfo)
      h +=
        SF.map((t) => `<span><i style="background:${t[2]}"></i>${t[1]}</span>`).join('') +
        sw('f3', 'Upper commercial and office');
    $('legend').innerHTML = h;
  }

  /* ---------- camera ---------- */
  function camPressed() {
    const b = $('camTog');
    if (b) {
      b.innerHTML = cam === ocam ? tbtn('persp', 'Persp') : tbtn('iso', 'Iso');
      b.title = cam === ocam ? 'Isometric now. Switch to perspective' : 'Perspective now. Switch to isometric';
    }
  }
  function useCam(c) {
    if (cam === c) {
      camPressed();
      return;
    }
    const t = ctl.target.clone();
    ctl.dispose();
    cam = c;
    ctl = new THREE.OrbitControls(cam, renderer.domElement);
    cfgCtl();
    ctl.target.copy(t);
    size();
    camPressed();
  }
  function fitView() {
    const d = Math.max(G.W, G.Z) * 1.2;
    pcam.fov = 32;
    pcam.near = 20;
    pcam.far = 60000;
    pcam.updateProjectionMatrix();
    if (cam === ocam) {
      cam.position.set(-d, d * 0.816, d);
      cam.zoom = 1;
    } else {
      const e = Math.hypot(G.W, G.Z) * 0.62;
      cam.position.set(-e * 0.75, e * 0.62, e * 0.75);
    }
    ctl.target.set(0, 40, 0);
    size();
    ctl.update();
  }
  let VW = 1,
    VH = 1,
    eye = null;
  function streetView(p, dir) {
    useCam(pcam);
    pcam.fov = 60;
    pcam.near = 1;
    pcam.far = 20000;
    pcam.updateProjectionMatrix();
    cam.position.set(p[0], 6, p[1]);
    ctl.target.set(p[0] + dir[0] * 400, 40, p[1] + dir[1] * 400);
    cfgCtl();
    ctl.update();
  }
  function size() {
    const w = stage.clientWidth,
      h = stage.clientHeight,
      a = w / Math.max(h, 1);
    VW = w;
    VH = h;
    selG.traverse((o) => {
      if (o.material && o.material.resolution) o.material.resolution.set(w, h);
    });
    renderer.setSize(w, h, false);
    pcam.aspect = a;
    pcam.updateProjectionMatrix();
    const span = 0.707 * (G.W + G.Z);
    let f = Math.max(span / (2 * a), span * 0.27 + 260) * 1.06;
    const free = w - 88 - 384,
      px = w > 760 ? (384 - 88) / 2 : 0;
    if (px) f *= Math.min(2, w / Math.max(360, free));
    ocam.left = -f * a;
    ocam.right = f * a;
    ocam.top = f;
    ocam.bottom = -f;
    if (px) {
      ocam.setViewOffset(w, h, px, 0, w, h);
      pcam.setViewOffset(w, h, px, 0, w, h);
    } else {
      ocam.clearViewOffset();
      pcam.clearViewOffset();
    }
    ocam.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(stage);
  function retheme() {
    readColors();
    build();
  }
  new MutationObserver(retheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', retheme);
  } catch (e) {}
  readColors();
  syncUI();
  build();
  renderTags();
  renderDims();
  fitView();
  const pv = new THREE.Vector3();
  (function loop() {
    requestAnimationFrame(loop);
    try {
      ctl.update();
      renderer.render(scene, cam);
      renderPins();
      pinsEl.hidden = S.tool === 'eye';
      if (!pinsEl.hidden)
        [...pinsEl.children].forEach((el) => {
          const q =
            el.dataset.kind === 'center'
              ? centerXY()
              : S.stations && S.stations[+el.dataset.idx]
                ? interXY(S.stations[+el.dataset.idx])
                : null;
          if (!q) return;
          pv.set(q[0], 1, q[1]).project(cam);
          el.hidden = pv.z > 1 || pv.z < -1;
          el.style.left = ((pv.x + 1) / 2) * VW + 'px';
          el.style.top = ((1 - pv.y) / 2) * VH + 'px';
        });
      const mini = $('mini');
      if (!mini.hidden) {
        const an = sel && (sel.kind === 'station' || sel.kind === 'center') ? computeAnchor() : miniAnchor;
        if (false) {
          const mw = mini.offsetWidth,
            mh = mini.offsetHeight,
            R = selRect(an),
            maxL = VW - mw - 436,
            maxT = Math.max(64, VH - mh - 16);
          let l,
            t = clamp((R[1] + R[3]) / 2 - mh / 2, 64, maxT);
          if (R[2] + 20 <= maxL) l = R[2] + 20;
          else if (R[0] - mw - 20 >= 16) l = R[0] - mw - 20;
          else {
            l = clamp((R[0] + R[2]) / 2 - mw / 2, 16, Math.max(16, maxL));
            t = R[1] - mh - 20 >= 64 ? R[1] - mh - 20 : R[3] + 20 <= maxT ? R[3] + 20 : maxT;
          }
          mini.style.left = l + 'px';
          mini.style.top = t + 'px';
        }
      }
      $('dims').hidden = S.tool === 'eye';
      for (let j = 0; j < dimsL.length; j++) {
        const e = dimEls[j];
        if (!e) continue;
        pv.copy(dimsL[j].p).project(cam);
        if (pv.z > 1 || pv.z < -1) {
          e.hidden = true;
          continue;
        }
        e.hidden = false;
        e.style.left = ((pv.x + 1) / 2) * VW + 'px';
        e.style.top = ((1 - pv.y) / 2) * VH + 'px';
      }
      {
        const near =
          cam === ocam ? (ocam.top - ocam.bottom) / ocam.zoom < 1400 : cam.position.distanceTo(ctl.target) < 1800;
        $('labels').hidden = !near || S.tool === 'eye';
        selG.children.forEach((o) => {
          if (o.userData.meas) o.visible = near;
        });
      }
      {
        const mh = $('mini').hidden;
        if ($('rulesMod').hidden !== !mh) $('rulesMod').hidden = !mh;
        const zl =
          sel && sel.kind === 'blk' ? 'Zoom to block' : sel && sel.kind === 'row' ? 'Zoom to row' : 'Zoom to building';
        if ($('mzoom').textContent !== zl) $('mzoom').textContent = zl;
      }
      $('tags').hidden = S.tool === 'eye';
      for (let j = 0; j < tags.length; j++) {
        const e = tagEls[j];
        if (!e) continue;
        pv.copy(tags[j].p).project(cam);
        if (pv.z > 1 || pv.z < -1) {
          e.hidden = true;
          continue;
        }
        e.hidden = false;
        e.style.left = ((pv.x + 1) / 2) * VW + 'px';
        e.style.top = ((1 - pv.y) / 2) * VH + 'px';
      }
      for (let j = 0; j < labels.length; j++) {
        const e = labelEls[j];
        if (!e) continue;
        pv.copy(labels[j].p).project(cam);
        if (pv.z > 1 || pv.z < -1) {
          e.hidden = true;
          continue;
        }
        e.hidden = false;
        e.style.left = ((pv.x + 1) / 2) * VW + 'px';
        e.style.top = ((1 - pv.y) / 2) * VH + 'px';
      }
    } catch (e) {
      if (!window.__le) {
        window.__le = 1;
        console.error(e);
      }
    }
  })();
  /* test hook: read-only views for automated tests. Changes nothing. */
  window.__hub = {
    get S() {
      return S;
    },
    get G() {
      return G;
    },
    get B() {
      return B;
    },
    get sel() {
      return sel;
    },
    get busy() {
      return pend || !!pendPlace || !!dragB;
    },
    cam() {
      return { pos: cam.position.toArray(), target: ctl.target.toArray(), zoom: cam.zoom, ortho: cam === ocam };
    },
    screen(x, y, z) {
      const v = new THREE.Vector3(x, y, z).project(cam),
        r = renderer.domElement.getBoundingClientRect();
      return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
    },
    lotPoint(fk, lot, v) {
      const F = G.faces[fk],
        s = G.faceSizes[fk];
      if (!F || !s) return null;
      const n = s.reduce((a, c) => a + c, 0),
        uw = F.len / n,
        p = F.pt((lot + 0.5) * uw, v == null ? S.lotD / 2 : v);
      return { x: p[0], z: p[1] };
    },
    blockCenter(i, k) {
      return { x: G.bx[i] + G.L / 2, z: G.bz[k] + G.D / 2 };
    },
  };
}
