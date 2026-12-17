import { scoreRound, totals } from './core/scoring';
import type { Round } from './core/types';
import { esc } from './escape';
import type { Strings } from './i18n';

/* Markup and helpers shared by the game view and history. */

export const COLORS = 8;
/** The CSS colour for a side's colour number. */
export const sideColor = (color: number) => `var(--s${color % COLORS + 1})`;
export const sw = (c: string) => `<span class="swatch" style="--c:${c}"></span>`;
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Points per round and the totals. Editable rows open the round on tap and end in a › column. */
export function roundsTable(totalLabel: string, sides: { name: string; color: string }[], rounds: Round[], editable: boolean): string {
  const n = sides.length, endCell = editable ? '<td></td>' : '';
  const rows = rounds.map((r, ri) => `<tr${editable ? ` data-act="edit-round" data-i="${ri}" tabindex="0"` : ''}><td>${ri + 1}</td>${scoreRound(r, n).map(v => `<td class="${v ? '' : 'zero'}">${v ? '+' + v : '0'}</td>`).join('')}${editable ? '<td class="edit">›</td>' : ''}</tr>`).join('');
  return `<div class="hist${editable ? '' : ' static'}"><table>
      <thead><tr><th>#</th>${sides.map(s => `<th><span>${sw(s.color)}${esc(s.name)}</span></th>`).join('')}${editable ? '<th></th>' : ''}</tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><td>${totalLabel}</td>${totals(rounds, n).map(v => `<td>${v}</td>`).join('')}${endCell}</tr></tfoot>
    </table></div>`;
}

/** A delete question with Delete and Cancel. `text` goes in as HTML, so escape any name in it first. */
export const confirmBox = (L: Strings, text: string, yesAct: string, noAct: string, noValue?: string) =>
  `<div class="confirm"><span>${text}</span><button class="btn danger" data-act="${yesAct}">${L.yesDel}</button><button class="btn ghost" data-act="${noAct}"${noValue ? ` data-v="${noValue}"` : ''}>${L.cancel}</button></div>`;
