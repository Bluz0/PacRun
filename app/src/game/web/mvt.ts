// src/game/web/mvt.ts
// Lecture des rues dans les tuiles de la carte hors ligne (chambery.pmtiles).
//
// Les tuiles vectorielles sont au format MVT ("Mapbox Vector Tile"), encodé en protobuf.
// MapLibre sait les décoder pour l'affichage, mais ne donne pas accès aux rues pour un
// calcul ; on lit donc nous-mêmes le calque "roads" (spécification MVT :
// https://github.com/mapbox/vector-tile-spec/tree/master/2.1).
//
// Résultat : des lignes [[lng, lat], ...] avec leur type (kind), découpées pile au bord
// de la tuile pour pouvoir les recoller avec celles des tuiles voisines.

export const mvtScript = /* js */ `
  // ---------- Lecteur protobuf minimal ----------
  // Un message protobuf est une suite de champs : "numéro de champ + type" puis la valeur.
  function PbfReader(bytes) { this.buf = bytes; this.pos = 0; }
  PbfReader.prototype.varint = function () {
    // Entier de taille variable : 7 bits par octet, le bit de poids fort dit "il y a une suite"
    let result = 0, shift = 0, b;
    do { b = this.buf[this.pos++]; result += (b & 0x7f) * Math.pow(2, shift); shift += 7; } while (b >= 0x80);
    return result;
  };
  PbfReader.prototype.skip = function (wire) {
    if (wire === 0) this.varint();
    else if (wire === 1) this.pos += 8;
    else if (wire === 2) { const len = this.varint(); this.pos += len; }
    else if (wire === 5) this.pos += 4;
  };
  PbfReader.prototype.bytes = function () {
    const len = this.varint();
    const out = this.buf.subarray(this.pos, this.pos + len);
    this.pos += len;
    return out;
  };
  PbfReader.prototype.packed = function () {
    const len = this.varint(), end = this.pos + len, out = [];
    while (this.pos < end) out.push(this.varint());
    return out;
  };
  const textDecoder = new TextDecoder();

  // Valeur d'une propriété (texte, nombre ou booléen)
  function readValue(bytes) {
    const r = new PbfReader(bytes);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let value = null;
    while (r.pos < bytes.length) {
      const tag = r.varint(), field = Math.floor(tag / 8), wire = tag % 8;
      if (field === 1) value = textDecoder.decode(r.bytes());
      else if (field === 2) { value = view.getFloat32(r.pos, true); r.pos += 4; }
      else if (field === 3) { value = view.getFloat64(r.pos, true); r.pos += 8; }
      else if (field === 4 || field === 5) value = r.varint();
      else if (field === 6) { const n = r.varint(); value = n % 2 ? -(n + 1) / 2 : n / 2; }
      else if (field === 7) value = r.varint() === 1;
      else r.skip(wire);
    }
    return value;
  }

  // ---------- Découpage d'une ligne au bord de la tuile ----------
  // Algorithme de Liang-Barsky : garde la partie du segment p→q dans le carré [0, extent].
  function clipSegment(p, q, extent) {
    let t0 = 0, t1 = 1;
    const dx = q[0] - p[0], dy = q[1] - p[1];
    const checks = [[-dx, p[0]], [dx, extent - p[0]], [-dy, p[1]], [dy, extent - p[1]]];
    for (let i = 0; i < 4; i++) {
      const pk = checks[i][0], qk = checks[i][1];
      if (pk === 0) { if (qk < 0) return null; continue; }
      const t = qk / pk;
      if (pk < 0) { if (t > t1) return null; if (t > t0) t0 = t; }
      else { if (t < t0) return null; if (t < t1) t1 = t; }
    }
    return { a: [p[0] + t0 * dx, p[1] + t0 * dy], b: [p[0] + t1 * dx, p[1] + t1 * dy], startsInside: t0 === 0 };
  }

  function clipLine(points, extent) {
    const pieces = [];
    let current = null;
    for (let i = 1; i < points.length; i++) {
      const c = clipSegment(points[i - 1], points[i], extent);
      if (!c) { current = null; continue; }
      if (!current || !c.startsInside) { current = [c.a]; pieces.push(current); }
      current.push(c.b);
    }
    return pieces.filter(function (piece) { return piece.length >= 2; });
  }

  // ---------- Lecture du calque "roads" d'une tuile ----------
  // Renvoie [{ kind, detail, coords: [[lng, lat], ...] }, ...]
  function decodeTileRoads(bytes, z, tileX, tileY) {
    const r = new PbfReader(bytes);
    const roads = [];
    while (r.pos < bytes.length) {
      const tag = r.varint();
      if (Math.floor(tag / 8) === 3 && tag % 8 === 2) readRoadsLayer(r.bytes(), z, tileX, tileY, roads);
      else r.skip(tag % 8);
    }
    return roads;
  }

  function readRoadsLayer(bytes, z, tileX, tileY, out) {
    const r = new PbfReader(bytes);
    let name = '', extent = 4096;
    const keys = [], values = [], features = [];
    while (r.pos < bytes.length) {
      const tag = r.varint(), field = Math.floor(tag / 8), wire = tag % 8;
      if (field === 1) name = textDecoder.decode(r.bytes());
      else if (field === 2) features.push(r.bytes());
      else if (field === 3) keys.push(textDecoder.decode(r.bytes()));
      else if (field === 4) values.push(readValue(r.bytes()));
      else if (field === 5) extent = r.varint();
      else r.skip(wire);
    }
    if (name !== 'roads') return;

    const n = Math.pow(2, z);
    // Coordonnées de la tuile (0..extent) → longitude / latitude
    function toLngLat(p) {
      const x = (tileX + p[0] / extent) / n, y = (tileY + p[1] / extent) / n;
      return [x * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI];
    }

    features.forEach(function (fb) {
      const f = new PbfReader(fb);
      let tags = [], type = 0, geometry = [];
      while (f.pos < fb.length) {
        const tag = f.varint(), field = Math.floor(tag / 8), wire = tag % 8;
        if (field === 2) tags = f.packed();
        else if (field === 3) type = f.varint();
        else if (field === 4) geometry = f.packed();
        else f.skip(wire);
      }
      if (type !== 2) return; // 2 = ligne
      const props = {};
      for (let i = 0; i + 1 < tags.length; i += 2) props[keys[tags[i]]] = values[tags[i + 1]];

      // Géométrie : suite de commandes (1 = aller à, 2 = ligne vers) avec des déplacements relatifs
      const lines = [];
      let x = 0, y = 0, i = 0, line = null;
      while (i < geometry.length) {
        const cmd = geometry[i] % 8, count = Math.floor(geometry[i] / 8);
        i++;
        if (cmd === 7) continue; // fermeture de polygone : sans objet pour une ligne
        for (let k = 0; k < count; k++) {
          const dx = geometry[i++], dy = geometry[i++];
          x += dx % 2 ? -(dx + 1) / 2 : dx / 2; // "zigzag" : entier signé
          y += dy % 2 ? -(dy + 1) / 2 : dy / 2;
          if (cmd === 1) { line = [[x, y]]; lines.push(line); } else line.push([x, y]);
        }
      }
      lines.forEach(function (l) {
        clipLine(l, extent).forEach(function (piece) {
          out.push({ kind: props.kind, detail: props.kind_detail, coords: piece.map(toLngLat) });
        });
      });
    });
  }
`;
