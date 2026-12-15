/* v7: Request-an-artist form with built-in screening. Scores each request so serious, ready buyers go to the front of the line. */
(() => {
  const f = document.getElementById('bookform'); if (!f) return;
  const out = document.getElementById('bookresult');
  const TO = 'Chris@VoteInfluencers.com';
  const FREE = /@(gmail|yahoo|hotmail|outlook|icloud|aol|live|msn|me|ymail|protonmail)\./i;
  const BUDGETS = ['Under $5,000', '$5,000 to $15,000', '$15,000 to $30,000', '$30,000 to $75,000', '$75,000 to $150,000', '$150,000 or more'];
  const P = new URLSearchParams(location.search), q = P.get('type');
  if (q && f.event.querySelector(`option[value="${q}"]`)) f.event.value = q;
  const pb = P.get('budget'); if (pb && [...f.budget.options].some(o => o.value === pb)) f.budget.value = pb;
  const pd = P.get('date'); if (pd && /^\d{4}-\d{2}-\d{2}$/.test(pd)) f.date.value = pd;
  const pa = P.get('artist'); if (pa && f.artists && !f.artists.value) f.artists.value = pa.slice(0, 80);
  const d = new Date(); d.setDate(d.getDate() + 7); f.date.min = d.toISOString().slice(0, 10);

  const val = n => { const el = f.elements[n]; return el ? (el.value || '').trim() : ''; };
  function score() {
    const gaps = []; let s = 0;
    const ap = val('approved'); s += ap === 'yes' ? 3 : ap === 'pending' ? 1 : 0;
    if (ap !== 'yes') gaps.push('An approved talent budget (or a date when it will be approved)');
    const sg = val('signer'); s += sg === 'me' ? 2 : sg === 'boss' ? 1 : 0;
    if (sg === 'unsure') gaps.push('The name of the person who signs contracts for your school or organization');
    const dp = val('deposit'); s += dp === 'yes' ? 2 : dp === 'check' ? 1 : 0;
    if (dp !== 'yes') gaps.push('Confirmation you can pay a deposit when the contract is signed');
    const days = (new Date(val('date')) - new Date()) / 864e5;
    s += days >= 56 ? 2 : days >= 21 ? 1 : 0;
    if (days < 21) gaps.push('A date at least three weeks out (most artists need more lead time)');
    if (val('venue_ok') === 'yes') s += 1; else gaps.push('A confirmed venue');
    if (!FREE.test(val('email'))) s += 1;
    const bi = BUDGETS.indexOf(val('budget')); s += bi >= 1 ? 2 : 0;
    const tier = s >= 9 ? 'PRIORITY' : s >= 6 ? 'REVIEW' : 'NOT READY';
    return { s, tier, gaps };
  }

  function send(r) {
    const evt = f.event.options[f.event.selectedIndex]?.text || '';
    const lines = [
      `Screening: ${r.tier} (${r.s}/13)`, '',
      `Name: ${val('name')}`, `Role: ${val('role')}`, `Organization: ${val('org')}`, `Email: ${val('email')}`, `Phone: ${val('phone')}`, '',
      `Event: ${evt}`, `Date: ${val('date')}`, `City: ${val('city')}`, `Attendance: ${val('attend')}`, `Venue: ${val('venue') || 'n/a'} (confirmed: ${val('venue_ok')})`, '',
      `Talent budget: ${val('budget')}`, `Budget approved: ${val('approved')}`, `Contract signer: ${val('signer')}`, `Deposit ready: ${val('deposit')}`, '',
      `Artists in mind: ${val('artists') || 'n/a'}`, `Notes: ${val('msg') || 'n/a'}`];
    const subj = `[${r.tier}] Artist request: ${evt}, ${val('date')}, ${val('budget')}`;
    location.href = `mailto:${TO}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(lines.join('\n'))}`;
  }

  f.addEventListener('submit', ev => {
    ev.preventDefault();
    if (val('website')) return;
    if (!f.checkValidity()) { f.reportValidity(); return; }
    const r = score();
    if (r.tier !== 'NOT READY') {
      out.hidden = false;
      out.innerHTML = `<span class="eyebrow">Request ready</span><h3>Your email app is opening.</h3><p>Hit send and your request goes to the front of our list${r.tier === 'PRIORITY' ? '' : ' for review'}. If nothing opened, email <a href="mailto:${TO}">${TO}</a>.</p>`;
      send(r); return;
    }
    out.hidden = false;
    out.innerHTML = `<span class="eyebrow">Almost there</span><h3>A few things will get you real answers faster.</h3>
      <p>Artists and agents respond to firm offers. Before we can hold a date, we will need:</p><ul>${r.gaps.map(g => `<li>${g}</li>`).join('')}</ul>
      <p>Our guide on <a href="/guides/how-student-activities-boards-book-artists/">how student activities boards book artists</a> walks through approvals, contracts and deposits.</p>
      <div class="bbtns"><button type="button" class="ghost" data-edit>Update my answers</button><button type="button" class="ghost" data-anyway>Send it anyway</button></div>`;
    out.querySelector('[data-edit]').onclick = () => { out.hidden = true; f.scrollIntoView({ behavior: 'smooth' }); };
    out.querySelector('[data-anyway]').onclick = () => send(r);
    out.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
})();
