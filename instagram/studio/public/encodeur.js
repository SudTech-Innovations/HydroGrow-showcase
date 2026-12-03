// Images → MP4 (H.264, sans son) avec l'encodeur de Chrome (PUB-04). Le fichier est assemblé ici :
// l'index (moov) est en tête, pour que la lecture commence sans tout télécharger.

const octets = (...l) => {
  const out = new Uint8Array(l.reduce((n, x) => n + x.length, 0));
  let i = 0;
  for (const x of l) out.set(x, i), (i += x.length);
  return out;
};
const u8 = (...v) => Uint8Array.from(v);
const u16 = (...v) => Uint8Array.from(v.flatMap((n) => [(n >> 8) & 255, n & 255]));
const u32 = (...v) => Uint8Array.from(v.flatMap((n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]));
const lettres = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const boite = (type, ...contenu) => { const c = octets(...contenu); return octets(u32(c.length + 8), lettres(type), c); };
const pleine = (type, drapeaux, ...c) => boite(type, u32(drapeaux), ...c);
const MATRICE = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

// morceaux : [{ d: Uint8Array, cle: bool }], un par image, dans l'ordre
export function assemblerMp4({ l, h, ips, avcC, morceaux }) {
  const ECHELLE = 90000, pas = ECHELLE / ips, n = morceaux.length, duree = n * pas, ms = Math.round((n / ips) * 1000);
  const ftyp = boite("ftyp", lettres("isom"), u32(0x200), lettres("isomiso2avc1mp41"));
  const cles = morceaux.flatMap((m, i) => (m.cle ? [i + 1] : []));
  const entree = boite("avc1", u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(l, h), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xffff),
    boite("avcC", avcC), boite("colr", lettres("nclx"), u16(1, 1, 1), u8(0)), boite("pasp", u32(1, 1)));
  const moov = (position) => boite("moov",
    pleine("mvhd", 0, u32(0, 0, 1000, ms, 0x10000), u16(0x100, 0), u32(0, 0), MATRICE, u32(0, 0, 0, 0, 0, 0, 2)),
    boite("trak",
      pleine("tkhd", 3, u32(0, 0, 1, 0, ms, 0, 0), u16(0, 0, 0, 0), MATRICE, u32(l * 65536, h * 65536)),
      boite("mdia",
        pleine("mdhd", 0, u32(0, 0, ECHELLE, duree), u16(0x55c4, 0)),
        pleine("hdlr", 0, u32(0), lettres("vide"), u32(0, 0, 0), lettres("Video\0")),
        boite("minf",
          pleine("vmhd", 1, u16(0, 0, 0, 0)),
          boite("dinf", pleine("dref", 0, u32(1), pleine("url ", 1))),
          boite("stbl",
            pleine("stsd", 0, u32(1), entree),
            pleine("stts", 0, u32(1, n, pas)),
            pleine("stss", 0, u32(cles.length, ...cles)),
            pleine("stsc", 0, u32(1, 1, n, 1)),
            pleine("stsz", 0, u32(0, n, ...morceaux.map((m) => m.d.length))),
            pleine("stco", 0, u32(1, position)))))));
  const tete = moov(0).length; // sa taille ne dépend pas de la position écrite dedans
  const donnees = morceaux.reduce((a, m) => a + m.d.length, 0);
  return octets(ftyp, moov(ftyp.length + tete + 8), u32(donnees + 8), lettres("mdat"), ...morceaux.map((m) => m.d));
}

// RVB → YUV 4:2:0 en BT.709, plage « télé » (16 à 235). Laissé à lui-même, Chrome encode en plage
// complète, que beaucoup de lecteurs et de convertisseurs ignorent : les couleurs en sortent trop dures.
export function versI420(rvb, l, h) {
  const demi = l >> 1, out = new Uint8Array(l * h + 2 * demi * (h >> 1));
  let iu = l * h, iv = iu + demi * (h >> 1);
  for (let y = 0; y < h; y += 2) {
    const a = y * l, b = a + l;
    for (let x = 0; x < l; x += 2) {
      let R = 0, V = 0, B = 0;
      for (const p of [a + x, a + x + 1, b + x, b + x + 1]) {
        const i = p << 2, r = rvb[i], v = rvb[i + 1], bl = rvb[i + 2];
        out[p] = 16.5 + 0.182586 * r + 0.614231 * v + 0.062007 * bl;
        R += r;
        V += v;
        B += bl;
      }
      out[iu++] = 128.5 + (-0.100644 * R - 0.338572 * V + 0.439216 * B) / 4;
      out[iv++] = 128.5 + (0.439216 * R - 0.398942 * V - 0.040274 * B) / 4;
    }
  }
  return out;
}
const BT709 = { matrix: "bt709", primaries: "bt709", transfer: "bt709", fullRange: false };

// Débit large : des aplats et du texte net, qu'Instagram recompressera
export async function creerEncodeur({ l, h, ips, debit = 10_000_000 }) {
  const config = { codec: "avc1.640028", width: l, height: h, bitrate: debit, framerate: ips, avc: { format: "avc" }, hardwareAcceleration: "prefer-software", latencyMode: "quality" };
  if (!globalThis.VideoEncoder || !(await VideoEncoder.isConfigSupported(config)).supported) throw new Error("Ce navigateur ne sait pas créer de vidéo H.264. Installez Google Chrome ou Microsoft Edge.");
  const morceaux = [];
  let avcC = null, erreur = null, n = 0, derniere = null;
  const toile = new OffscreenCanvas(l, h).getContext("2d", { willReadFrequently: true });
  const enc = new VideoEncoder({
    output(m, meta) {
      if (meta?.decoderConfig?.description) avcC = new Uint8Array(meta.decoderConfig.description).slice();
      const d = new Uint8Array(m.byteLength);
      m.copyTo(d);
      morceaux.push({ d, cle: m.type === "key", t: m.timestamp });
    },
    error: (e) => (erreur = e),
  });
  enc.configure(config);
  return {
    // base64 : une image JPEG ; rien = la même que la précédente
    async ajouter(base64) {
      if (erreur) throw erreur;
      if (base64) {
        const im = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${base64}`)).blob());
        toile.drawImage(im, 0, 0);
        im.close();
        derniere = versI420(toile.getImageData(0, 0, l, h).data, l, h);
      }
      const f = new VideoFrame(derniere, { format: "I420", codedWidth: l, codedHeight: h, colorSpace: BT709, timestamp: Math.round((n * 1e6) / ips), duration: Math.round(1e6 / ips) });
      enc.encode(f, { keyFrame: n % (ips * 2) === 0 });
      f.close();
      n++;
      while (enc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 4));
    },
    async finir() {
      await enc.flush();
      enc.close();
      if (erreur) throw erreur;
      morceaux.sort((a, b) => a.t - b.t);
      return assemblerMp4({ l, h, ips, avcC, morceaux });
    },
  };
}
