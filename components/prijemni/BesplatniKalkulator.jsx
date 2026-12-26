'use client'
import { useState } from 'react'
import { FORMULE } from '@/app/kalkulator/bodovanje'
import { imaPlan } from '@/lib/prijemni/pristup'
import { kljucKalkulatora } from '@/lib/prijemni/kljucevi'

const GUMB = { minHeight: 44, padding: '10px 18px', borderRadius: 11, border: 'none', background: 'var(--blue)', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'var(--fb)' }

/** Bez plana izračun vrijedi za jedan studij, isti kao na /kalkulator. Izbor je trajan pa traži potvrdu. */
export default function BesplatniKalkulator({ studij, proStatus, odabrani, onOdaberi, paywall, children }) {
  const [pita, setPita] = useState(false)
  const [salje, setSalje] = useState(false)
  const [greska, setGreska] = useState(null)
  const kljuc = kljucKalkulatora(studij.id)

  if (imaPlan(proStatus)) return children
  if (proStatus !== 'no-pro') return paywall
  // Bez potvrđene formule nema izračuna ni uz plan, pa ga ne prodajemo.
  if (!studij.kalk || (kljuc && odabrani === kljuc)) return children
  if (odabrani) {
    return (
      <>
        <p style={{fontSize:13,color:'var(--muted)',marginBottom:12}}>Besplatni izračun već je iskorišten za studij {odabrani.replace(/_([^_]*)$/, ', $1')}.</p>
        {paywall}
      </>
    )
  }
  // Kalkulator nudi besplatni izbor samo uz potvrđenu formulu.
  if (!kljuc || !Object.hasOwn(FORMULE, kljuc)) {
    return <p style={{fontSize:13,lineHeight:1.6,color:'var(--muted)'}}>Za ovaj studij nemamo potvrđen izračun, pa ga ne možeš odabrati kao besplatni. Tvoj izbor nije potrošen.</p>
  }
  if (!onOdaberi) return <p style={{fontSize:13,color:'var(--muted)'}}>Izračun će biti dostupan kad potvrdimo tvoj plan.</p>

  const potvrdi = async () => {
    setSalje(true)
    setGreska(null)
    try { await onOdaberi(kljuc) }
    catch (e) { setGreska(e.message) }
    finally { setSalje(false) }
  }
  return (
    <div style={{padding:'24px 20px',borderRadius:14,background:'var(--s1)',border:'1px solid var(--bdr)',textAlign:'center'}}>
      <p style={{fontSize:13,color:'var(--muted)',lineHeight:1.6,marginBottom:16}}>
        {pita
          ? <>Tvoj besplatni studij bit će <strong>{studij.naziv}, {studij.fak_short}</strong>. Izbor se poslije ne može promijeniti.</>
          : 'Prag i razliku možeš besplatno vidjeti za jedan studij. Ostali su uz Standard ili Pro.'}
      </p>
      {greska && <p role="alert" style={{fontSize:13,color:'#f87171',marginBottom:12}}>{greska}</p>}
      {pita ? (
        <div style={{display:'flex',gap:10,justifyContent:'center',flexWrap:'wrap'}}>
          <button type="button" disabled={salje} onClick={potvrdi} style={GUMB}>{salje ? 'Spremam…' : 'Potvrdi studij'}</button>
          <button type="button" disabled={salje} onClick={() => setPita(false)} style={{...GUMB, background:'transparent', color:'var(--text)', border:'1px solid var(--bdr)'}}>Odustani</button>
        </div>
      ) : (
        <button type="button" onClick={() => setPita(true)} style={GUMB}>Izračunaj besplatno za ovaj studij</button>
      )}
    </div>
  )
}
