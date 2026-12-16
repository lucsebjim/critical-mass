// Ground assault menu pages: the daily Store (4 offers per player per day, each a gun at a tier
// from common to mythic; higher tiers are better) and the Guns loadout (which 4 owned guns you
// carry; only guns you own are listed). Plain-TS armory state only.
import { useEffect, useState } from 'react';
import {
  armory, buy, gunDef, gunPrice, gunStats, gunTier, GUNS, msUntilRefresh, ownsAtLeast, RARITIES, rarityChance, setSlot,
  SLOT_COUNT, todaysOffers, type BuyResult, type GunId, type Offer, type Rarity,
} from '../state/armory';
import { record as recordStat, setAtLeast } from '../state/achievements';

import { RARITY_COLOR } from '../game/theme/groundAssault';
import { ACCENT, MONO, MenuButton, Panel, resetBtn } from './menuKit';

function Credits() {
  return (
    <span style={{ fontFamily: MONO, fontSize: 24, color: '#ffd76a' }}>
      ◈ {armory.credits} <span style={{ fontSize: 16, color: '#b8a060' }}>CREDITS</span>
    </span>
  );
}

function RarityTag({ r }: { r: Rarity }) {
  return <span style={{ fontFamily: MONO, fontSize: 15, letterSpacing: 2, color: RARITY_COLOR[r] }}>{r.toUpperCase()}</span>;
}

function statLine(id: GunId, tier?: Rarity): string {
  const s = gunStats(id, tier);
  const rate = Math.round(1 / s.fireInterval);
  const dmg = Math.round(s.damage * s.pellets * 10) / 10;
  const tags = [s.pierce && !s.flame ? 'PIERCE' : '', s.splash ? 'BLAST' : '', s.flame ? 'FIRE' : '', s.silent ? 'SILENT' : '', s.spinUp ? 'SPIN-UP' : ''].filter(Boolean);
  return `DMG ${dmg} · ${rate}/s · MAG ${s.mag}${tags.map(t => ` · ${t}`).join('')}`;
}

function countdown(ms: number): string {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

// ── Daily store ─────────────────────────────────────────────────────────────

export function StorePage({ onBack }: { onBack: () => void }) {
  const [offers, setOffers] = useState<Offer[]>(() => todaysOffers());
  const [left, setLeft] = useState(() => msUntilRefresh());
  const [msg, setMsg] = useState<{ id: GunId; r: BuyResult } | null>(null);
  const [, bump] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      const ms = msUntilRefresh();
      setLeft(ms);
      if (ms > left) setOffers(todaysOffers()); // passed midnight: new stock
    }, 1000);
    return () => clearInterval(t);
  }, [left]);

  const onBuy = (o: Offer) => {
    const price = gunPrice(o.id, o.tier), r = buy(o);
    if (r === 'ok' || r === 'upgraded') {
      // t52: store achievements.
      recordStat('creditsSpent', price);
      setAtLeast('gunsOwned', armory.owned.length);
      if (o.tier === 'mythic') setAtLeast('mythic', 1);
    }
    setMsg({ id: o.id, r }); bump(n => n + 1);
  };

  return (
    <Panel title="Daily store" onBack={onBack}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 16 }}>
        <span style={{ fontSize: 20, color: '#9fb2c3' }}>Your own stock, new every day. Restocks in <span style={{ fontFamily: MONO, color: '#dde8f2' }}>{countdown(left)}</span></span>
        <Credits />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 14, marginBottom: 16 }}>
        {offers.map((o, i) => {
          const id = o.id, d = gunDef(id), col = RARITY_COLOR[o.tier];
          const owned = ownsAtLeast(o), upgrade = !owned && armory.owned.includes(id);
          const price = gunPrice(id, o.tier), poor = armory.credits < price;
          return (
            <button key={id} data-nav data-autofocus={i === 0 ? '' : undefined} onClick={() => onBuy(o)} className="cm-card"
              style={{
                ...resetBtn, textAlign: 'left', borderRadius: 10, padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: 6,
                background: `linear-gradient(180deg, ${col}22, rgba(8,14,22,0.94) 45%)`, border: `2px solid ${col}88`,
                opacity: owned ? 0.6 : 1,
              }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <RarityTag r={o.tier} />
                <span style={{ fontFamily: MONO, fontSize: 14, color: '#7f97ad' }}>{rarityChance(o.tier)}% roll</span>
              </div>
              <div style={{ fontSize: 26, fontWeight: 700, color: '#fff', lineHeight: 1.1 }}>{d.name}</div>
              <div style={{ fontSize: 17, color: '#9fb2c3', minHeight: 44 }}>{d.desc}</div>
              <div style={{ fontFamily: MONO, fontSize: 13, color: '#7f97ad' }}>{statLine(id, o.tier)}</div>
              <div style={{ marginTop: 6, fontFamily: MONO, fontSize: 22, color: owned ? '#5cf0a0' : poor ? '#ff7a6a' : '#ffd76a' }}>
                {owned ? 'OWNED' : upgrade ? `UPGRADE ◈ ${price}` : `◈ ${price}`}
              </div>
            </button>
          );
        })}
      </div>
      <div style={{ minHeight: 30, fontSize: 20, color: msg?.r === 'ok' ? '#5cf0a0' : '#ffb06a', marginBottom: 12 }}>
        {msg && (msg.r === 'ok' ? `Bought ${gunDef(msg.id).name}. Find it under Guns.`
          : msg.r === 'upgraded' ? `${gunDef(msg.id).name} upgraded to ${gunTier(msg.id)}.`
          : msg.r === 'owned' ? `You already own ${gunDef(msg.id).name} at this tier or better.`
          : msg.r === 'poor' ? `Not enough credits. Earn them in Endless mode (Select level).` : 'That gun is no longer on offer.')}
      </div>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
        <MenuButton onClick={onBack} style={{ width: 240 }}>Back</MenuButton>
        <span style={{ fontSize: 17, color: '#6f879c' }}>
          Higher tiers hit harder, fire faster, reload faster and hold more. Chances: {RARITIES.map(r => `${r} ${rarityChance(r)}%`).join(' · ')}
        </span>
      </div>
    </Panel>
  );
}

