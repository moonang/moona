// @ts-nocheck
// Celebration themes ("like a Google Doodle for Moona"). Ported from the prototype (docs/prototype, CELEBS).
// Pure date logic: works on the server and in the browser. Every date is worked out each year;
// moon-sighted dates come from the Islamic (Umm al-Qura) calendar built into Node and browsers.
// Admin corrections (celebration_dates) and admin-made themes (custom_celebrations) are passed in.

/** The city being shown. Set by activeCelebration() before reading CELEBS (getters use it). */
const CUR = { cc: "NG", country: "Nigeria", city: "Lagos" };
const celebCC = () => CUR.cc;
const celebCountry = () => CUR.country;

const DAY = 864e5;
const dU = (y,m,d) => Date.UTC(y,m-1,d);
const dS = ms => new Date(ms).toISOString().slice(0,10);
function easterMs(y){ const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),dd=((h+l-7*m+114)%31)+1; return dU(y,mo,dd); }
// Orthodox (Coptic) Easter: Julian computus, +13 days to the Gregorian calendar (valid 1900–2099).
function orthodoxEasterMs(y){ const a=y%4,b=y%7,c=y%19,d=(19*c+15)%30,e=(2*a+4*b-d+34)%7,mo=Math.floor((d+e+114)/31),dd=((d+e+114)%31)+1; return dU(y,mo,dd) + 13*DAY; }
const nthWeekday = (y,m,wd,n) => { const f = dU(y,m,1), w0 = new Date(f).getUTCDay(); return f + (((wd-w0+7)%7) + (n-1)*7)*DAY; };   // wd: 0 Sun … 6 Sat
const nthSunday = (y,m,n) => { const f = dU(y,m,1), wd = new Date(f).getUTCDay(); return f + (((7-wd)%7) + (n-1)*7)*DAY; };
// Moon-sighted dates are worked out automatically every year from the Islamic (Umm al-Qura) calendar
// built into every phone and browser. Nigeria's sighting can differ by a day: an admin can override here
// (real app: celebration_dates table). No yearly data entry is needed.
const _hijriCache = {};
function hijriDates(y){
  if (_hijriCache[y]) return _hijriCache[y];
  const out = {};
  try {
    const f = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {timeZone:"UTC", day:"numeric", month:"numeric"});
    const hit = {};
    for (let t = dU(y,1,1); t < dU(y+1,1,1); t += DAY){
      const p = Object.fromEntries(f.formatToParts(new Date(t)).map(x => [x.type, x.value])), k = p.month + "/" + p.day;
      if (!hit[k]) hit[k] = t;
    }
    if (hit["9/1"]) out.ramadan = [dS(hit["9/1"]), dS((hit["10/1"] || hit["9/1"] + 29*DAY) - DAY)];
    if (hit["10/1"]) out.eidfitr = [dS(hit["10/1"]), dS(hit["10/1"] + 2*DAY)];
    if (hit["12/10"]) out.eidkabir = [dS(hit["12/10"]), dS(hit["12/10"] + 2*DAY)];
    if (hit["3/12"]) out.eidmaulud = [dS(hit["3/12"]), dS(hit["3/12"] + DAY)];
  } catch {}
  return (_hijriCache[y] = out);
}
function eidHi(){ const cc = celebCC(); return cc === "NG" ? "Eid Mubarak · Barka da Sallah" : cc === "EG" ? "Eid Mubarak · عيد مبارك" : ["KE","UG","TZ"].includes(cc) ? "Eid Mubarak · Idd Mubarak" : "Eid Mubarak"; }
const CELEBS = {
  newyou:     { name:"New Year, New You", emoji:"🗓️", hi:"New Year, New You", sub:()=>"Fresh year, fresh plans. Get the meetups, meetings and catch-ups in the diary.", cta:["Plan a New Year meetup","catchup","New Year meetup"], rings:["#FFC41F","#3BCEAC"], moons:["#FFFFFF","#FFFFFF"], strip:["#FFC41F","#3BCEAC","#6C1CFF"], bg:["#123B4A","#071820"], spark:"🗓️☕🤝🏾", rule:y=>[dU(y,1,2), dU(y,1,15)] },
  newyear:    { name:"New Year", emoji:"🎆", hi:"Happy New Year!", sub:y=>`Here's to ${y+1} and every gathering in it.`, cta:["Plan a New Year's Eve party","dinner","New Year's Eve party"], rings:["#FFC41F","#FF1F8E"], moons:["#FFFFFF","#FFC41F"], strip:["#FFC41F","#FF1F8E","#6C1CFF"], bg:["#2A1056","#12042A"], spark:"✨🎆🥂", rule:y=>[dU(y,12,31), dU(y+1,1,1)] },
  valentine:  { name:"Valentine's Day", emoji:"💘", hi:"Happy Valentine's Day", sub:()=>"Love is better shared. Plan the dinner, the picnic, the surprise.", cta:["Plan a Valentine's dinner","dinner","Valentine's dinner"], rings:["#FF3D7F","#FF3D7F"], moons:["#FFD1E1","#FFFFFF"], strip:["#FF3D7F","#FFD1E1"], bg:["#5A0F33","#2A0718"], spark:"💘🌹💌", rule:y=>[dU(y,2,13), dU(y,2,14)] },
  ramadan:    { name:"Ramadan", emoji:"🌙", hi:"Ramadan Kareem", sub:()=>"Wishing you a blessed month. Gather loved ones to break the fast.", cta:["Host an iftar","dinner","Iftar with family and friends"], rings:["#1F8A5B","#1F8A5B"], moons:["#FFD86B","#FFD86B"], strip:["#0E5C3D","#FFD86B"], bg:["#0E3B2A","#07140F"], spark:"🌙⭐🏮", calm:true, moon:"ramadan", provisional:true },
  mothers:    { cc:["NG"], name:"Mother's Day", emoji:"💐", hi:"Happy Mother's Day", sub:()=>"For every mum, aunty and mother figure. Treat her.", cta:["Plan a Mother's Day brunch","lunch","Mother's Day brunch"], rings:["#F28DB2","#C86BFA"], moons:["#FFE3EE","#FFFFFF"], strip:["#F28DB2","#C86BFA"], bg:["#4A1638","#1E0817"], spark:"💐🌷💗", rule:y=>{ const d = easterMs(y) - 21*DAY; return [d, d]; } },
  iwd:        { name:"International Women's Day", emoji:"💜", hi:"Happy International Women's Day", sub:()=>"Celebrating the women who make things happen.", cta:["Plan a women's brunch","lunch","International Women's Day brunch"], rings:["#7B2FBE","#2E9E5B"], moons:["#FFFFFF","#FFFFFF"], strip:["#7B2FBE","#FFFFFF","#2E9E5B"], bg:["#3A1260","#170726"], spark:"💜🌿✊", rule:y=>[dU(y,3,7), dU(y,3,8)] },
  eidfitr:    { prio:2, name:"Eid al-Fitr", emoji:"🌙", get hi(){ return eidHi(); }, sub:()=>"Wishing you and your family a joyful Eid.", get cta(){ return ["NG","GH"].includes(celebCC()) ? ["Host a Sallah lunch","lunch","Sallah lunch"] : ["Host an Eid lunch","lunch","Eid lunch"]; }, rings:["#1F8A5B","#FFD86B"], moons:["#FFD86B","#FFFFFF"], strip:["#1F8A5B","#FFD86B","#1F8A5B"], bg:["#0E3B2A","#07140F"], spark:"🌙✨🎉", moon:"eidfitr", provisional:true },
  easter:     { prio:2, xcc:["EG"], name:"Easter", emoji:"🌸", hi:"Happy Easter", sub:()=>"Wishing you a joyful Easter with the people you love.", cta:["Plan an Easter lunch","lunch","Easter Sunday lunch"], rings:["#F4B6D2","#A9D8B8"], moons:["#FFF3B0","#FFFFFF"], strip:["#F4B6D2","#FFF3B0","#A9D8B8"], bg:["#3F2D55","#1A1226"], spark:"🌸🥚🌿", rule:y=>{ const e = easterMs(y); return [e - DAY, e + DAY]; } },
  workers:    { name:"Workers' Day", emoji:"🛠️", hi:"Happy Workers' Day", sub:()=>`To everyone who keeps ${celebCountry()} working. Take the team out.`, cta:["Plan a team outing","teammeet","Workers' Day team outing"], rings:["#E85D2A","#FFC41F"], moons:["#FFFFFF","#FFFFFF"], strip:["#E85D2A","#FFC41F"], bg:["#4A1E0E","#1C0B05"], spark:"🛠️👷🏾‍♀️🎉", rule:y=>[dU(y,5,1), dU(y,5,1)] },
  eidkabir:   { prio:2, name:"Eid al-Adha", emoji:"🐏", get hi(){ return eidHi(); }, sub:()=>"Wishing you a blessed Eid al-Adha.", get cta(){ return ["NG","GH"].includes(celebCC()) ? ["Host a Sallah gathering","lunch","Sallah gathering"] : ["Host an Eid gathering","lunch","Eid gathering"]; }, rings:["#1F8A5B","#FFD86B"], moons:["#FFD86B","#FFFFFF"], strip:["#1F8A5B","#FFD86B","#1F8A5B"], bg:["#0E3B2A","#07140F"], spark:"🌙✨🐏", moon:"eidkabir", provisional:true },
  childrens:  { cc:["NG"], name:"Children's Day", emoji:"🎈", hi:"Happy Children's Day!", sub:()=>"For every Nigerian child. Plan something fun for the little ones.", cta:["Plan a kids' party","birthday","Children's Day party"], rings:["#FF5A5F","#2EB5FF"], moons:["#FFD23F","#3BCEAC"], strip:["#FF5A5F","#FFD23F","#3BCEAC","#2EB5FF","#7B61FF"], bg:["#1F2A6B","#0B1030"], spark:"🎈🧃🎠", rule:y=>[dU(y,5,26), dU(y,5,27)] },
  democracy:  { cc:["NG"], name:"Democracy Day", emoji:"🇳🇬", hi:"Happy Democracy Day", sub:()=>"Celebrating June 12. Gather your people.", cta:["Plan a get-together","catchup","Democracy Day get-together"], rings:["#008751","#008751"], moons:["#FFFFFF","#FFFFFF"], strip:["#008751","#FFFFFF","#008751"], bg:["#0B3D26","#04170E"], spark:"🇳🇬✨", rule:y=>[dU(y,6,12), dU(y,6,12)] },
  fathers:    { cc:["NG","GH","KE","UG","TZ"], name:"Father's Day", emoji:"👔", hi:"Happy Father's Day", sub:()=>"For every dad, uncle and father figure.", cta:["Plan a Father's Day lunch","lunch","Father's Day lunch"], rings:["#2F6FED","#1B3A8A"], moons:["#FFFFFF","#FFC41F"], strip:["#2F6FED","#1B3A8A"], bg:["#13255C","#070E24"], spark:"👔🍖🏆", rule:y=>{ const d = nthSunday(y,6,3); return [d, d]; } },
  eidmaulud:  { name:"Eid-el-Maulud", emoji:"🌙", hi:"Happy Eid-el-Maulud", sub:()=>"Wishing you peace and blessings.", cta:null, rings:["#1F8A5B","#1F8A5B"], moons:["#FFD86B","#FFFFFF"], strip:["#1F8A5B","#FFD86B"], bg:["#0E3B2A","#07140F"], spark:"🌙✨", calm:true, moon:"eidmaulud", provisional:true },
  independence:{ cc:["NG"], name:"Independence Day", emoji:"🇳🇬", hi:"Happy Independence Day, Nigeria!", sub:y=>`${y-1960} years of Naija. Green, white, and full of plans.`, cta:["Plan an Independence party","other","Independence Day party"], rings:["#008751","#008751"], moons:["#FFFFFF","#FFFFFF"], strip:["#008751","#FFFFFF","#008751"], bg:["#0B3D26","#04170E"], spark:"🇳🇬🎉💚", rule:y=>[dU(y,9,30), dU(y,10,1)] },
  mensday:    { name:"International Men's Day", emoji:"💙", hi:"Happy International Men's Day", sub:()=>"Celebrating the men who show up. Catch up with the guys.", cta:["Plan a catch-up","catchup","Boys' catch-up"], rings:["#2F6FED","#2F6FED"], moons:["#FFFFFF","#9CC3FF"], strip:["#2F6FED","#9CC3FF"], bg:["#13255C","#070E24"], spark:"💙🤝🏾", rule:y=>[dU(y,11,18), dU(y,11,19)] },
  detty:      { cc:["NG","GH"], name:"Detty December", emoji:"🪩", get hi(){ return `It's Detty December in ${CUR.city}`; }, sub:()=>celebCC() === "NG" ? "Concerts, owambes, homecomings, beach days and Christmas parties. Get your December event on Moona." : "Concerts, homecomings, beach days and Christmas parties. Get your December event on Moona.", cta:["List your December event","launch","December party"], rings:["#FFC41F","#FF1F8E"], moons:["#FFFFFF","#FFE9A8"], strip:["#FFC41F","#FF1F8E","#FFC41F","#6C1CFF"], bg:["#2B1A00","#0A0610"], spark:"", bold:"detty", rule:y=>[dU(y,12,1), dU(y,12,19)] },
  christmas:  { prio:2, name:"Christmas", emoji:"🎄", hi:"Merry Christmas!", sub:()=>"Wishing you a joyful Christmas. Get everyone round the table.", cta:["Plan a Christmas party","dinner","Christmas party"], rings:["#D62839","#1F8A5B"], moons:["#FFD86B","#FFFFFF"], strip:["#D62839","#FFFFFF","#1F8A5B"], bg:["#4A0E16","#14060A"], spark:"🎄🎁⭐", rule:y=>[dU(y,12,20), dU(y,12,26)] },

  // ── Mother's Day where it isn't Mothering Sunday ──
  mothersmay: { cc:["GH","KE","UG","TZ"], name:"Mother's Day", emoji:"💐", hi:"Happy Mother's Day", sub:()=>"For every mum, aunty and mother figure. Treat her.", cta:["Plan a Mother's Day brunch","lunch","Mother's Day brunch"], rings:["#F28DB2","#C86BFA"], moons:["#FFE3EE","#FFFFFF"], strip:["#F28DB2","#C86BFA"], bg:["#4A1638","#1E0817"], spark:"💐🌷💗", rule:y=>{ const d = nthSunday(y,5,2); return [d, d]; } },
  egmothers:  { cc:["EG"], name:"Mother's Day", emoji:"💐", hi:"Happy Mother's Day", sub:()=>"For every mum on the first day of spring. Treat her.", cta:["Plan a Mother's Day lunch","lunch","Mother's Day lunch"], rings:["#F28DB2","#C86BFA"], moons:["#FFE3EE","#FFFFFF"], strip:["#F28DB2","#C86BFA"], bg:["#4A1638","#1E0817"], spark:"💐🌷💗", rule:y=>[dU(y,3,21), dU(y,3,21)] },

  // ── Ghana (Public Holidays and Commemorative Days Act, as amended 2025) ──
  ghconstitution:{ cc:["GH"], calm:true, name:"Constitution Day", emoji:"🇬🇭", hi:"Constitution Day", sub:()=>"Marking Ghana's Fourth Republic constitution.", cta:null, rings:["#006B3F","#CE1126"], moons:["#FCD116","#FCD116"], strip:["#CE1126","#FCD116","#006B3F"], bg:["#08331F","#03140C"], spark:"🇬🇭", rule:y=>[dU(y,1,7), dU(y,1,7)] },
  ghindependence:{ cc:["GH"], name:"Independence Day", emoji:"🇬🇭", hi:"Happy Independence Day, Ghana!", sub:()=>"Red, gold, green and the Black Star. Gather your people.", cta:["Plan an Independence party","other","Independence Day party"], rings:["#CE1126","#006B3F"], moons:["#FCD116","#FCD116"], strip:["#CE1126","#FCD116","#006B3F"], bg:["#08331F","#03140C"], spark:"🇬🇭⭐🎉", rule:y=>[dU(y,3,5), dU(y,3,6)] },
  ghrepublic: { cc:["GH"], name:"Republic Day", emoji:"🇬🇭", hi:"Happy Republic Day", sub:()=>"Celebrating Ghana's republic. Gather your people.", cta:["Plan a get-together","catchup","Republic Day get-together"], rings:["#CE1126","#006B3F"], moons:["#FCD116","#FCD116"], strip:["#CE1126","#FCD116","#006B3F"], bg:["#08331F","#03140C"], spark:"🇬🇭✨", rule:y=>[dU(y,7,1), dU(y,7,1)] },
  ghfounders: { cc:["GH"], name:"Founder's Day", emoji:"🇬🇭", hi:"Happy Founder's Day", sub:()=>"Honouring Dr Kwame Nkrumah, born on 21 September.", cta:["Plan a get-together","catchup","Founder's Day get-together"], rings:["#CE1126","#006B3F"], moons:["#FCD116","#FCD116"], strip:["#CE1126","#FCD116","#006B3F"], bg:["#08331F","#03140C"], spark:"🇬🇭⭐", rule:y=>[dU(y,9,21), dU(y,9,21)] },
  ghfarmers:  { cc:["GH"], name:"Farmers' Day", emoji:"🌾", hi:"Happy Farmers' Day", sub:()=>"Celebrating the farmers and fishers who feed Ghana.", cta:["Plan a Farmers' Day lunch","lunch","Farmers' Day lunch"], rings:["#006B3F","#FCD116"], moons:["#FFFFFF","#FFFFFF"], strip:["#006B3F","#FCD116","#006B3F"], bg:["#1F3A12","#0A1606"], spark:"🌾🧺", rule:y=>{ const d = nthWeekday(y,12,5,1); return [d, d]; } },

  // ── Kenya ──
  kemadaraka: { cc:["KE"], name:"Madaraka Day", emoji:"🇰🇪", hi:"Happy Madaraka Day!", sub:()=>"Celebrating Kenya's self-rule. Gather your people.", cta:["Plan a get-together","catchup","Madaraka Day get-together"], rings:["#BB0000","#006600"], moons:["#FFFFFF","#FFFFFF"], strip:["#000000","#BB0000","#006600"], bg:["#0B2A0B","#040F04"], spark:"🇰🇪✨", rule:y=>[dU(y,6,1), dU(y,6,1)] },
  kemazingira:{ cc:["KE"], name:"Mazingira Day", emoji:"🌳", hi:"Happy Mazingira Day", sub:()=>"A day for the environment. Plant trees with your team or community.", cta:["Plan a tree-planting day","teammeet","Mazingira Day tree planting"], rings:["#2E8B3E","#2E8B3E"], moons:["#FFFFFF","#C9F2C2"], strip:["#2E8B3E","#9BD770","#2E8B3E"], bg:["#123A1A","#06160A"], spark:"🌳🌱", rule:y=>[dU(y,10,10), dU(y,10,10)] },
  kemashujaa: { cc:["KE"], name:"Mashujaa Day", emoji:"🇰🇪", hi:"Happy Mashujaa Day", sub:()=>"Honouring Kenya's heroes.", cta:["Plan a get-together","catchup","Mashujaa Day get-together"], rings:["#BB0000","#006600"], moons:["#FFFFFF","#FFFFFF"], strip:["#000000","#BB0000","#006600"], bg:["#0B2A0B","#040F04"], spark:"🇰🇪✨", rule:y=>[dU(y,10,20), dU(y,10,20)] },
  kejamhuri:  { cc:["KE"], name:"Jamhuri Day", emoji:"🇰🇪", hi:"Happy Jamhuri Day!", sub:()=>"Celebrating Kenya's independence and republic.", cta:["Plan a Jamhuri party","other","Jamhuri Day party"], rings:["#BB0000","#006600"], moons:["#FFFFFF","#FFFFFF"], strip:["#000000","#BB0000","#FFFFFF","#006600"], bg:["#0B2A0B","#040F04"], spark:"🇰🇪🎉", rule:y=>[dU(y,12,12), dU(y,12,12)] },

  // ── Uganda ──
  ugmartyrs:  { cc:["UG"], calm:true, name:"Uganda Martyrs' Day", emoji:"🕊️", hi:"Uganda Martyrs' Day", sub:()=>"Remembering the Uganda Martyrs.", cta:null, rings:["#FCDC04","#D90000"], moons:["#FFFFFF","#FFFFFF"], strip:["#000000","#FCDC04","#D90000"], bg:["#2A2410","#0F0D05"], spark:"🕊️", rule:y=>[dU(y,6,3), dU(y,6,3)] },
  ugheroes:   { cc:["UG"], calm:true, name:"National Heroes' Day", emoji:"🇺🇬", hi:"National Heroes' Day", sub:()=>"Honouring Uganda's heroes.", cta:null, rings:["#FCDC04","#D90000"], moons:["#FFFFFF","#FFFFFF"], strip:["#000000","#FCDC04","#D90000"], bg:["#2A2410","#0F0D05"], spark:"🇺🇬", rule:y=>[dU(y,6,9), dU(y,6,9)] },
  ugindependence:{ cc:["UG"], name:"Independence Day", emoji:"🇺🇬", hi:"Happy Independence Day, Uganda!", sub:()=>"Black, yellow and red. Gather your people.", cta:["Plan an Independence party","other","Independence Day party"], rings:["#FCDC04","#D90000"], moons:["#FFFFFF","#FFFFFF"], strip:["#000000","#FCDC04","#D90000"], bg:["#2A2410","#0F0D05"], spark:"🇺🇬🎉", rule:y=>[dU(y,10,8), dU(y,10,9)] },

  // ── Tanzania ──
  tzzanzibar: { cc:["TZ"], calm:true, name:"Zanzibar Revolution Day", emoji:"🇹🇿", hi:"Zanzibar Revolution Day", sub:()=>"A national holiday across Tanzania.", cta:null, rings:["#1EB53A","#00A3DD"], moons:["#FCD116","#FCD116"], strip:["#1EB53A","#FCD116","#000000","#00A3DD"], bg:["#0B2E26","#04120F"], spark:"🇹🇿", rule:y=>[dU(y,1,12), dU(y,1,12)] },
  tzkarume:   { cc:["TZ"], calm:true, name:"Karume Day", emoji:"🇹🇿", hi:"Karume Day", sub:()=>"Remembering Sheikh Abeid Amani Karume.", cta:null, rings:["#1EB53A","#00A3DD"], moons:["#FCD116","#FCD116"], strip:["#1EB53A","#FCD116","#000000","#00A3DD"], bg:["#0B2E26","#04120F"], spark:"🇹🇿", rule:y=>[dU(y,4,7), dU(y,4,7)] },
  tzunion:    { cc:["TZ"], name:"Union Day", emoji:"🇹🇿", hi:"Happy Union Day", sub:()=>"Celebrating the union of Tanganyika and Zanzibar.", cta:["Plan a get-together","catchup","Union Day get-together"], rings:["#1EB53A","#00A3DD"], moons:["#FCD116","#FCD116"], strip:["#1EB53A","#FCD116","#000000","#00A3DD"], bg:["#0B2E26","#04120F"], spark:"🇹🇿✨", rule:y=>[dU(y,4,26), dU(y,4,26)] },
  tzsabasaba: { cc:["TZ"], name:"Saba Saba", emoji:"🛍️", hi:"Happy Saba Saba", sub:()=>"Trade fair season in Dar es Salaam. Launching something? Put it on Moona.", cta:["List your launch","launch","Saba Saba launch"], rings:["#1EB53A","#FCD116"], moons:["#FFFFFF","#FFFFFF"], strip:["#1EB53A","#FCD116","#00A3DD"], bg:["#0B2E26","#04120F"], spark:"🛍️✨", rule:y=>[dU(y,7,7), dU(y,7,7)] },
  tznanenane: { cc:["TZ"], name:"Nane Nane", emoji:"🌾", hi:"Happy Nane Nane", sub:()=>"Farmers' Day. Celebrating the people who feed Tanzania.", cta:["Plan a get-together","catchup","Nane Nane get-together"], rings:["#1EB53A","#FCD116"], moons:["#FFFFFF","#FFFFFF"], strip:["#1EB53A","#FCD116","#1EB53A"], bg:["#1F3A12","#0A1606"], spark:"🌾🧺", rule:y=>[dU(y,8,8), dU(y,8,8)] },
  tznyerere:  { cc:["TZ"], calm:true, name:"Mwalimu Nyerere Day", emoji:"🇹🇿", hi:"Mwalimu Nyerere Day", sub:()=>"Remembering Mwalimu Julius Nyerere, father of the nation.", cta:null, rings:["#1EB53A","#00A3DD"], moons:["#FCD116","#FCD116"], strip:["#1EB53A","#FCD116","#000000","#00A3DD"], bg:["#0B2E26","#04120F"], spark:"🇹🇿", rule:y=>[dU(y,10,14), dU(y,10,14)] },
  tzuhuru:    { cc:["TZ"], name:"Independence Day", emoji:"🇹🇿", hi:"Happy Independence Day, Tanzania!", sub:()=>"Uhuru Day. Green, gold, black and blue. Gather your people.", cta:["Plan an Uhuru party","other","Independence Day party"], rings:["#1EB53A","#00A3DD"], moons:["#FCD116","#FCD116"], strip:["#1EB53A","#FCD116","#000000","#00A3DD"], bg:["#0B2E26","#04120F"], spark:"🇹🇿🎉", rule:y=>[dU(y,12,9), dU(y,12,9)] },

  // ── Egypt ──
  egxmas:     { prio:2, cc:["EG"], name:"Coptic Christmas", emoji:"🎄", hi:"Merry Christmas", sub:()=>"Wishing a joyful Christmas to everyone celebrating on 7 January.", cta:["Plan a Christmas dinner","dinner","Christmas dinner"], rings:["#D62839","#1F8A5B"], moons:["#FFD86B","#FFFFFF"], strip:["#D62839","#FFFFFF","#1F8A5B"], bg:["#3A0E14","#140508"], spark:"🎄✨", rule:y=>[dU(y,1,6), dU(y,1,7)] },
  egeaster:   { prio:2, cc:["EG"], name:"Easter", emoji:"🌸", hi:"Happy Easter", sub:()=>"Wishing you a joyful Easter with the people you love.", cta:["Plan an Easter lunch","lunch","Easter lunch"], rings:["#F4B6D2","#A9D8B8"], moons:["#FFF3B0","#FFFFFF"], strip:["#F4B6D2","#FFF3B0","#A9D8B8"], bg:["#3F2D55","#1A1226"], spark:"🌸🌿", rule:y=>{ const e = orthodoxEasterMs(y); return [e - DAY, e]; } },
  egshamnessim:{ cc:["EG"], name:"Sham el-Nessim", emoji:"🌼", hi:"Happy Sham el-Nessim", sub:()=>"Spring is here. Pack the picnic and gather your people.", cta:["Plan a spring picnic","lunch","Sham el-Nessim picnic"], rings:["#7CC6A4","#F7C948"], moons:["#FFFFFF","#FFF3B0"], strip:["#7CC6A4","#F7C948","#7CC6A4"], bg:["#163A2E","#081510"], spark:"🌼🧺", rule:y=>{ const d = orthodoxEasterMs(y) + DAY; return [d, d]; } },
  egsinai:    { cc:["EG"], calm:true, name:"Sinai Liberation Day", emoji:"🇪🇬", hi:"Sinai Liberation Day", sub:()=>"A national holiday in Egypt.", cta:null, rings:["#CE1126","#C09300"], moons:["#FFFFFF","#FFFFFF"], strip:["#CE1126","#FFFFFF","#000000"], bg:["#2A0B0E","#0F0405"], spark:"🇪🇬", rule:y=>[dU(y,4,25), dU(y,4,25)] },
  egrevolution:{ cc:["EG"], calm:true, name:"Revolution Day", emoji:"🇪🇬", hi:"Happy National Day, Egypt", sub:()=>"Revolution Day, 23 July.", cta:null, rings:["#CE1126","#C09300"], moons:["#FFFFFF","#FFFFFF"], strip:["#CE1126","#FFFFFF","#000000"], bg:["#2A0B0E","#0F0405"], spark:"🇪🇬", rule:y=>[dU(y,7,23), dU(y,7,23)] },
  egarmed:    { cc:["EG"], calm:true, name:"Armed Forces Day", emoji:"🇪🇬", hi:"Armed Forces Day", sub:()=>"A national holiday in Egypt.", cta:null, rings:["#CE1126","#C09300"], moons:["#FFFFFF","#FFFFFF"], strip:["#CE1126","#FFFFFF","#000000"], bg:["#2A0B0E","#0F0405"], spark:"🇪🇬", rule:y=>[dU(y,10,6), dU(y,10,6)] },
};

