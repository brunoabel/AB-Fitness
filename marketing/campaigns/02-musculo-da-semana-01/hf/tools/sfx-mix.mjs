#!/usr/bin/env node
/**
 * Faixa só de SFX (sem música) a partir de assets/sfx-events.json (gerado por build.mjs: cada som 1 frame depois do gesto).
 * Alvo: <= -20 LUFS integrado e pico verdadeiro <= -1 dBTP (o limitador fica em -1,5 dBFS de amostra).
 *
 *   node tools/sfx-mix.mjs <saida.m4a> [ganho_dB]       (corre em hf/)
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const [out, gain = '0'] = process.argv.slice(2);
const EP = JSON.parse(readFileSync('episode.json', 'utf8'));
const ev = JSON.parse(readFileSync('assets/sfx-events.json', 'utf8'));
const args = [], parts = [];
ev.forEach(([t, f, v], i) => {
  args.push('-i', f);
  const ms = Math.round(t * 1000);
  parts.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${v},adelay=${ms}|${ms}[a${i}]`);
});
const fc = `${parts.join(';')};${ev.map((_, i) => `[a${i}]`).join('')}amix=inputs=${ev.length}:normalize=0:dropout_transition=0,apad=whole_dur=${EP.duration},atrim=0:${EP.duration},volume=${gain}dB,alimiter=limit=0.84:level=false[out]`;
execFileSync('ffmpeg', ['-v', 'error', '-y', ...args, '-filter_complex', fc, '-map', '[out]', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', out], { stdio: 'inherit' });
console.log(`ok: ${out} (${ev.length} sons, ganho ${gain} dB)`);