// ── Guns loadout ────────────────────────────────────────────────────────────

export function GunsPage({ onBack, onStore }: { onBack: () => void; onStore: () => void }) {
  const [active, setActive] = useState(0);
  const [, bump] = useState(0);
  const place = (id: GunId | null) => { setSlot(active, id); bump(n => n + 1); };

  return (
    <Panel title="Guns" onBack={onBack}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 }}>
        <span style={{ fontSize: 20, color: '#9fb2c3' }}>Pick a slot, then a gun. In the ground assault hold H to switch.</span>
        <Credits />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${SLOT_COUNT}, 1fr)`, gap: 12, marginBottom: 18 }}>
        {armory.slots.map((id, i) => {
          const on = i === active, d = id ? gunDef(id) : null, col = id ? RARITY_COLOR[gunTier(id)] : '#4a5c70';
          return (
            <button key={i} data-nav data-autofocus={i === 0 ? '' : undefined} onClick={() => setActive(i)} style={{
              ...resetBtn, textAlign: 'left', borderRadius: 10, padding: '10px 14px',
              background: on ? 'rgba(136,204,255,0.12)' : 'rgba(8,14,22,0.92)',
              border: `2px solid ${on ? ACCENT : `${col}66`}`,
            }}>
              <div style={{ fontFamily: MONO, fontSize: 14, color: '#7f97ad' }}>SLOT {i + 1}</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: d ? '#fff' : '#6f879c' }}>{d ? d.name : 'Empty'}</div>
              {id && <RarityTag r={gunTier(id)} />}
            </button>
          );
        })}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 18, maxHeight: 330, overflowY: 'auto', paddingRight: 6 }}>
        {/* Only guns you own; new ones come from the daily store. */}
        {GUNS.filter(g => armory.owned.includes(g.id)).map(g => {
          const here = armory.slots[active] === g.id, tier = gunTier(g.id);
          const col = RARITY_COLOR[tier];
          return (
            <button key={g.id} data-nav onClick={() => place(here ? null : g.id)} style={{
              ...resetBtn, textAlign: 'left', borderRadius: 8, padding: '8px 12px',
              background: here ? `${col}22` : 'rgba(8,14,22,0.9)', border: `2px solid ${here ? col : `${col}55`}`,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: 20, fontWeight: 700, color: '#fff' }}>{g.name}</span>
                <RarityTag r={tier} />
              </div>
              <div style={{ fontFamily: MONO, fontSize: 12, color: '#7f97ad', marginTop: 2 }}>
                {here ? 'IN THIS SLOT · CLICK TO REMOVE' : statLine(g.id)}
              </div>
            </button>
          );
        })}
      </div>
      {armory.owned.length === 1 && (
        <div style={{ fontSize: 18, color: '#9fb2c3', marginTop: -6, marginBottom: 14 }}>More guns show up in the daily store.</div>
      )}
      <div style={{ display: 'flex', gap: 14 }}>
        <MenuButton onClick={onBack} style={{ width: 240 }}>Back</MenuButton>
        <MenuButton onClick={onStore} style={{ width: 300 }}>Daily store</MenuButton>
      </div>
    </Panel>
  );
}