export type CelebOverride = { celebration: string; country: string; starts_on: string; ends_on: string; enabled?: boolean };
export type CustomCeleb = { id: string; name: string; emoji: string; greeting: string | null; message: string | null; colour_main: string; colour_two: string;
  button_kind: string | null; button_text: string | null; starts_on: string; ends_on: string; yearly: boolean; countries: string[] | null };
export type ActiveCeleb = { id: string; year: number; name: string; emoji: string; hi: string; sub: string; cta: [string, string, string] | null;
  rings: string[]; moons: string[]; strip: string[]; bg: string[]; spark: string; bold: string | null; calm: boolean; provisional: boolean; custom: boolean };

const HEX = /^#[0-9a-fA-F]{6}$/;
const shade = (hex, k) => "#" + [1,3,5].map(i => Math.round(parseInt(hex.slice(i,i+2),16) * k).toString(16).padStart(2,"0")).join("");
function customToCeleb(f: CustomCeleb){
  const c1 = HEX.test(f.colour_main) ? f.colour_main : "#FF1F8E", c2 = HEX.test(f.colour_two) ? f.colour_two : "#FFC41F";
  return { custom:true, cc: f.countries?.length ? f.countries : undefined, name:f.name, emoji:f.emoji || "🎉", hi:f.greeting || f.name, sub:() => f.message || "",
    cta: f.button_kind ? [f.button_text || `Plan a ${f.name} event`, f.button_kind, f.name] : null,
    rings:[c1, c2], moons:["#FFFFFF", c2], strip:[c1, c2], bg:[shade(c1,.45), shade(c1,.14)], spark:f.emoji || "🎉",
    s:f.starts_on, e:f.ends_on || f.starts_on, yearly:!!f.yearly };
}

