import { useEffect, useState } from 'react'
import { MAX_INTEREST, type Rules } from '../engine/engine'
import { HOUSE_RULES } from '../names'
import { Dialog } from './Dialogs'

/** The house rules on the setup screen and in the online lobby, where only the host can change them. */
export function HouseRules({ rules, onChange, disabled = false }: { rules: Rules; onChange: (r: Rules) => void; disabled?: boolean }) {
  const percent = rules.yearInterest
  const [draft, setDraft] = useState(String(percent || 10))
  // Follow the host's choice, without fighting someone who is halfway through typing.
  useEffect(() => { if (percent) setDraft(d => (Number(d) === percent ? d : String(percent))) }, [percent])
  const type = (text: string) => {
    setDraft(text)
    const n = Number(text)
    if (Number.isInteger(n) && n >= 1 && n <= MAX_INTEREST) onChange({ ...rules, yearInterest: n })
  }
  return (
    <fieldset className="rules" disabled={disabled}><legend>{HOUSE_RULES.title}</legend>
      <label><input type="checkbox" checked={percent > 0} onChange={e => onChange({ ...rules, yearInterest: e.target.checked ? Number(draft) || 10 : 0 })} />{HOUSE_RULES.yearInterest}</label>
      {percent > 0 && <label className="percent"><input type="number" aria-label="Yearly interest, percent" min={1} max={MAX_INTEREST} step={1} value={draft}
        onChange={e => type(e.target.value)} onBlur={() => setDraft(String(percent))} />% of what you owe</label>}
      <label><input type="checkbox" checked={rules.propertyFee} onChange={e => onChange({ ...rules, propertyFee: e.target.checked })} />{HOUSE_RULES.propertyFee}</label>
      <p className="hint">You owe $5,000 for every $4,000 the bank puts toward land, cattle or machines.</p>
    </fieldset>
  )
}

/** Mid-game, nothing changes until it is saved, so a half-typed number never reaches the table. */
export function HouseRulesDialog({ rules, onSave, onClose }: { rules: Rules; onSave?: (r: Rules) => void; onClose: () => void }) {
  const [next, setNext] = useState(rules)
  return (
    <Dialog title={HOUSE_RULES.title} onClose={onClose}>
      <HouseRules rules={onSave ? next : rules} onChange={setNext} disabled={!onSave} />
      <p className="hint">{onSave ? 'Agree on it with the table first. Debt you already have stays as it is, and the log shows the change to everyone.' : 'Only the host can change these.'}</p>
      {onSave && <button className="primary" disabled={next.yearInterest === rules.yearInterest && next.propertyFee === rules.propertyFee} onClick={() => { onSave(next); onClose() }}>Save changes</button>}
    </Dialog>
  )
}
