'use client'
import { useState } from 'react'
import { imaPlan } from '@/lib/prijemni/pristup'
import { kljucKalkulatora } from '@/lib/prijemni/sluzbeno'
import { LS_BESPLATNI, besplatniStudij } from '@/lib/prijemni/besplatniStudij'

export default function BesplatniKalkulator({ studij, proStatus, paywall, children }) {
  const [odabrani, setOdabrani] = useState(besplatniStudij)
  const kljuc = kljucKalkulatora(studij.id)

  if (imaPlan(proStatus)) return children
  if (proStatus !== 'no-pro') return paywall
  // Bez potvrđene formule nema izračuna ni uz plan, pa ga ne prodajemo.
  if (!studij.kalk || (kljuc && odabrani === kljuc)) return children
  if (odabrani) {
    return (
      <>
        <p style={{fontSize:13,color:'var(--muted)',marginBottom:12}}>Besplatni izračun već je iskorišten za studij {odabrani.replace('_', ', ')}.</p>
        {paywall}
      </>
    )
  }
  return (
    <div style={{padding:'24px 20px',borderRadius:14,background:'var(--s1)',border:'1px solid var(--bdr)',textAlign:'center'}}>
      <p style={{fontSize:13,color:'var(--muted)',lineHeight:1.6,marginBottom:16}}>
        Prag i razliku možeš besplatno vidjeti za jedan studij. Ostali su uz Standard ili Pro.
      </p>
      <button type="button" onClick={() => {
        setOdabrani(kljuc)
        try { localStorage.setItem(LS_BESPLATNI, JSON.stringify(kljuc)) } catch {}
      }} style={{minHeight:44,padding:'10px 18px',borderRadius:11,border:'none',background:'var(--blue)',color:'#fff',fontSize:13,fontWeight:700,cursor:'pointer',fontFamily:'var(--fb)'}}>
        Izračunaj besplatno za ovaj studij
      </button>
    </div>
  )
}