const ymdLagos = (ts) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ts));

function windows(all, y, cc, overrides: CelebOverride[]){
  const out = [];
  for (const [id, c] of Object.entries(all)){
    if (c.cc && !c.cc.includes(cc)) continue;     // national days only show in that country
    if (c.xcc && c.xcc.includes(cc)) continue;    // e.g. Western Easter is replaced by Coptic Easter in Egypt
    // Admin corrections: a row for this country beats a row for all countries (country '').
    const ov = overrides.filter(o => o.celebration === id && +o.starts_on.slice(0,4) === y && (o.country === cc || o.country === ""))
      .sort((a, b) => (b.country ? 1 : 0) - (a.country ? 1 : 0))[0];
    if (ov){ if (ov.enabled !== false) out.push({ id, s:ov.starts_on, e:ov.ends_on, y, fixed:true }); continue; }
    if (c.custom){
      if (c.yearly){ const s = `${y}${c.s.slice(4)}`, e = c.e.slice(5) >= c.s.slice(5) ? `${y}${c.e.slice(4)}` : `${y+1}${c.e.slice(4)}`; out.push({ id, s, e, y, custom:true }); }
      else if (+c.s.slice(0,4) === y) out.push({ id, s:c.s, e:c.e, y, custom:true });
    }
    else if (c.moon){ const md = hijriDates(y)[c.moon]; if (md) out.push({ id, s:md[0], e:md[1], y }); }
    else { const [a,b] = c.rule(y); out.push({ id, s:dS(a), e:dS(b), y }); }
  }
  return out;
}

