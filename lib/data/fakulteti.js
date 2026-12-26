// Kratki popis za naslovnicu. Opis, gradivo i pragovi dolaze samo s /api/prijemni/studiji.
export const FAKULTETI = [
  // ── KLASIČNI PRIJEMNI (vlastiti ispit) ─────────────────
  {
    id:"med", short:"MEF", name:"Medicinski fakultet", sym:"🩺", color:"#f87171",
    tip:"Klasični prijemni",
    predmeti:["Biologija","Kemija","Fizika"],
  },
  {
    id:"stom", short:"SFZG", name:"Stomatološki fakultet", sym:"🦷", color:"#2dd4bf",
    tip:"Test psihomotorike + znanje",
    predmeti:["Kemija","Biologija","Psihomotorika"],
  },
  {
    id:"fer", short:"FER", name:"Fak. elektrotehnike i računarstva", sym:"⚡", color:"#818cf8",
    tip:"Bodovanje mature (nema posebnog prijemnog)",
    predmeti:["Matematika A","Fizika"],
  },
  {
    id:"arh", short:"AFZ", name:"Arhitektonski fakultet", sym:"🏛", color:"#fb923c",
    tip:"Provjera prostornog mišljenja",
    predmeti:["Prostorno mišljenje","Matematika"],
  },
  {
    id:"kif", short:"KIF", name:"Kineziološki fakultet", sym:"🏃", color:"#3ecf6e",
    tip:"Motorički test + znanje",
    predmeti:["Motoričke sposobnosti","Tjelesna kultura"],
  },

  // ── BODOVANJE MATURE (bez posebnog prijemnog) ───────────
  {
    id:"pravo", short:"Pravni", name:"Pravni fakultet", sym:"⚖", color:"#e9b446",
    tip:"Bodovanje mature",
    predmeti:["Hrvatski","Matematika ili strani jezik","Izborni predmet"],
  },
  {
    id:"ekon", short:"EFZG", name:"Ekonomski fakultet", sym:"📈", color:"#c084fc",
    tip:"Bodovanje mature",
    predmeti:["Matematika","Hrvatski","Strani jezik"],
  },
  {
    id:"pmf", short:"PMF-Mat", name:"PMF — Matematika", sym:"∑", color:"#a78bfa",
    tip:"Bodovanje mature + razgovor",
    predmeti:["Matematika A","Fizika (preporučeno)"],
  },
  {
    id:"pmf-fi", short:"PMF-Fiz", name:"PMF — Fizika", sym:"⚛", color:"#fbbf24",
    tip:"Bodovanje mature",
    predmeti:["Fizika","Matematika A"],
  },
  {
    id:"fer-comp", short:"FESB", name:"FESB Split — Elektrotehnički", sym:"💡", color:"#60a5fa",
    tip:"Bodovanje mature",
    predmeti:["Matematika A","Fizika"],
  },
  {
    id:"grfo", short:"GF", name:"Građevinski fakultet", sym:"🏗", color:"#94a3b8",
    tip:"Bodovanje mature",
    predmeti:["Matematika A","Fizika (preporučeno)"],
  },
  {
    id:"fmf", short:"MedRi", name:"Medicinski fakultet Rijeka", sym:"🏥", color:"#fda4af",
    tip:"Klasični prijemni",
    predmeti:["Biologija","Kemija"],
  },
];