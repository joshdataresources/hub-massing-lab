import { app } from '../app.js';

/**
 * Where floors above the cap may go, by the points setback. Ignore: straight up from the setback at
 * the cap. Single: the whole mass above the street wall moves back until its top meets the slope.
 * Layered: the floors above the cap step back to the slope, at least the smallest setback further.
 * Reads the Ring rules draft when it is open.
 */
function ptsArea(q, lst) {
  const S = app.D ? { ...app.S, ...app.D } : app.S,
    vc = q.vAt(q.cap, q.swMax),
    on = S.pts > 0 && vc < q.vr && lst[1] >= q.cap - 0.01,
    vTop = q.vAt(q.lim, q.swMax),
    m = S.ptsSetback,
    pl0 = m === 'single' ? vTop : m === 'layered' ? Math.min(q.vr, Math.max(vTop, vc + q.stp)) : vc,
    y0 = m === 'single' ? q.swMax : q.cap;
  return {
    vc,
    pl0,
    pp:
      on && pl0 < q.vr - 0.5
        ? [
            [pl0, y0],
            [pl0, q.lim],
            [q.vr, q.lim],
            [q.vr, y0],
          ]
        : null,
  };
}

export function secSvg(q, k, top, iso, Fr, Wmax) {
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
  const { vc, pl0, pp } = ptsArea(q, lst);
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
      } else
        out.push({
          v0,
          v1,
          y0: y,
          y1: t,
          lines: [],
        });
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
  // the points area's outline again, on top of the building: Single reaches down to the street wall
  if (pp)
    o.push(`<polygon points="${pl(pp)}" fill="none" stroke="#fb7185" stroke-width="1.5" stroke-dasharray="4 3"/>`);
  if (pp)
    for (let h = q.cap + app.S.resH; h < q.lim - 0.01; h += app.S.resH)
      o.push(
        `<line x1="${X(pl0)}" x2="${X(q.vr)}" y1="${Y(h)}" y2="${Y(h)}" stroke="#fb7185" stroke-width=".8" stroke-dasharray="3 3"/>`,
      );
  // Single and Layered: the slope runs on up to the top with points
  if (pp && pl0 > vc + 0.5)
    o.push(
      `<line x1="${X(vc)}" y1="${Y(q.cap)}" x2="${X(q.vAt(q.lim, q.swMax))}" y2="${Y(q.lim)}" stroke="#ef4444" stroke-width="1.2" stroke-dasharray="4 3"/>`,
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
  if (pp) rl.push([q.lim, `<tspan class="v">${f1(q.lim)}</tspan> with points`, 'p']);
  if (q.nc) {
    rl.push([q.comTop, `${q.nc} commercial`, '']);
    o.push(dl(X(0), Y(q.comTop), R0 - 4, Y(q.comTop)));
  }
  const lab = rl
    .map(([h, t, c]) => ({
      y: Y(h) + 3,
      t,
      c,
    }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < lab.length; i++) if (lab[i].y - lab[i - 1].y < 12) lab[i].y = lab[i - 1].y + 12;
  lab.forEach((l) => o.push(`<text x="${R0}" y="${l.y}"${l.c ? ` class="${l.c}"` : ''}>${l.t}</text>`));
  return `<svg class="rs" viewBox="0 0 ${VW.toFixed(0)} ${HH.toFixed(0)}" role="img" aria-label="Ring ${q.r + 1}, ${q.wide ? 'wide' : 'narrow'} street section">${o.join('')}</svg>`;
}

export function isoSvg(q, k, top, F, Wmax, Fm) {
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
  const { vc, pl0, pp } = ptsArea(q, lst);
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
      } else
        sA.push({
          v0,
          v1,
          y0: y,
          y1: t,
          fl: [[y, t, f[1]]],
        });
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
    for (let h = q.cap + app.S.resH; h < q.lim - 0.01; h += app.S.resH) {
      const st = 'stroke="#fb7185" stroke-width=".8" stroke-dasharray="3 3"';
      o.push(ln([0, pl0, h], [F, pl0, h], st), ln([F, pl0, h], [F, q.vr, h], st));
    }
  if (pp) o.push(pg(onF(pp), 'rgba(251,113,133,.12)', ' stroke="#fb7185" stroke-width="1.5" stroke-dasharray="4 3"'));
  // Single and Layered: the slope runs on up to the top with points
  if (pp && pl0 > vc + 0.5)
    o.push(
      ln(
        [F, vc, q.cap],
        [F, q.vAt(q.lim, q.swMax), q.lim],
        'stroke="#ef4444" stroke-width="1.2" stroke-dasharray="4 3"',
      ),
    );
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
  if (pp) rl.push([q.lim, `<tspan class="v">${f1(q.lim)}</tspan> with points`, 'p']);
  if (q.nc) rl.push([q.comTop, `${q.nc} commercial`, '']);
  const lab = rl
    .map(([h, t, cl]) => ({
      y: P(F, q.vr, h)[1] + 3,
      t,
      cl,
    }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < lab.length; i++) if (lab[i].y - lab[i - 1].y < 12) lab[i].y = lab[i - 1].y + 12;
  lab.forEach((l) => o.push(`<text x="${R0}" y="${l.y}"${l.cl ? ` class="${l.cl}"` : ''}>${l.t}</text>`));
  return `<svg class="rs" viewBox="0 0 ${VW.toFixed(0)} ${HH.toFixed(0)}" role="img" aria-label="Ring ${q.r + 1}, ${q.wide ? 'wide' : 'narrow'} street, seen from the street">${o.join('')}</svg>`;
}