/** The theme showing today (Lagos date) for a city, or null. Pass `preview` (an id) to force one, for admins. */
export function activeCelebration(opts: { cc?: string; country?: string; city?: string; now?: number; overrides?: CelebOverride[]; custom?: CustomCeleb[]; preview?: string } = {}): ActiveCeleb | null {
  Object.assign(CUR, { cc: opts.cc || "NG", country: opts.country || "Nigeria", city: opts.city || "Lagos" });
  const all = { ...CELEBS };
  for (const f of opts.custom || []) all["custom-" + f.id] = customToCeleb(f);
  const overrides = opts.overrides || [];
  const t = ymdLagos(opts.now ?? Date.now()), y = +t.slice(0,4);
  const list = [...windows(all, y-1, CUR.cc, overrides), ...windows(all, y, CUR.cc, overrides)];
  let w;
  if (opts.preview && all[opts.preview]) w = list.find(x => x.id === opts.preview) || { id: opts.preview, y };
  else {
    const live = list.filter(x => x.s <= t && t <= x.e);
    live.sort((a,b) => ((a.custom?0:1) - (b.custom?0:1)) || ((all[b.id].prio || 0) - (all[a.id].prio || 0)) || ((Date.parse(a.e)-Date.parse(a.s)) - (Date.parse(b.e)-Date.parse(b.s))));
    w = live[0];
  }
  if (!w) return null;
  const c = all[w.id];
  return { id: w.id, year: w.y, name: c.name, emoji: c.emoji, hi: c.hi, sub: c.sub(w.y), cta: c.cta || null, rings: c.rings, moons: c.moons, strip: c.strip, bg: c.bg,
    spark: c.spark || "", bold: c.bold || null, calm: !!c.calm, provisional: !!c.provisional && !w.fixed, custom: !!c.custom };
}

/** Every theme in a year for a country, in date order (for an admin list). */
export function celebrationCalendar(y: number, cc = "NG", overrides: CelebOverride[] = [], custom: CustomCeleb[] = []){
  Object.assign(CUR, { cc });
  const all = { ...CELEBS }; for (const f of custom) all["custom-" + f.id] = customToCeleb(f);
  return windows(all, y, cc, overrides).sort((a, b) => a.s.localeCompare(b.s)).map(w => ({ ...w, name: all[w.id].name, emoji: all[w.id].emoji }));
}

/** CSS background for the strip under the header. */
export const stripCss = (strip: string[]) => `linear-gradient(90deg, ${strip.map((s,i,arr)=>`${s} ${Math.round(i/arr.length*100)}% ${Math.round((i+1)/arr.length*100)}%`).join(", ")})`;
