/* Véhicules de l'atelier (outils/atelier-vehicules), exportés en .glb par .claude/exporte-vehicules.mjs. Repère : avant +Z, gauche +X, sol y = 0, mètres.
   Chaque fichier contient « plein » (détaillé, pièces mobiles nommées) et « leger » (un seul maillage, pour les véhicules éloignés). */
import * as THREE from 'three';
import { loadGLB } from './glb.js';

const cache = {};
/* { plein, leger } : partagés, à cloner (clone(true) partage la géométrie). `url` complète du .glb. */
export const vehicule = (url) => (cache[url] ??= loadGLB(url).then((g) => { const [plein, leger] = ['plein', 'leger'].map((n) => g.getObjectByName(n)); for (const o of [plein, leger]) o.removeFromParent(); plein.traverse((o) => { if (o.isMesh) o.receiveShadow = true; }); return { plein, leger }; }));

/* ombre portée d'un modèle détaillé : le maillage léger, invisible, la projette à sa place (un seul objet au lieu de dizaines) */
export function ombre(leger) { const g = leger.clone(true), m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.BackSide }); m.userData.noLod = true; g.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = true; } }); return g; }

/* roues d'un modèle : [{ nom, piv, w, R, avant, gauche }] ; rouler : w.rotation.x = distance / R ; braquer : piv.rotation.y (moto : le nœud « direction ») */
export function roues(g) { const L = []; g.traverse((o) => { if (/^wheel_/.test(o.name)) L.push({ nom: o.name, piv: o.parent, w: o, R: o.userData.R, avant: /AV/.test(o.name), gauche: /G$/.test(o.name) }); }); return L; }

/* copie aux couleurs { c1, c2, c3 } (peintures) et { numero } (texture) ; la géométrie reste partagée, sauf les couleurs par sommet du modèle léger */
export function repeint(g, { numero, ...C }) {
  const out = g.clone(true), mats = new Map(), purs = { '1,0,0': 'c1', '0,1,0': 'c2', '0,0,1': 'c3' };
  out.traverse((o) => {
    if (!o.isMesh) return; const m = o.material, n = m.name;
    if (C[n] != null || (n === 'numero' && numero)) { if (!mats.has(m)) { const k = m.clone(); if (n === 'numero') k.map = numero; else k.color.set(C[n]); mats.set(m, k); } o.material = mats.get(m); }
    else if (n === 'leger' && C.c1 != null) {
      const q = new THREE.BufferGeometry(), a = o.geometry.attributes.color, b = new Float32Array(a.count * 3), c = {}; for (const k in C) c[k] = new THREE.Color(C[k]);
      for (let i = 0; i < a.count; i++) { const v = [a.getX(i), a.getY(i), a.getZ(i)], p = c[purs[v.map((x) => Math.round(x * 100) / 100).join()]]; b.set(p ? p.toArray() : v, i * 3); }
      q.setIndex(o.geometry.index); q.setAttribute('position', o.geometry.attributes.position); q.setAttribute('normal', o.geometry.attributes.normal); q.setAttribute('color', new THREE.BufferAttribute(b, 3)); o.geometry = q;
    }
  });
  return out;
}

/* reflets de ciel pour les jeux sans scene.environment : sans eux, les métaux et le vernis sont noirs */
let ciel;
export function reflets(g, force = 1) {
  if (!ciel) { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), d = x.createLinearGradient(0, 0, 0, 128); [[0, '#8fb4dd'], [0.42, '#dfeaf2'], [0.5, '#f4f2ea'], [0.53, '#6d6a62'], [1, '#33322f']].forEach(([t, k]) => d.addColorStop(t, k)); x.fillStyle = d; x.fillRect(0, 0, 64, 128); ciel = new THREE.CanvasTexture(c); ciel.colorSpace = THREE.SRGBColorSpace; ciel.mapping = THREE.EquirectangularReflectionMapping; }
  g.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.material.envMap = ciel; o.material.envMapIntensity = force; } });
  return g;
}
