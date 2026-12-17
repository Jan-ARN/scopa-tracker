import { PRIM } from './core/scoring';
import type { Lang } from './core/types';
import { T } from './i18n';
import { endmark, hand, spr } from './sprites';

/** The rules page per language; `footer` goes after the last section, before the end mark. */
export const RULES: Record<Lang, (footer: string) => string> = {
de: footer => `
<div class="rules">
  <section>
    <div class="hero"><div><span class="eyebrow">Regole della Scopa</span>
    <h2>So wird Scopa gespielt</h2></div>${hand([['A', 'bastoni'], ['7', 'coppe'], ['7', 'denari'], ['R', 'spade']])}</div>
    <p class="lede">Karten vom Tisch stechen, den Tisch abräumen und nach jeder Runde Punkte sammeln. Wer zuerst 11 Punkte hat, gewinnt.</p>
  </section>
  <section>
    <h3>Das Blatt</h3>
    <p>Italienisches Blatt mit <b>40 Karten</b> in vier Farben. Jede Farbe hat Ass bis 7 sowie <b>Fante</b> (Bube, 8), <b>Cavallo</b> (Reiter, 9) und <b>Re</b> (König, 10).</p>
    <div class="suitlist">
      <div>${spr('denari', 2)}<p><b>Denari</b><span>Münzen</span></p></div>
      <div>${spr('coppe', 2)}<p><b>Coppe</b><span>Kelche</span></p></div>
      <div>${spr('spade', 2)}<p><b>Spade</b><span>Schwerter</span></p></div>
      <div>${spr('bastoni', 2)}<p><b>Bastoni</b><span>Stäbe</span></p></div>
    </div>
    <p>Mit französischen Karten: 8, 9 und 10 herausnehmen. Karo zählt dann als Denari.</p>
  </section>
  <section>
    <h3>Geben</h3>
    <p>Jeder bekommt <b>3 Karten</b>, <b>4 Karten</b> liegen offen auf dem Tisch. Haben alle ihre Karten gespielt, gibt der Geber je 3 neue. Auf den Tisch kommt nichts mehr nach, bis der Stapel leer ist.</p>
    <div class="tbl"><table>
      <thead><tr><th>Am Tisch</th><th>Spielweise</th><th>Austeilen pro Runde</th></tr></thead>
      <tbody>
        <tr><td>2</td><td>jeder gegen jeden</td><td>6 ×</td></tr>
        <tr><td>3</td><td>jeder gegen jeden</td><td>4 ×</td></tr>
        <tr><td>4</td><td>2 Teams à 2, Partner gegenüber</td><td>3 ×</td></tr>
        <tr><td>6</td><td>3 Teams à 2 oder 2 Teams à 3</td><td>2 ×</td></tr>
      </tbody></table></div>
    <p>Im Team sammeln die Partner ihre Stiche gemeinsam. Im Tracker stellst du das beim Anlegen der Partie unter „In Teams spielen“ um.</p>
  </section>
  <section>
    <h3>Ein Zug</h3>
    <ul>
      <li>Spiele eine Karte aus. Liegt eine Karte <b>gleichen Werts</b> auf dem Tisch, nimmst du sie.</li>
      <li>Sonst kannst du mehrere Karten nehmen, deren <b>Summe</b> dem Wert entspricht: eine 7 nimmt 4 + 3.</li>
      <li>Geht beides, musst du die <b>einzelne Karte</b> nehmen.</li>
      <li>Kannst du nichts nehmen, bleibt deine Karte offen liegen.</li>
    </ul>
  </section>
  <section>
    <h3>Scopa</h3>
    <p>Nimmst du <b>alle Karten</b> vom Tisch, ist das eine Scopa und zählt 1 Punkt. Im Tracker tippst du dafür direkt auf <b>Scopa</b>. Der allerletzte Stich der Runde zählt nicht als Scopa. Wer zuletzt gestochen hat, bekommt die restlichen Tischkarten.</p>
  </section>
  <section>
    <h3>Wertung nach jeder Runde</h3>
    <div class="tbl"><table>
      <thead><tr><th>Punkt</th><th>Wer bekommt ihn?</th></tr></thead>
      <tbody>
        <tr><td><em>Carte</em></td><td>die meisten Karten (mehr als 20 bei zwei Seiten)</td></tr>
        <tr><td><em>Denari</em></td><td>die meisten Münzen</td></tr>
        <tr><td><em>Settebello</em></td><td>wer die Sieben der Münzen hat</td></tr>
        <tr><td><em>Primiera</em></td><td>der beste Satz, siehe unten</td></tr>
        <tr><td><em>Scope</em></td><td>1 Punkt pro Scopa</td></tr>
      </tbody></table></div>
    <p>Bei Gleichstand in Carte, Denari oder Primiera bekommt niemand den Punkt.</p>
  </section>
  <section>
    <h3>Primiera</h3>
    <p>Jeder nimmt aus seinen Stichen die <b>beste Karte jeder Farbe</b> und addiert deren Primiera-Werte. Die höchste Summe gewinnt. Hier ist die <b>7 am stärksten</b>, die Bildkarten am schwächsten.</p>
    <div class="cards">${PRIM.slice(0, 7).map(([c, v]) => `<div class="mini"><b>${T.de.card[c]}</b><span>${v}</span></div>`).join('')}<div class="mini wide"><b>${T.de.card.R} · ${T.de.card.C} · ${T.de.card.F}</b><span>${10}</span></div></div>
    <div class="example"><span><b>A:</b> 7 Denari, 7 Coppe, 6 Spade, Ass Bastoni = 21 + 21 + 18 + 16 = <b>76</b></span><span><b>B:</b> 6 Denari, Re Coppe, 5 Spade, 7 Bastoni = 18 + 10 + 15 + 21 = <b>64</b></span><span>A bekommt den Punkt.</span></div>
    <p>Meist ist es offensichtlich: wer mehr Siebener hat, dann mehr Sechser. Nur wenn es knapp ist, hilft der Rechner beim Werten. Wem eine Farbe fehlt, der kann die Primiera nicht gewinnen.</p>
  </section>
  <section>
    <h3>Sieg</h3>
    <p>Gespielt wird meist bis <b>11</b> (auch 16 oder 21). Erreichen mehrere das Ziel in derselben Runde, gewinnt der höhere Stand. Bei Gleichstand an der Spitze wird eine weitere Runde gespielt.</p>
  </section>
${footer}${endmark()}
</div>`,
en: footer => `
<div class="rules">
  <section>
    <div class="hero"><div><span class="eyebrow">Regole della Scopa</span>
    <h2>How to play Scopa</h2></div>${hand([['A', 'bastoni'], ['7', 'coppe'], ['7', 'denari'], ['R', 'spade']])}</div>
    <p class="lede">Capture cards from the table, sweep it clean when you can, and collect points after each round. First to 11 points wins.</p>
  </section>
  <section>
    <h3>The deck</h3>
    <p>An Italian deck of <b>40 cards</b> in four suits. Each suit has ace to 7 plus <b>Fante</b> (jack, 8), <b>Cavallo</b> (knight, 9) and <b>Re</b> (king, 10).</p>
    <div class="suitlist">
      <div>${spr('denari', 2)}<p><b>Denari</b><span>Coins</span></p></div>
      <div>${spr('coppe', 2)}<p><b>Coppe</b><span>Cups</span></p></div>
      <div>${spr('spade', 2)}<p><b>Spade</b><span>Swords</span></p></div>
      <div>${spr('bastoni', 2)}<p><b>Bastoni</b><span>Clubs</span></p></div>
    </div>
    <p>With a French deck: remove the 8s, 9s and 10s. Diamonds then count as coins.</p>
  </section>
  <section>
    <h3>Dealing</h3>
    <p>Everyone gets <b>3 cards</b> and <b>4 cards</b> go face up on the table. When all hands are empty, the dealer deals 3 more to each player. No new cards go to the table until the deck runs out.</p>
    <div class="tbl"><table>
      <thead><tr><th>Players</th><th>Format</th><th>Deals per round</th></tr></thead>
      <tbody>
        <tr><td>2</td><td>everyone for themselves</td><td>6 ×</td></tr>
        <tr><td>3</td><td>everyone for themselves</td><td>4 ×</td></tr>
        <tr><td>4</td><td>2 teams of 2, partners opposite</td><td>3 ×</td></tr>
        <tr><td>6</td><td>3 teams of 2 or 2 teams of 3</td><td>2 ×</td></tr>
      </tbody></table></div>
    <p>Partners pool their captured cards. In the tracker, switch on “Play in teams” when setting up the game.</p>
  </section>
  <section>
    <h3>A turn</h3>
    <ul>
      <li>Play one card. If a card of the <b>same value</b> is on the table, take it.</li>
      <li>Otherwise you can take several cards that <b>add up</b> to its value: a 7 takes 4 + 3.</li>
      <li>If both are possible, you must take the <b>single card</b>.</li>
      <li>If you can’t capture, your card stays face up on the table.</li>
    </ul>
  </section>
  <section>
    <h3>Scopa</h3>
    <p>Taking <b>every card</b> on the table is a scopa (sweep) and scores 1 point. In the tracker, tap <b>Scopa</b> right when it happens. The very last capture of a round doesn’t count as a scopa. Whoever captured last takes the cards left on the table.</p>
  </section>
  <section>
    <h3>Scoring each round</h3>
    <div class="tbl"><table>
      <thead><tr><th>Point</th><th>Who gets it</th></tr></thead>
      <tbody>
        <tr><td><em>Carte</em></td><td>most cards (more than 20 with two sides)</td></tr>
        <tr><td><em>Denari</em></td><td>most coins</td></tr>
        <tr><td><em>Settebello</em></td><td>whoever has the seven of coins</td></tr>
        <tr><td><em>Primiera</em></td><td>the best set, see below</td></tr>
        <tr><td><em>Scope</em></td><td>1 point per sweep</td></tr>
      </tbody></table></div>
    <p>If Carte, Denari or Primiera is tied, nobody gets that point.</p>
  </section>
  <section>
    <h3>Primiera</h3>
    <p>Each side takes its <b>best card in every suit</b> from its captures and adds up their primiera values. The highest total wins. Here the <b>7 is the strongest</b> card and face cards are the weakest.</p>
    <div class="cards">${PRIM.slice(0, 7).map(([c, v]) => `<div class="mini"><b>${T.en.card[c]}</b><span>${v}</span></div>`).join('')}<div class="mini wide"><b>${T.en.card.R} · ${T.en.card.C} · ${T.en.card.F}</b><span>${10}</span></div></div>
    <div class="example"><span><b>A:</b> 7 coins, 7 cups, 6 swords, ace of clubs = 21 + 21 + 18 + 16 = <b>76</b></span><span><b>B:</b> 6 coins, king of cups, 5 swords, 7 clubs = 18 + 10 + 15 + 21 = <b>64</b></span><span>A gets the point.</span></div>
    <p>Usually it’s obvious: whoever has more 7s, then more 6s. Only when it’s close does the calculator help. A side missing a suit can’t win the primiera.</p>
  </section>
  <section>
    <h3>Winning</h3>
    <p>Games usually go to <b>11</b> (sometimes 16 or 21). If several sides pass the target in the same round, the higher score wins. If the leaders are tied, play another round.</p>
  </section>
${footer}${endmark()}
</div>`
};
