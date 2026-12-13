import {
  buildNumericDistractors,
  fmtDec,
  fmtInt,
  makeMcq,
  pick,
  randInt,
} from './pack-helpers.mjs';

/* ============================================================================
 * 1. STAN TBI - Bahasa Inggris Kedinasan (Target 5.000 -> ~4.978 generated)
 * ============================================================================ */
const SINGULAR_SUBJS = [
  'The regional fiscal report', 'The ministry audit committee', 'Every newly appointed civil servant',
  'The revised customs tariff schedule', 'Each provincial treasury office', 'The annual budget proposal',
  'A comprehensive tax compliance review', 'Neither the procurement director nor the treasurer',
  'The digital disbursement mechanism', 'The number of verified grant applications',
  'The treasury reconciliation statement', 'Every customs inspection team',
  'The newly enacted public procurement decree', 'A detailed quarterly revenue forecast',
];

const PLURAL_SUBJS = [
  'Several regional treasury offices', 'The newly updated fiscal directives',
  'A number of experienced auditors', 'Both the procurement board and the inspectors',
  'The quarterly disbursement ledgers', 'Many provincial public hospitals',
  'Neither the analyst nor the senior supervisors', 'Various infrastructure grants',
  'All certified tax examiners', 'A growing number of municipal agencies',
  'Both customs officers and port supervisors', 'The consolidated provincial accounts',
];

const INTERVENING_PHRASES = [
  'along with the regional branch heads', 'together with the latest inspection appendices',
  'accompanied by the external compliance memos', 'including the revised supplementary clauses',
  'in addition to the earlier procurement schedules', 'as well as the quarterly statistical briefs',
  'besides the newly signed regulatory annexes', 'alongside the provincial coordination summaries',
  'coupled with the revised expenditure guidelines', 'supported by the internal audit documentation',
];

const TBI_PERIODS = [
  'during the first fiscal quarter', 'during the second fiscal quarter', 'during the mid-year audit cycle',
  'before the third-quarter evaluation', 'ahead of the annual budget closing', 'within the eastern regional division',
  'across the metropolitan customs zone', 'at the central treasury secretariat', 'throughout the current budgetary term',
  'for the upcoming fiscal year',
];

const SVA_VERB_PAIRS = [
  ['requires immediate verification', 'require immediate verification', 'from the central inspectorate', 'Singular subject takes -s verb (requires); plural takes base verb (require).'],
  ['has already undergone scrutiny', 'have already undergone scrutiny', 'by the audit division', 'Use "has" with singular subject and "have" with plural subject.'],
  ['remains strictly confidential', 'remain strictly confidential', 'prior to official release', 'Intervening prepositional phrases do not alter the head subject agreement.'],
  ['determines the final allocation', 'determine the final allocation', 'across provincial districts', 'Focus strictly on the true grammatical head noun before "along with/together with".'],
  ['is subject to annual review', 'are subject to annual review', 'under ministerial decree', 'Match "is" to singular head subjects or "The number of...", and "are" to plural/"A number of...".'],
  ['provides essential benchmarks', 'provide essential benchmarks', 'for performance budgeting', 'Check singular -s ending versus plural bare form on main present verbs.'],
  ['was forwarded promptly', 'were forwarded promptly', 'to the parliamentary budget desk', 'Choose singular "was" vs plural "were" strictly from the head noun.'],
  ['continues to guide reforms', 'continue to guide reforms', 'in public financial management', 'Subject-verb number remains unaffected by phrases following "including" or "besides".'],
];

const CONDITIONAL_CLAUSES = [
  ['submitted the customs manifest earlier', 'would have cleared the port inspection on schedule', 'Type 3 counterfactual past conditional: Had + S + V3, S + would have + V3.'],
  ['verified the vendor tax certificates thoroughly', 'would have prevented the disbursement delay', 'Inversion of Conditional Type 3 omits "if" and fronts "Had".'],
  ['monitored the regional cash balances closely', 'could have avoided the liquidity bottleneck', 'Modal "could have + V3" pairs naturally with past perfect inversion "Had S V3".'],
  ['reconciled the payroll ledger before Friday', 'might have completed the audit ahead of time', 'Check perfect tense markers in both main clause and inverted if-clause.'],
  ['adopted the encrypted reporting portal sooner', 'would have minimized manual entry errors', 'Type 3 regrets an unreal past event using Had + S + V3 ... would have + V3.'],
  ['cross-checked the procurement ceiling properly', 'would not have triggered an audit finding', 'Negative counterfactual result uses "would not have + V3".'],
  ['documented the grant disbursement receipts earlier', 'would have passed the compliance audit smoothly', 'Pair Had + S + V3 with would have + past participle.'],
  ['calibrated the excise tariff calculation properly', 'could have prevented the valuation dispute', 'Inverted conditional requires past perfect auxiliary "Had" at clause start.'],
  ['inspected the bonded warehouse inventory regularly', 'might have detected the discrepancy much sooner', 'Look for matching unreal past modal consequences with "have + V3".'],
  ['reviewed the bond issuance prospectus carefully', 'would have lowered borrowing costs noticeably', 'Avoid mixing future "will" inside past unreal Type 3 conditional clauses.'],
];

const SUBJUNCTIVE_TRIGGERS = [
  'The Ministry of Finance strongly recommended', 'The audit panel strictly insisted',
  'The senior supervisor formally proposed', 'The regulatory board unanimously urged',
  'The director general officially requested', 'The compliance officer firmly demanded',
  'The parliamentary committee formally advised', 'The treasury inspectorate explicitly ordered',
  'The ethics commission unanimously recommended', 'The procurement council strictly stipulated',
];

const SUBJUNCTIVE_ACTIONS = [
  ['every regional treasurer', 'submit', 'submits', 'submitted', 'to submit', 'submitting', 'the reconciled report on Monday'],
  ['the procurement unit', 'verify', 'verifies', 'verified', 'to verify', 'verifying', 'all domestic component certificates'],
  ['each customs officer', 'inspect', 'inspects', 'inspected', 'to inspect', 'inspecting', 'the inbound manifest thoroughly'],
  ['the district clinic', 'maintain', 'maintains', 'maintained', 'to maintain', 'maintaining', 'strict cold-chain vaccine logs'],
  ['the IT administrator', 'encrypt', 'encrypts', 'encrypted', 'to encrypt', 'encrypting', 'every citizen service database'],
  ['the tax compliance desk', 'audit', 'audits', 'audited', 'to audit', 'auditing', 'the high-risk corporate filings'],
  ['every grant recipient', 'provide', 'provides', 'provided', 'to provide', 'providing', 'original bank disbursement receipts'],
  ['the archive coordinator', 'preserve', 'preserves', 'preserved', 'to preserve', 'preserving', 'all permanent statutory records'],
  ['each provincial bureau', 'disclose', 'discloses', 'disclosed', 'to disclose', 'disclosing', 'quarterly vendor contracts publicly'],
  ['the budget director', 'allocate', 'allocates', 'allocated', 'to allocate', 'allocating', 'emergency reserves transparently'],
];

const VOCAB_PAIRS = [
  ['stringent', 'strict and demanding compliance', 'lenient', 'ambiguous', 'obsolete', 'temporary'],
  ['disburse', 'pay out funds from a treasury account', 'withhold', 'accumulate', 'postpone', 'borrow'],
  ['scrutinize', 'examine closely and critically', 'overlook', 'endorse', 'conceal', 'neglect'],
  ['prudent', 'acting with careful financial foresight', 'reckless', 'arbitrary', 'extravagant', 'hasty'],
  ['mitigate', 'make less severe or serious', 'aggravate', 'provoke', 'double', 'ignore'],
  ['mandatory', 'required by law or regulation', 'optional', 'discretionary', 'trivial', 'informal'],
  ['feasible', 'possible and practical to carry out', 'unattainable', 'futile', 'absurd', 'impossible'],
  ['lucid', 'expressed clearly and easy to understand', 'obscure', 'convoluted', 'vague', 'cryptic'],
  ['tangible', 'capable of being perceived or quantified concretely', 'elusive', 'illusory', 'abstract', 'unverified'],
  ['redundant', 'superfluous or needlessly duplicated', 'indispensable', 'concise', 'scarce', 'vital'],
  ['provisional', 'arranged for the present and possibly later revised', 'permanent', 'immutable', 'final', 'absolute'],
  ['expedite', 'accelerate the completion of a process', 'impede', 'stall', 'prolong', 'obstruct'],
];

function genStanTbi(collector, rng) {
  const mode = randInt(rng, 0, 4);
  const period = pick(rng, TBI_PERIODS);

  if (mode === 0) {
    const isSingular = rng() > 0.45;
    const subj = isSingular ? pick(rng, SINGULAR_SUBJS) : pick(rng, PLURAL_SUBJS);
    const inter = pick(rng, INTERVENING_PHRASES);
    const [vSing, vPlur, tail, note] = pick(rng, SVA_VERB_PAIRS);
    const correct = isSingular ? vSing : vPlur;
    const wrongSVA = isSingular ? vPlur : vSing;
    const baseVerb = vPlur.split(' ')[0];
    return makeMcq({
      id: collector.nextId('stan-tbi-gen'),
      kategori: 'TIU',
      moduleSlug: 'stan-tbi',
      subkategori: 'Structure: Subject-Verb Agreement',
      pertanyaan: `Choose the grammatically correct verb form (${period}):\n"${subj}, ${inter}, ______ ${tail} ${period}."`,
      correct,
      distractors: [
        wrongSVA,
        `were ${baseVerb}ing ${vPlur.split(' ').slice(1).join(' ')}`,
        `been ${vPlur}`,
        `to ${vPlur}`,
      ],
      intiSoal: 'Menentukan kesesuaian Subject-Verb Agreement (SVA) dengan mengabaikan frasa sisipan preposisional.',
      caraPahami: `Subjek inti adalah "${subj}" (${isSingular ? 'tunggal' : 'jamak'}); frasa sisipan "${inter}" tidak memengaruhi bentuk verba utama. ${note}`,
      tips: 'Coret frasa di antara dua koma (along with, together with, as well as, including) agar subjek aslinya terlihat jelas!',
      rng,
    });
  }

  if (mode === 1) {
    const [ifPart, mainPart, note] = pick(rng, CONDITIONAL_CLAUSES);
    const actor = pick(rng, [
      'the regional directorate', 'the customs task force', 'the budget analyst team',
      'the procurement board', 'the treasury division', 'the internal auditor',
      'the district inspectorate', 'the financial controller', 'the compliance unit', 'the excise team',
    ]);
    if (rng() > 0.5) {
      return makeMcq({
        id: collector.nextId('stan-tbi-gen'),
        kategori: 'TIU',
        moduleSlug: 'stan-tbi',
        subkategori: 'Structure: Conditionals & Inversion',
        pertanyaan: `Complete the formal inverted conditional sentence (${period}):\n"______ ${ifPart} ${period}, ${actor} ${mainPart}."`,
        correct: `Had ${actor}`,
        distractors: [
          `If ${actor} would have`,
          `Did ${actor}`,
          `Were ${actor} have`,
          `Has ${actor}`,
        ],
        intiSoal: 'Struktur inversi pengandaian Tipe 3 (Unreal Past Conditional) tanpa kata "if".',
        caraPahami: `Klausa utama menggunakan counterfactual past ("${mainPart}"), sehingga anak kalimat syarat lampau memakai inversi "Had + Subject + V3". ${note}`,
        tips: 'Jika klausa hasil berpola "would/could/might have + V3", syarat tanpa "if" WAJIB diawali "Had + Subjek + V3"!',
        rng,
      });
    }
    return makeMcq({
      id: collector.nextId('stan-tbi-gen'),
      kategori: 'TIU',
      moduleSlug: 'stan-tbi',
      subkategori: 'Structure: Conditionals & Inversion',
      pertanyaan: `Select the accurate consequence clause (${period}):\n"Had ${actor} ${ifPart} ${period}, the unit ______."`,
      correct: mainPart,
      distractors: [
        mainPart.replace('would have', 'will have').replace('could have', 'can have').replace('might have', 'may'),
        mainPart.replace('have ', ''),
        mainPart.replace('would not have', 'did not').replace('would have', 'has'),
        `${mainPart.split(' ')[0]} be ${ifPart.split(' ')[0]}`,
      ],
      intiSoal: 'Melengkapi klausa hasil yang konsisten untuk kalimat inversi Conditional Type 3.',
      caraPahami: `"Had + Subject + V3" menandakan pengandaian lampau tak terpenuhi (Type 3), berpasangan dengan modal lampau sempurna (would/could/might + have + V3). ${note}`,
      tips: 'Cocokkan selalu "Had + S + V3" dengan pasangan "would/could/might + have + V3"!',
      rng,
    });
  }

  if (mode === 2) {
    const trig = pick(rng, SUBJUNCTIVE_TRIGGERS);
    const [subj, bare, sForm, edForm, infForm, ingForm, tail] = pick(rng, SUBJUNCTIVE_ACTIONS);
    const dept = pick(rng, ['division A', 'division B', 'unit I', 'unit II', 'the central office', 'every sub-directorate']);
    return makeMcq({
      id: collector.nextId('stan-tbi-gen'),
      kategori: 'TIU',
      moduleSlug: 'stan-tbi',
      subkategori: 'Structure: Subjunctive & Causative',
      pertanyaan: `Choose the correct verb form for the mandative subjunctive in ${dept}:\n"${trig} that ${subj} ______ ${tail} ${period}."`,
      correct: bare,
      distractors: [sForm, edForm, infForm, ingForm],
      intiSoal: 'Pemakaian bare infinitive dalam struktur Mandative Subjunctive (recommend/insist/propose that + S + V1 polos).',
      caraPahami: `Setelah verba urgensi/rekomendasi ("${trig}") diikuti "that", klausa wajib memakai kata kerja bentuk dasar polos tanpa -s/-ed/-ing ("${bare}"), bukan "${sForm}" maupun "${infForm}".`,
      tips: 'Verba recommend/insist/suggest/essential + that + Subject selalu mengambil V1 murni (be / bare infinitive)!',
      rng,
    });
  }

  if (mode === 3) {
    const verbs = [
      ['implementing', 'implemented', 'the fiscal transparency decree', 'reduced procurement complaints significantly', false],
      ['auditing', 'audited', 'the district budget files', 'passed compliance checks seamlessly', false],
      ['modernizing', 'modernized', 'the digital tax portal', 'shortened queue times by half', true],
      ['evaluating', 'evaluated', 'the infrastructure bids', 'earned clear domestic preference scores', false],
      ['establishing', 'established', 'cross-unit safeguards', 'prevented unauthorized records access', false],
      ['revising', 'revised', 'the customs tariff circular', 'took immediate regulatory effect', false],
      ['allocating', 'allocated', 'emergency relief reserves', 'reached high-risk villages faster', false],
      ['training', 'trained', 'frontline treasury staff', 'processed daily reconciliations faster', false],
      ['enforcing', 'enforced', 'automated reconciliation workflows', 'eliminated duplicate voucher entries', true],
      ['verifying', 'verified', 'monthly disbursement ledgers', 'gained unconditional external audit approval', false],
    ];
    const [vIng, vEd, , outcome, isThrough] = pick(rng, verbs);
    const instTag = pick(rng, [
      'in the central ministry', 'across eastern provinces', 'across western provinces',
      'at regional treasury offices', 'in the municipal hospital', 'throughout customs ports',
      'within regional tax bureaus', 'under public budget supervision',
    ]);
    const prefixWord = isThrough ? 'Through' : pick(rng, ['After being', 'Once carefully', 'When formally', 'Carefully']);
    const ans = isThrough ? vIng : vEd;
    const wrongV = isThrough ? vEd : vIng;
    return makeMcq({
      id: collector.nextId('stan-tbi-gen'),
      kategori: 'TIU',
      moduleSlug: 'stan-tbi',
      subkategori: 'Structure: Participle Clauses & Tenses',
      pertanyaan: `Select the right participle/verb form (${period}, ${instTag}):\n"${prefixWord} ______ properly ${instTag}, the system ${outcome}."`,
      correct: ans,
      distractors: [
        wrongV,
        `to ${vEd.replace(/ed$/, '')}`,
        `be ${vIng}`,
        `have ${vEd}`,
      ],
      intiSoal: 'Membedakan makna aktif (V-ing) dan pasif (V3) pada Reduced Participle Clause serta frasa preposisional.',
      caraPahami: isThrough
        ? `Setelah preposisi "Through" diikuti objek gerund aktif "${vIng}".`
        : `Subjek klausa utama ("the system") dikenai tindakan (makna pasif), sehingga reduced clause wajib memakai past participle "${vEd}".`,
      tips: 'Uji siapa subjek klausa utama: bila subjeknya MELAKUKAN aksi -> V-ing; bila DIKENAI aksi -> V3 (Past Participle)!',
      rng,
    });
  }

  // Mode 4: Academic Vocabulary & Context Meaning
  const [word, def, d1, d2, d3, d4] = pick(rng, VOCAB_PAIRS);
  const frameCtx = pick(rng, [
    'in an official policy memo on fiscal audits',
    'inside the annual public procurement manual',
    'within the customs compliance circular',
    'in a parliamentary budget oversight briefing',
    'during the ministerial governance seminar',
    'in the regional civil service reform report',
  ]);
  const actor = pick(rng, ['The ministry', 'The inspectorate', 'The treasury board', 'The auditor general', 'The compliance committee', 'The planning office']);
  return makeMcq({
    id: collector.nextId('stan-tbi-gen'),
    kategori: 'TIU',
    moduleSlug: 'stan-tbi',
    subkategori: 'Vocabulary & Reading Meaning STAN',
    pertanyaan: `${frameCtx[0].toUpperCase() + frameCtx.slice(1)} (${period}), "${actor} adopted a ${word} approach." The word "${word}" is closest in meaning to …`,
    correct: def,
    distractors: [d1, d2, d3, d4],
    intiSoal: 'Memahami makna kosakata formal dan akademik bahasa Inggris dalam wacana keuangan/kebijakan publik.',
    caraPahami: `Dalam konteks tata kelola publik formal, kata "${word}" berarti "${def}", sedangkan pilihan pengecoh berlawanan makna atau keluar konteks.`,
    tips: 'Uji petunjuk konteks kalimat positif vs negatif serta akar morfem Latin/Yunani pada kosakata STAN!',
    rng,
  });
}

/* ============================================================================
 * 2. SKB KOMPUTER & SPBE (Target 5.000 -> ~4.978 generated)
 * ============================================================================ */
function genSkbKomputer(collector, rng) {
  const mode = randInt(rng, 0, 3);

  if (mode === 0) {
    // Subnetting CIDR & Usable Hosts + Broadcast/Network exact math
    const prefix = randInt(rng, 21, 30);
    const hostBits = 32 - prefix;
    const blockSize = 1 << (prefix >= 24 ? hostBits : hostBits - 8);
    const totalIp = 1 << hostBits;
    const usable = totalIp - 2;
    const o1 = pick(rng, [10, 172, 192]);
    const o2 = o1 === 10 ? randInt(rng, 10, 250) : o1 === 172 ? randInt(rng, 16, 31) : 168;
    const o3 = prefix >= 24 ? randInt(rng, 1, 250) : randInt(rng, 0, 15) * 16;
    const o4 = prefix >= 24 ? randInt(rng, 1, 250) : randInt(rng, 1, 254);

    if (prefix >= 24) {
      const net4 = Math.floor(o4 / blockSize) * blockSize;
      const bcast4 = net4 + blockSize - 1;
      const ipStr = `${o1}.${o2}.${o3}.${o4}/${prefix}`;
      if (rng() > 0.45) {
        return makeMcq({
          id: collector.nextId('skb-komp-gen'),
          kategori: 'TIU',
          moduleSlug: 'skb-komputer',
          subkategori: 'Jaringan & Subnetting CIDR',
          pertanyaan: `Sebuah segmen server SPBE dialokasikan IP subnet ${ipStr}. Berapakah Alamat Network dan Alamat Broadcast untuk subnet tersebut?`,
          correct: `Network ${o1}.${o2}.${o3}.${net4} dan Broadcast ${o1}.${o2}.${o3}.${bcast4}`,
          distractors: [
            `Network ${o1}.${o2}.${o3}.${net4 + 1} dan Broadcast ${o1}.${o2}.${o3}.${bcast4}`,
            `Network ${o1}.${o2}.${o3}.${net4} dan Broadcast ${o1}.${o2}.${o3}.${Math.min(255, bcast4 + 1)}`,
            `Network ${o1}.${o2}.${o3}.0 dan Broadcast ${o1}.${o2}.${o3}.255`,
            `Network ${o1}.${o2}.${o3}.${Math.max(0, net4 - 1)} dan Broadcast ${o1}.${o2}.${o3}.${bcast4 - 1}`,
          ],
          intiSoal: 'Menghitung Network ID dan Broadcast Address IPv4 pada notasi CIDR.',
          caraPahami: `Pada /${prefix}, ukuran blok oktet ke-4 adalah 2^(${32 - prefix}) = ${blockSize}. Kelipatan ${blockSize} terdekat di bawah ${o4} adalah ${net4} (Network), dan Broadcast = ${net4} + ${blockSize} − 1 = ${bcast4}.`,
          tips: 'Cari ukuran blok 2^(32-prefix), temukan kelipatan blok <= oktet terkait sebagai Network, dan kurangi 1 dari blok berikutnya untuk Broadcast!',
          rng,
        });
      }
      return makeMcq({
        id: collector.nextId('skb-komp-gen'),
        kategori: 'TIU',
        moduleSlug: 'skb-komputer',
        subkategori: 'Jaringan & Subnetting CIDR',
        pertanyaan: `Administrator jaringan instansi memetakan subnet ${ipStr}. Berapakah jumlah maksimal host IP valid (usable host) yang dapat diberikan kepada perangkat klien dalam segmen ini?`,
        correct: `${fmtInt(usable)} host`,
        distractors: buildNumericDistractors(usable, [totalIp, usable - 2, totalIp * 2, Math.max(2, Math.round(usable / 2))], (v) => `${fmtInt(v)} host`),
        intiSoal: 'Menghitung kapasitas host IPv4 valid 2^(32−prefix) − 2.',
        caraPahami: `Host bit = 32 − ${prefix} = ${hostBits}. Total alamat = 2^${hostBits} = ${fmtInt(totalIp)}. Dikurangi 1 Network ID dan 1 Broadcast menghasilkan ${fmtInt(usable)} usable host.`,
        tips: 'Jangan lupa selalu kurangi 2 (Network dan Broadcast) pada subnet IPv4 standar!',
        rng,
      });
    }

    const ipStr = `${o1}.${o2}.${o3}.${o4}/${prefix}`;
    return makeMcq({
      id: collector.nextId('skb-komp-gen'),
      kategori: 'TIU',
      moduleSlug: 'skb-komputer',
      subkategori: 'Jaringan & Subnetting CIDR',
      pertanyaan: `Unit infrastruktur jaringan kantor mengalokasikan blok VLAN ${ipStr}. Berapakah jumlah maksimal host yang dapat dipakai oleh node pada subnet ini?`,
      correct: `${fmtInt(usable)} host`,
      distractors: buildNumericDistractors(usable, [totalIp, totalIp - 1, usable + 4, Math.round(usable / 2)], (v) => `${fmtInt(v)} host`),
      intiSoal: 'Menghitung kapasitas host subnet supernet/classless (< /24).',
      caraPahami: `Sisa host bit = 32 − ${prefix} = ${hostBits}. Jumlah host usable = 2^${hostBits} − 2 = ${fmtInt(totalIp)} − 2 = ${fmtInt(usable)} host.`,
      tips: 'Rumus 2^(32−p) − 2 berlaku universal untuk semua prefix CIDR /1 hingga /30.',
      rng,
    });
  }

  if (mode === 1) {
    // RAID storage capacity / Binary Search O(log n) / Transfer time calculation!
    const calcKind = randInt(rng, 0, 2);
    if (calcKind === 0) {
      const nDisk = randInt(rng, 4, 16);
      const tbPerDisk = pick(rng, [2, 4, 8, 10, 12]);
      const isRaid5 = rng() > 0.5;
      const raidName = isRaid5 ? 'RAID 5 (1 parity disk)' : 'RAID 6 (2 parity disk)';
      const usableTb = isRaid5 ? (nDisk - 1) * tbPerDisk : (nDisk - 2) * tbPerDisk;
      return makeMcq({
        id: collector.nextId('skb-komp-gen'),
        kategori: 'TIU',
        moduleSlug: 'skb-komputer',
        subkategori: 'Algoritma & Kompleksitas Waktu',
        pertanyaan: `Sebuah array storage server Pusat Data memiliki ${nDisk} buah cakram identik berkapasitas ${tbPerDisk} TB per disk dan dikonfigurasi menggunakan ${raidName}. Berapakah total kapasitas penyimpanan efektif (usable capacity) array tersebut?`,
        correct: `${fmtInt(usableTb)} TB`,
        distractors: buildNumericDistractors(
          usableTb,
          [nDisk * tbPerDisk, Math.round((nDisk * tbPerDisk) / 2), usableTb - tbPerDisk, usableTb + tbPerDisk],
          (v) => `${fmtInt(v)} TB`
        ),
        intiSoal: 'Menghitung kapasitas efektif RAID 5 (N−1 disk) vs RAID 6 (N−2 disk) vs RAID 10 (N/2 disk).',
        caraPahami: `${raidName} menyisihkan ${isRaid5 ? '1' : '2'} disk kapasitas untuk parity toleransi kesalahan, sehingga usable = (${nDisk} − ${isRaid5 ? '1' : '2'}) × ${tbPerDisk} TB = ${fmtInt(usableTb)} TB.`,
        tips: 'RAID 5 = (N−1)×C (tahan 1 disk gagal); RAID 6 = (N−2)×C (tahan 2 disk gagal); RAID 10 = (N/2)×C.',
        rng,
      });
    }
    if (calcKind === 1) {
      // Binary search log2(N) dengan skala modul bervariasi
      const modName = pick(rng, ['indeks NIK penduduk', 'tabel log transaksi kas', 'katalog arsip dinas', 'direktori berkas kepegawaian', 'indeks B-Tree surat masuk', 'antrean permohonan perizinan']);
      const k = randInt(rng, 8, 24);
      const nItems = 1 << k;
      return makeMcq({
        id: collector.nextId('skb-komp-gen'),
        kategori: 'TIU',
        moduleSlug: 'skb-komputer',
        subkategori: 'Algoritma & Kompleksitas Waktu',
        pertanyaan: `Sebuah struktur ${modName} terurut memuat tepat N = ${fmtInt(nItems)} (2^${k}) entri kunci unik. Jika sistem memakai Binary Search pada kasus terburuk (worst case), sekitar berapa langkah perbandingan maksimal yang dibutuhkan?`,
        correct: `${k} hingga ${k + 1} langkah (O(log N))`,
        distractors: [
          `${fmtInt(Math.round(nItems / 2))} langkah (O(N))`,
          `${k * k} langkah (O(log² N))`,
          `1 langkah konstan tanpa pengurutan (O(1))`,
          `${fmtInt(Math.round(Math.sqrt(nItems)))} langkah (O(√N))`,
        ],
        intiSoal: 'Analisis kompleksitas logaritmik Binary Search O(log₂ N) vs Linear Search O(N).',
        caraPahami: `Setiap iterasi Binary Search memangkas ruang pencarian menjadi separuhnya, sehingga untuk N = 2^${k} hanya membutuhkan ~log₂(2^${k}) = ${k}–${k + 1} perbandingan.`,
        tips: 'Ingat patokan logaritmik: 1 juta data (≈2²⁰) cukup sekitar 20 langkah Binary Search!',
        rng,
      });
    }
    // Waktu transfer file (GB -> Megabits / Mbps)
    const sizeGb = randInt(rng, 2, 24) * 5; // 10..120 GB -> MB * 8 = Megabits!
    const bwMbps = pick(rng, [100, 200, 400, 500, 800, 1000]);
    const seconds = (sizeGb * 8000) / bwMbps; // 1 GB = 1000 MB = 8000 Megabits (decimal network standard)
    return makeMcq({
      id: collector.nextId('skb-komp-gen'),
      kategori: 'TIU',
      moduleSlug: 'skb-komputer',
      subkategori: 'Jaringan & Subnetting CIDR',
      pertanyaan: `Tim backup melakukan replikasi berkas arsip berukuran ${sizeGb} GB (basis desimal 1 GB = 8.000 Megabit) melalui tautan fiber optic berkecepatan stabil ${bwMbps} Mbps. Waktu transfer ideal minimum adalah …`,
      correct: `${fmtDec(seconds, 1)} detik`,
      distractors: buildNumericDistractors(
        seconds,
        [seconds / 8, seconds * 2, seconds + 40, Math.max(2, seconds - 30)],
        (v) => `${fmtDec(v, 1)} detik`
      ),
      intiSoal: 'Konversi satuan Byte vs Bit dalam menghitung waktu transfer jaringan (1 Byte = 8 bit).',
      caraPahami: `Ukuran = ${sizeGb} × 8.000 Megabit = ${fmtInt(sizeGb * 8000)} Megabit. Waktu = ${fmtInt(sizeGb * 8000)} Mb / ${bwMbps} Mbps = ${fmtDec(seconds, 1)} detik.`,
      tips: 'Bedakan B kapital (Byte) dengan b kecil (bit): selalu kalikan GB dengan 8 sebelum dibagi kecepatan Mbps!',
      rng,
    });
  }

  const kompCases = [
    {
      sub: 'SQL Query & Agregasi',
      q: 'perbedaan peran klausa WHERE dan HAVING pada kueri agregasi laporan statistik transaksi basis data relasional',
      a: 'WHERE menyaring baris mentah sebelum pengelompokan GROUP BY, sedangkan HAVING menyaring kelompok sesudah fungsi agregat (COUNT, SUM, AVG) dihitung',
      w: [
        'HAVING berjalan sebelum WHERE dan hanya bisa memfilter kolom teks primer tanpa fungsi agregat',
        'WHERE dapat langsung memfilter hasil fungsi agregat seperti WHERE COUNT(*) > 5 tanpa klausa HAVING',
        'GROUP BY menghapus seluruh baris hasil dan menggantinya dengan struktur indeks B-Tree fisik',
        'ORDER BY wajib dieksekusi sebelum FROM untuk menentukan tabel sumber kueri relasional',
      ],
      cara: 'Urutan eksekusi logis SQL: FROM/JOIN -> WHERE -> GROUP BY -> HAVING -> SELECT -> ORDER BY -> LIMIT.',
    },
    {
      sub: 'Basis Data & Normalisasi',
      q: 'syarat pencapaian Bentuk Normal Ketiga (3NF) untuk mencegah anomali update dan redudansi atribut non-kunci',
      a: 'Tabel sudah memenuhi 2NF dan tidak ada kolom non-kunci yang bergantung secara transitif pada Primary Key melalui atribut non-kunci lainnya',
      w: [
        'Seluruh atribut digabung ke dalam satu tabel denormalisasi besar dengan kolom bernilai daftar terpisah koma',
        'Setiap kolom wajib menyimpan array JSON bertingkat meskipun dapat dipisah menjadi tabel anak',
        'Tabel hanya boleh memiliki tepat satu Foreign Key tanpa Primary Key unik di dalam baris',
        'Nilai kolom turunan total harus selalu diduplikasi manual tanpa integritas referensial',
      ],
      cara: 'Ringkasnya: 1NF (nilai atomik), 2NF (bebas ketergantungan parsial pada composite key), 3NF (bebas ketergantungan transitif antaratribut non-kunci).',
    },
    {
      sub: 'Keamanan Siber & Aplikasi Web',
      q: 'mitigasi paling efektif untuk mencegah serangan SQL Injection (SQLi) sekaligus penyimpanan kata sandi akun ASN yang aman',
      a: 'Memakai Parameterized Query / Prepared Statement untuk kueri basis data serta menyimpan kata sandi menggunakan adaptive salted hash seperti Argon2id atau bcrypt',
      w: [
        'Menyaring tanda petik tunggal di sisi JavaScript peramban klien dan mengenkripsi sandi dengan Base64',
        'Menyimpan sandi menggunakan hash MD5 tanpa salt dan menyusun SQL via penggabungan string langsung',
        'Menyembunyikan formulir login di port non-standar tanpa memakai HTTPS maupun validasi parameter',
        'Menyalakan pesan error stack trace SQL mentah di halaman produksi agar pengguna mudah melapor',
      ],
      cara: 'Prepared Statement memisahkan kode SQL dari input user; Argon2id/bcrypt menambahkan salt unik + cost factor memperlambat serangan brute-force.',
    },
    {
      sub: 'Tata Kelola SPBE & Arsitektur Nasional',
      q: 'fungsi Sistem Penghubung Layanan Pemerintah (SPLP) dan prinsip Satu Data Indonesia (Perpres 39/2019 & Perpres 95/2018)',
      a: 'SPLP menjadi infrastruktur integrasi pertukaran layanan elektronik antar-instansi IPPD terstandar, sementara Satu Data menjamin interoperabilitas dengan Walidata dan Pembina Data terdefinisi',
      w: [
        'Setiap OPD membangun pusat data terpisah secara eksklusif dan menyalin pangkalan data penduduk lewat flashdisk luring',
        'Pertukaran data antar-kementerian dilakukan lewat pengiriman berkas spreadsheet mentah melalui grup pesan instan pribadi',
        'SPLP berfungsi menggantikan seluruh fungsi anggaran belanja modal infrastruktur fisik desa di luar TIK',
        'Produsen Data berhak menerbitkan standar metadata sendiri tanpa merujuk Walidata dan Pembina Data resmi',
      ],
      cara: 'Arsitektur SPBE mencegah duplikasi aplikasi & silo data melalui SPLP terpadu, Pusat Data Nasional (PDN), dan standar metadata Satu Data.',
    },
    {
      sub: 'Keamanan Siber & Aplikasi Web',
      q: 'penanggulangan kerentanan Stored Cross-Site Scripting (XSS) pada portal pengaduan warga dan perlindungan cookie sesi autentikasi',
      a: 'Menerapkan context-aware output encoding, sanitasi ketat input HTML, Content Security Policy (CSP), serta flag HttpOnly, Secure, dan SameSite pada cookie sesi',
      w: [
        'Menghapus tag script hanya di sisi formulir browser sementara API backend menyimpannya polos tanpa encoding',
        'Mengizinkan JavaScript klien membaca token sesi langsung dari document.cookie untuk memudahkan login ulang',
        'Menonaktifkan header keamanan HTTP agar skrip pihak ketiga dari domain acak bebas dimuat langsung',
        'Mengganti tipe metodologi otentikasi server menjadi URL query parameter berisi token JWT polos',
      ],
      cara: 'HttpOnly mencegah pencurian session cookie oleh skrip berbahaya (document.cookie), sementara output encoding + CSP menahan eksekusi payload XSS.',
    },
    {
      sub: 'Basis Data & Normalisasi',
      q: 'jaminan properti Atomicity dan Isolation pada transaksi basis data perbankan/anggaran serta pencegahan Dirty Read',
      a: 'Atomicity memastikan seluruh operasi dalam satu transaksi sukses semua atau rollback utuh, sedangkan Isolation mencegah transaksi membaca data sementara yang belum di-commit (Dirty Read)',
      w: [
        'Durability berarti data transaksi akan terhapus otomatis begitu server mengalami restart mendadak',
        'Isolation level Read Uncommitted memblokir seluruh kueri pembacaan meski tabel hanya berisi data statis',
        'Consistency membolehkan transaksi menyisakan setengah saldo terpotong ketika proses gagal di tengah jalan',
        'Deadlock ditangani dengan menyimpan log transaksi ke memori volatil tanpa mekanisme Write-Ahead Log',
      ],
      cara: 'Properti ACID (Atomicity, Consistency, Isolation, Durability) menjaga keutuhan transaksi finansial maupun pencatatan aset serentak.',
    },
    {
      sub: 'Tata Kelola SPBE & Arsitektur Nasional',
      q: 'empat domain utama evaluasi Indeks SPBE (Perpres 95/2018 & Permenpan-RB 59/2020) beserta peran audit keamanan aplikasi berkala',
      a: 'Kebijakan Internal SPBE, Tata Kelola SPBE, Manajemen SPBE (termasuk risiko & keamanan informasi), serta Layanan SPBE (administrasi pemerintahan & layanan publik berbasis elektronik)',
      w: [
        'Pengadaan perangkat keras kantor tanpa SOP keamanan, desain antarmuka warna cerah, iklan media sosial, dan anggaran ATK',
        'Pembelian lisensi proprietary tertutup tanpa dokumentasi API, penyimpanan kata sandi polos, dan aplikasi lokal non-SPLP',
        'Jumlah pengikut media sosial instansi, kecepatan rapat fisik, serta banyaknya aplikasi duplikat per seksi',
        'Penghapusan seluruh cadangan luring dokumen tanpa integrasi Pusat Data Nasional maupun kerangka manajemen risiko',
      ],
      cara: 'Indeks SPBE menilai 4 domain terstruktur (Kebijakan, Tata Kelola, Manajemen, Layanan) guna mewujudkan layanan digital terintegrasi dan aman.',
    },
    {
      sub: 'SQL Query & Agregasi',
      q: 'perilaku hasil INNER JOIN dibandingkan LEFT OUTER JOIN antara tabel Master Pegawai (A) dengan tabel Riwayat Diklat (B)',
      a: 'INNER JOIN hanya mengembalikan baris yang berpasangan cocok di kedua tabel, sedangkan LEFT JOIN tetap menyertakan seluruh pegawai dari tabel A walaupun belum memiliki catatan pada tabel B (bernilai NULL)',
      w: [
        'INNER JOIN mengembalikan perkalian Kartesian (m × n) seluruh baris kedua tabel tanpa kondisi kunci relasi ON',
        'LEFT JOIN membuang seluruh pegawai yang belum pernah mengikuti diklat sama sekali',
        'RIGHT JOIN selalu mengurutkan hasil secara otomatis menurun berdasarkan Primary Key tanpa ORDER BY',
        'CROSS JOIN merupakan satu-satunya perintah SQL yang dapat memfilter NULL menggunakan operator =',
      ],
      cara: 'LEFT OUTER JOIN mempertahankan seluruh baris tabel kiri agar pegawai tanpa riwayat relasi anak tetap muncul dalam rekapitulasi.',
    },
  ];
  const kc = pick(rng, kompCases);
  const sysEnv = pick(rng, [
    'Portal Layanan Terpadu SPBE', 'Sistem Informasi Kepegawaian Daerah', 'Aplikasi Pengawasan Keuangan Internal',
    'Gateway Pertukaran Data Kesehatan', 'Sistem Arsip Digital Terintegrasi', 'Platform Manajemen Aset & Pengadaan',
    'Dashboard Satu Data Provinsi', 'Layanan Autentikasi Tunggal (SSO) Aparatur', 'Sistem Monitoring Anggaran Daerah', 'Portal PPID & Pengaduan Warga',
  ]);
  const techRole = pick(rng, ['Pranata Komputer Ahli Pertama', 'Manggala Informatika', 'Arsitek Sistem Informasi', 'Analis Keamanan Siber Unit', 'Database Administrator Instansi', 'Auditor TIK Internal']);
  const auditCtx = pick(rng, ['saat uji penetrasi & reviu kode', 'dalam audit tata kelola TIK semesteran', 'ketika perancangan arsitektur migrasi PDN', 'saat investigasi latensi dan anomali produksi', 'dalam penyusunan SOP keamanan aplikasi', 'ketika asesmen kematangan SPBE daerah']);
  const tierScope = pick(rng, ['pada lingkup infrastruktur inti', 'untuk modul layanan publik skala besar', 'di klaster produksi utama instansi', 'pada fase integrasi API lintas dinas']);
  return makeMcq({
    id: collector.nextId('skb-komp-gen'),
    kategori: 'TIU',
    moduleSlug: 'skb-komputer',
    subkategori: kc.sub,
    pertanyaan: `${techRole} pada sistem ${sysEnv} ${auditCtx} (${tierScope}) mengevaluasi ${kc.q}. Keputusan teknis paling tepat adalah …`,
    correct: kc.a,
    distractors: kc.w,
    intiSoal: `Penerapan konsep rekayasa perangkat lunak, jaringan, atau SPBE pada ${kc.sub}.`,
    caraPahami: kc.cara,
    tips: 'Utamakan prinsip least privilege, Prepared Statement, salted hash Argon2id, SPLP terstandar, dan urutan eksekusi SQL.',
    rng,
  });
}

/* ============================================================================
 * 3. SKB ILMU HAYAT (Target 5.000 -> ~4.978 generated)
 * ============================================================================ */
function genSkbHayat(collector, rng) {
  const mode = randInt(rng, 0, 3);

  if (mode === 0) {
    // Agronomi: Kebutuhan pupuk N / P / K -> pupuk Urea / NPK
    const dosisN = randInt(rng, 30, 210);
    const pctUrea = pick(rng, [45, 46]);
    const areaHa = pick(rng, [0.5, 1, 1.5, 2, 2.5, 3, 4, 5]);
    const fertilizerKg = Math.round(((dosisN * areaHa) / (pctUrea / 100)) * 10) / 10;
    const crop = pick(rng, ['padi sawah irigasi', 'jagung hibrida', 'kedelai lahan kering', 'cabai merah intensif', 'bawang merah dataran rendah', 'tebu lahan tegalan', 'hortikultura dataran tinggi']);
    return makeMcq({
      id: collector.nextId('skb-hayat-gen'),
      kategori: 'TWK',
      moduleSlug: 'skb-hayat',
      subkategori: 'Agronomi & Pengendalian Hama Terpadu',
      pertanyaan: `Rekomendasi pemupukan tanaman ${crop} menetapkan dosis ${dosisN} kg unsur hara Nitrogen (N) per hektare. Jika dipakai pupuk Urea berkadar ${pctUrea}% N pada lahan seluas ${fmtDec(areaHa, 1)} ha, berapa kg pupuk Urea yang harus disediakan?`,
      correct: `${fmtDec(fertilizerKg, 1)} kg`,
      distractors: buildNumericDistractors(
        fertilizerKg,
        [Math.round(dosisN * areaHa * (pctUrea / 100) * 10) / 10, fertilizerKg + 25, Math.max(10, fertilizerKg - 25), Math.round((dosisN / (pctUrea / 100)) * 10) / 10],
        (v) => `${fmtDec(v, 1)} kg`
      ),
      intiSoal: 'Menghitung kebutuhan fisik pupuk dari dosis hara murni dan persentase kandungan pupuk.',
      caraPahami: `Kebutuhan pupuk = (Luas ha × Dosis hara) / Kadar pupuk = (${fmtDec(areaHa, 1)} × ${dosisN}) / ${pctUrea / 100} = ${fmtDec(fertilizerKg, 1)} kg Urea.`,
      tips: 'Selalu BAGI dosis hara dengan kadar persen pupuk (misal ÷ 0,46), BUKAN dikalikan kadarnya!',
      rng,
    });
  }

  if (mode === 1) {
    // Tiga variasi numerik hayati: Piramida 10%, Hardy-Weinberg, & PCR 2^n!
    const numSub = randInt(rng, 0, 2);
    if (numSub === 0) {
      const prod = randInt(rng, 2, 95) * 10000;
      const steps = pick(rng, [2, 3]);
      const ecoType = pick(rng, ['ekosistem sawah', 'ekosistem danau', 'ekosistem savana', 'ekosistem estuari', 'ekosistem hutan tropis']);
      const levelName = steps === 2 ? 'Konsumen Sekunder (Tingkat Trofik III)' : 'Konsumen Tersier / Puncak (Tingkat Trofik IV)';
      const ansEnergy = prod / 10 ** steps;
      return makeMcq({
        id: collector.nextId('skb-hayat-gen'),
        kategori: 'TWK',
        moduleSlug: 'skb-hayat',
        subkategori: 'Ekologi & Siklus Biogeokimia',
        pertanyaan: `Suatu ${ecoType} mencatat energi bersih produsen (Trofik I) sebesar ${fmtInt(prod)} kkal. Mengikuti Hukum Transfer Energi Ekologis 10% antartingkat trofik, berapakah perkiraan energi yang tersedia bagi ${levelName}?`,
        correct: `${fmtDec(ansEnergy, 2)} kkal`,
        distractors: buildNumericDistractors(
          ansEnergy,
          [prod / 10, prod * 10, ansEnergy / 10, ansEnergy * 2],
          (v) => `${fmtDec(v, 2)} kkal`
        ),
        intiSoal: 'Menerapkan kaidah efisiensi ekologi 10% sepanjang rantai makanan antartrofik.',
        caraPahami: `Setiap naik 1 tingkat trofik hanya sekitar 10% energi diteruskan. Dari Trofik I ke Trofik ${steps + 1} terjadi ${steps} kali transfer → ${fmtInt(prod)} × (0,1)^${steps} = ${fmtDec(ansEnergy, 2)} kkal.`,
        tips: 'Hitung jumlah loncatan anak panah: Trofik I → II (×0,1) → III (×0,01) → IV (×0,001).',
        rng,
      });
    }
    if (numSub === 1) {
      const qDec = pick(rng, [0.1, 0.2, 0.3, 0.4, 0.5]);
      const popN = randInt(rng, 2, 35) * 500;
      const species = pick(rng, ['populasi rusa timor konservasi', 'populasi merpati hutan endemik', 'koloni burung jalak penangkaran', 'populasi ikan air tawar binaan', 'populasi tanaman pangan lokal']);
      const recPct = Math.round(qDec * qDec * 100);
      const pDec = Number((1 - qDec).toFixed(1));
      const carrierCount = Math.round(2 * pDec * qDec * popN);
      return makeMcq({
        id: collector.nextId('skb-hayat-gen'),
        kategori: 'TWK',
        moduleSlug: 'skb-hayat',
        subkategori: 'Biologi Sel & Ekspresi Gen',
        pertanyaan: `Dalam ${species} berjumlah ${fmtInt(popN)} individu pada kesetimbangan Hardy-Weinberg, ditemukan ${recPct}% individu bergenotipe homozigot resesif (aa). Perkiraan jumlah individu heterozigot pembawa (Aa) adalah …`,
        correct: `${fmtInt(carrierCount)} individu`,
        distractors: buildNumericDistractors(
          carrierCount,
          [Math.round(pDec * pDec * popN), Math.round(qDec * popN), Math.round(carrierCount / 2), Math.round(pDec * qDec * popN)],
          (v) => `${fmtInt(v)} individu`
        ),
        intiSoal: 'Menghitung frekuensi genotipe heterozigot (2pq) dengan Hukum Hardy-Weinberg p + q = 1.',
        caraPahami: `q² = ${recPct}% → q = ${qDec}, p = 1 − ${qDec} = ${pDec}. Heterozigot = 2pq = ${fmtDec(2 * pDec * qDec, 2)} → ${fmtInt(carrierCount)} individu.`,
        tips: 'Ingat selalu koefisien angka 2 di dalam rumus pembawa heterozigot 2pq!',
        rng,
      });
    }
    // Amplifikasi PCR N0 * 2^cycles
    const n0 = randInt(rng, 5, 60) * 10;
    const cycles = randInt(rng, 4, 12);
    const totalCopies = n0 * (1 << cycles);
    const pathogen = pick(rng, ['fragmen gen patogen karantina', 'sekuens marka genetik benih', 'target DNA virus ternak', 'kode DNA mikrob kontaminan']);
    return makeMcq({
      id: collector.nextId('skb-hayat-gen'),
      kategori: 'TWK',
      moduleSlug: 'skb-hayat',
      subkategori: 'Biologi Sel & Ekspresi Gen',
      pertanyaan: `Sampel laboratorium mengandung ${fmtInt(n0)} salinan awal untai ganda ${pathogen}. Bila dilakukan reaksi PCR ideal sebanyak ${cycles} siklus termal berturut-turut, berapakah perkiraan jumlah salinan DNA target yang dihasilkan?`,
      correct: `${fmtInt(totalCopies)} salinan`,
      distractors: buildNumericDistractors(
        totalCopies,
        [n0 * cycles, n0 * 2 * cycles, Math.round(totalCopies / 2), totalCopies * 2],
        (v) => `${fmtInt(v)} salinan`
      ),
      intiSoal: 'Pertumbuhan eksponensial amplifikasi DNA melalui PCR ideal sebesar N₀ × 2ⁿ.',
      caraPahami: `Setiap 1 siklus PCR menggandakan salinan target menjadi 2× lipat, sehingga sesudah ${cycles} siklus diperoleh ${fmtInt(n0)} × 2^${cycles} = ${fmtInt(n0)} × ${fmtInt(1 << cycles)} = ${fmtInt(totalCopies)} salinan.`,
      tips: 'PCR menggandakan secara eksponensial (2ⁿ), bukan linier (2×n)!',
      rng,
    });
  }

  const hayatCases = [
    {
      sub: 'Mikrobiologi & Sterilisasi Laboratorium',
      q: 'parameter suhu, tekanan, dan mekanisme autoklaf uap basah untuk memusnahkan spora bakteri termoresisten pada media kultur maupun alat bedah',
      a: 'Uap air bertekanan 121°C pada tekanan ~15 psi (1 atm lebih) selama 15–20 menit karena uap jenuh lebih efektif menkoagulasi protein spora daripada panas kering',
      w: [
        'Suhu air mendidih terbuka 100°C selama lima menit sudah pasti memusnahkan seluruh endospora Bacillus secara total',
        'Oven udara panas kering 60°C selama 10 menit sebagai pengganti setara autoklaf media agar basah',
        'Pembilasan alkohol 30% dingin pada wadah kaca tanpa pemanasan atau tekanan tinggi',
        'Radiasi lampu fluoresen kantor biasa selama satu jam sebelum digunakan untuk kultur bakteri anaerob',
      ],
      cara: 'Endospora bakteri tahan pendidihan 100°C; diperlukan autoklaf uap jenuh bertekanan 121°C / 15 psi minimal 15–20 menit untuk sterilitas mutlak.',
    },
    {
      sub: 'Ekologi & Siklus Biogeokimia',
      q: 'peran bakteri kemolitotrof dalam proses nitrifikasi aerob pada siklus Nitrogen tanah pertanian dan dampak limpasan pupuk berlebih',
      a: 'Nitrosomonas mengoksidasi amonia menjadi nitrit (NO₂⁻), dilanjutkan Nitrobacter mengoksidasi nitrit menjadi nitrat (NO₃⁻); limpasan nitrat-fosfat berlebih memicu eutrofikasi dan penurunan oksigen terlarut (DO)',
      w: [
        'Pseudomonas mengubah gas nitrogen bebas atmosfer langsung menjadi nitrat yang segera menyuburkan ikan danau',
        'Eutrofikasi meningkatkan oksigen terlarut air secara drastis sepanjang malam sehingga populasi ikan bertambah',
        'Rhizobium melakukan denitrifikasi anaerob sehingga melepaskan nitrat dari tanah rawa ke atmosfer',
        'Nitrobacter memfiksasi langsung karbon dioksida menjadi amonia dalam kondisi kedap cahaya',
      ],
      cara: 'Nitrifikasi aerob berjalan dua tahap (Nitrosomonas: NH₄⁺→NO₂⁻, Nitrobacter: NO₂⁻→NO₃⁻). Sebaliknya pembusukan ledakan alga eutrofik menguras DO hingga memicu kematian ikan.',
    },
    {
      sub: 'Keamanan Pangan & HACCP',
      q: 'penetapan Critical Control Point (CCP) dan pengendalian suhu zona bahaya mikroba (Temperature Danger Zone) pada industri pangan nasional',
      a: 'Menjaga pangan di luar zona bahaya pertumbuhan patogen 5°C–60°C serta mengendalikan langkah proses kritis tempat bahaya keamanan pangan dapat dicegah, dihilangkan, atau diturunkan ke level aman',
      w: [
        'Membiarkan lauk matang bersuhu 35°C terbuka selama delapan jam sebelum distribusi massal karena dianggap sudah dimasak',
        'Menguji hanya sampel akhir kemasan tanpa pemantauan proses pemanasan pasteurisasi maupun deteksi logam',
        'Menghilangkan batas kritis terukur (suhu/waktu/pH) agar operator produksi leluasa memodifikasi proses',
        'Menggunakan formalin dosis rendah pada produk segar demi menekan pertumbuhan kapang tanpa izin BPOM',
      ],
      cara: '7 Prinsip HACCP menempatkan pencegahan pada titik kontrol kritis (CCP) disertai batas kritis objektif seperti menjaga pangan <5°C atau >60°C.',
    },
    {
      sub: 'Konservasi Hayati & Kehutanan',
      q: 'perbedaan kawasan konservasi Cagar Alam, Suaka Margasatwa, dan Taman Nasional menurut UU Konservasi KSDAE serta strategi In-situ vs Ex-situ',
      a: 'Taman Nasional dikelola sistem zonasi untuk penelitian, pendidikan, dan wisata alam terbatas, sedangkan Cagar Alam menjaga kekhasan tumbuhan/ekosistem alami; pelestarian di habitat aslinya disebut In-situ',
      w: [
        'Kebun Raya dan Kebun Binatang termasuk konservasi In-situ karena menampung spesimen tumbuhan maupun satwa endemik',
        'Cagar Alam dibuka bebas bagi pembangunan hotel massal wisata alam demi meningkatkan retribusi daerah',
        'Suaka Margasatwa memperbolehkan penebangan hutan primer secara industri komersial di zona inti',
        'Konservasi Ex-situ melarang penuh penangkaran satwa langka di fasilitas rehabilitasinya',
      ],
      cara: 'In-situ = pelestarian di dalam habitat asli (Taman Nasional, Cagar Alam, Suaka Margasatwa); Ex-situ = di luar habitat asli (Kebun Raya, Bank Sperma/Biji, Pusat Rehabilitasi).',
    },
    {
      sub: 'Biologi Sel & Ekspresi Gen',
      q: 'tahapan siklus termal reaksi berantai polimerase (PCR) untuk amplifikasi segmen DNA spesifik diagnostik penyakit/karantina',
      a: 'Denaturasi untai ganda DNA (~94–95°C), Annealing penempelan primer spesifik (~50–65°C), dan Ekstensi pemanjangan untai oleh Taq polymerase (~72°C)',
      w: [
        'Denaturasi suhu beku 4°C diikuti pemotongan oleh enzim restriksi pada suhu 95°C tanpa primer',
        'Ekstensi terjadi lebih dahulu pada 37°C sebelum untai ganda dipisahkan pada suhu ruangan',
        'Enzim ribosom langsung menerjemahkan DNA untai ganda menjadi asam amino pada suhu 95°C',
        'Penurunan jumlah salinan DNA secara linier per siklus menggunakan enzim lisozim bakteri',
      ],
      cara: 'Urutan PCR tiap siklus adalah Denaturasi (94–95°C) -> Annealing primer (50–65°C) -> Elongasi Taq polimerase (72°C), menggandakan fragmen eksponensial 2ⁿ.',
    },
    {
      sub: 'Agronomi & Pengendalian Hama Terpadu',
      q: 'pengambilan keputusan penyemprotan insektisida kimia selektif menurut filosofi Pengendalian Hama Terpadu (PHT / IPM)',
      a: 'Mengutamakan pengendalian hayati, kultur teknis varietas tahan, dan sanitasi lahan; pestisida kimia hanya dipakai sebagai alternatif terakhir saat populasi hama melewati Ambang Ekonomi',
      w: [
        'Melakukan penyemprotan pestisida berspektrum luas secara terjadwal setiap minggu meskipun tidak ada hama di pertanaman',
        'Meningkatkan dosis pencampuran tiga jenis racun kontak secara sepihak demi membasmi seluruh serangga termasuk predator alami',
        'Menghindari pengamatan agroekosistem mingguan dan langsung membasmi sebelum fase vegetatif muncul',
        'Mengabaikan masa tunggu prapanen (Pre-Harvest Interval) residu bahan aktif menjelang pemasaran',
      ],
      cara: 'PHT berprinsip budidaya tanaman sehat, pelestarian musuh alami, pemantauan rutin, dan penggunaan pestisida selektif hanya setelah melewati Ambang Ekonomi.',
    },
  ];
  const hc = pick(rng, hayatCases);
  const labPlace = pick(rng, ['Balai Besar Karantina Pertanian', 'Laboratorium Kesehatan Masyarakat Veteriner', 'Balai Pengujian Mutu Pangan & BPOM', 'Balai Konservasi Sumber Daya Alam (BKSDA)', 'Balai Pengkajian Teknologi Pertanian', 'Laboratorium Mikrobiologi Lingkungan DLH', 'Unit Pembenihan Tanaman Pangan & Hortikultura', 'Stasiun Karantina Ikan & Pengendalian Mutu', 'Balai Riset Kehutanan Regional', 'Lab Biosekuriti Pelabuhan Utama']);
  const bioRole = pick(rng, ['Pengawas Mutu Hasil Pertanian', 'Pengendali Ekosistem Hutan', 'Analis Kesehatan Lingkungan & Biologi', 'Peneliti Karantina Hayati', 'Pengawas Keamanan Pangan Madya', 'Analis Laboratorium Hayati']);
  const bioCtx = pick(rng, ['dalam pengujian berkala sampel lapangan', 'saat investigasi ketahanan pangan dan biosekuriti', 'ketika menyusun rekomendasi teknis wilayah binaan', 'dalam validasi SOP laboratorium terakreditasi ISO 17025', 'saat audit ekologi dan pengendalian mutu', 'pada pengawasan lintas batas komoditas hayati']);
  const bioScope = pick(rng, ['untuk ketahanan ekosistem berkelanjutan', 'berdasarkan standar keamanan hayati nasional', 'dalam upaya pengendalian risiko biologis terpadu', 'sebagai acuan penindakan mutu di lapangan']);
  return makeMcq({
    id: collector.nextId('skb-hayat-gen'),
    kategori: 'TWK',
    moduleSlug: 'skb-hayat',
    subkategori: hc.sub,
    pertanyaan: `${bioRole} di ${labPlace} ${bioCtx} (${bioScope}) menilai aspek ${hc.q}. Pernyataan ilmiah paling akurat adalah …`,
    correct: hc.a,
    distractors: hc.w,
    intiSoal: `Penguasaan prinsip biologi terapan, biosekuriti, pangan, dan ekologi pada ${hc.sub}.`,
    caraPahami: hc.cara,
    tips: 'Perhatikan angka kritis autoklaf (121°C/15 psi), zona bahaya (5–60°C), PHT (Ambang Ekonomi), serta In-situ vs Ex-situ!',
    rng,
  });
}

/* ============================================================================
 * 4. SKB SOSBUD & KEARSIPAN (Target 5.000 -> ~4.978 generated)
 * ============================================================================ */
function genSkbSosbud(collector, rng) {
  const mode = randInt(rng, 0, 2);

  if (mode === 0) {
    // Siklus Retensi Arsip JRA UU 43/2009: Tahun penciptaan + Retensi Aktif + Retensi Inaktif
    const createdYear = randInt(rng, 2002, 2021);
    const activeY = randInt(rng, 2, 6);
    const inactiveY = randInt(rng, 2, 14);
    const nasib = pick(rng, ['Musnah', 'Permanen']);
    const startInactive = createdYear + activeY;
    const endJra = startInactive + inactiveY;
    const seriesName = pick(rng, ['berkas SPJ bantuan sosial kecamatan', 'arsip risalah rapat perencanaan daerah', 'bundel kontrak pengadaan jasa rutin', 'dokumen pelaporan kinerja triwulanan', 'arsip kepegawaian kontrak berkala', 'register perizinan lingkungan kabupaten', 'bundel berita acara aset sekolah']);
    const instSuffix = pick(rng, ['Dinas Sosial', 'Sekretariat Daerah', 'Dinas Pendidikan', 'Kantor Kecamatan', 'Inspektorat Wilayah', 'Bappeda']);
    const nextAction = nasib === 'Musnah'
      ? 'dapat diusulkan pemusnahan melalui panitia penilai dan persetujuan ANRI/kepala pencipta arsip'
      : 'wajib diserahkan ke lembaga kearsipan (ANRI/LKD) sebagai arsip statis';

    return makeMcq({
      id: collector.nextId('skb-sosbud-gen'),
      kategori: 'TWK',
      moduleSlug: 'skb-sosbud',
      subkategori: 'Klasifikasi & Siklus Hidup Arsip',
      pertanyaan: `Berdasarkan Jadwal Retensi Arsip (JRA) pada ${instSuffix}, ${seriesName} tahun penciptaan ${createdYear} memiliki masa simpan aktif ${activeY} tahun, masa simpan inaktif ${inactiveY} tahun, serta keterangan nasib akhir "${nasib}". Mulai tahun berapakah arsip berpindah ke unit kearsipan (inaktif) dan tahun berapa ${nextAction}?`,
      correct: `Inaktif mulai ${startInactive} dan dievaluasi nasib akhir mulai ${endJra}`,
      distractors: [
        `Inaktif mulai ${createdYear + 1} dan dievaluasi nasib akhir mulai ${startInactive}`,
        `Inaktif mulai ${startInactive} dan dievaluasi nasib akhir mulai ${endJra - 1}`,
        `Inaktif mulai ${createdYear + inactiveY} dan dievaluasi nasib akhir mulai ${endJra + activeY}`,
        `Inaktif mulai ${startInactive + 2} dan langsung dimusnahkan tanpa panitia penilai pada ${endJra}`,
      ],
      intiSoal: 'Menghitung fase retensi aktif, inaktif, dan nasib akhir Jadwal Retensi Arsip (UU 43/2009).',
      caraPahami: `Tahun inaktif = ${createdYear} + ${activeY} = ${startInactive}. Akhir masa inaktif (saat eksekusi JRA Musnah/Permanen) = ${startInactive} + ${inactiveY} = ${endJra}.`,
      tips: 'Jumlahkan berurutan: Tahun Cipta -> (+Aktif) Pindah ke Unit Kearsipan Inaktif -> (+Inaktif) Penilaian Nasib Akhir (Musnah/Permanen).',
      rng,
    });
  }

  const sosCases = [
    {
      sub: 'Kearsipan Dinamis & UU 43/2009',
      q: 'ketentuan sah pemusnahan arsip yang memiliki masa retensi sekurang-kurangnya 10 tahun menurut UU No. 43 Tahun 2009 dan PP No. 28 Tahun 2012',
      a: 'Wajib membentuk panitia penilai arsip, memverifikasi habis retensi di JRA, dan memperoleh persetujuan tertulis dari Kepala ANRI sebelum dibuatkan Berita Acara Pemusnahan',
      w: [
        'Boleh langsung dibakar oleh kepala subbagian umum asal ruang penyimpanan sudah penuh',
        'Cukup disetujui lisan oleh pengawas kebersihan tanpa pencatatan daftar arsip yang dimusnahkan',
        'Menghancurkan dokumen vital keuangan terlebih dahulu supaya tidak membebani pemeriksaan BPK',
        'Boleh dimusnahkan sepihak setelah dialihmediakan tanpa autentikasi pimpinan pencipta arsip maupun JRA',
      ],
      cara: 'Pemusnahan arsip berretensi >= 10 tahun wajib disertai persetujuan tertulis Kepala ANRI; pemusnahan sewenang-wenang melanggar ketentuan pidana UU 43/2009.',
    },
    {
      sub: 'Sosiologi Perubahan & Interaksi Budaya',
      q: 'perbedaan mendasar antara proses sosial Akulturasi dengan Asimilasi pada interaksi antarbudaya masyarakat Nusantara',
      a: 'Akulturasi memadukan unsur budaya luar dengan budaya lokal tanpa menghilangkan jati diri budaya asli (A + B → AB), sedangkan Asimilasi melebur perbedaan kedua budaya membentuk budaya baru tunggal (A + B → C)',
      w: [
        'Akulturasi selalu disertai pemaksaan kekerasan militer yang menghapus identitas tradisional setempat',
        'Asimilasi mempertahankan utuh seluruh simbol adat asli masing-masing kelompok tanpa perubahan apa pun',
        'Difusi budaya merupakan penolakan total terhadap alat teknologi baru akibat sikap tertutup komunitas',
        'Etnosentrisme adalah sikap ilmiah menilai setiap tradisi masyarakat lain sejajar berdasar konteks budayanya sendiri',
      ],
      cara: 'Rumus hafal: Akulturasi = A + B -> AB (unsur lama bertahan berpadu); Asimilasi = A + B -> C (melebur jadi corak baru); Relativisme budaya lawan dari Etnosentrisme.',
    },
    {
      sub: 'Modal Sosial & Pembangunan Masyarakat',
      q: 'peran Bridging Social Capital (modal sosial penghubung) dibandingkan Bonding Social Capital dalam membangun kohesi inklusif lintas kelompok',
      a: 'Bridging social capital menjembatani kepercayaan dan kerja sama produktif antarkelompok berbeda latar belakang (suku, profesi, agama), sehingga mencegah segregasi sosial sempit',
      w: [
        'Bonding social capital selalu membuka pintu pasar regional lintas provinsi bagi seluruh komunitas luar',
        'Linking social capital menutup akses warga terhadap lembaga pemerintah serta dukungan permodalan daerah',
        'Bonding ekstrem tanpa jembatan antar-kelompok membuat warga mudah bekerja sama dengan etnis berbeda',
        'Modal sosial hanya diukur dari besarnya bantuan tunai tanpa mempertimbangkan jaringan kepercayaan dan norma timbal balik',
      ],
      cara: 'Bonding = mengikat ke dalam kelompok homogen; Bridging = menjembatani antarkelompok beragam; Linking = menghubungkan warga dengan otoritas/institusi vertikal.',
    },
    {
      sub: 'Moderasi Beragama',
      q: 'empat indikator pokok Moderasi Beragama dalam kerangka penguatan kerukunan umat beragama dan ketahanan sosial di Indonesia',
      a: 'Komitmen kebangsaan, toleransi, antikekerasan, serta penerimaan/akomodatif terhadap tradisi dan kearifan lokal Nusantara',
      w: [
        'Penyeragaman tata cara ritual seluruh agama agar mengikuti adat satu wilayah mayoritas saja',
        'Pembatasan kebebasan warga merayakan hari besar agama apabila jumlah penganut di kecamatan sedikit',
        'Memaksa warga meninggalkan budaya lokal daerah demi mengganti seluruh ekspresi seni menjadi seragam',
        'Menghindari dialog antarpemuka agama dan menyerahkan seluruh resolusi konflik kepada media sosial publik',
      ],
      cara: 'Kemenag merumuskan 4 pilar Moderasi Beragama: 1) Komitmen kebangsaan, 2) Toleransi, 3) Antikekerasan, 4) Penerimaan terhadap tradisi lokal.',
    },
    {
      sub: 'Pemajuan Kebudayaan Nasional',
      q: 'ruang lingkup 10 Objek Pemajuan Kebudayaan (OPK) dalam UU No. 5 Tahun 2017 beserta langkah pokok pengelolaan daerah',
      a: 'Mencakup tradisi lisan, manuskrip, adat istiadat, ritus, pengetahuan tradisional, teknologi tradisional, seni, bahasa, permainan rakyat, serta olahraga tradisional yang dilindungi lewat PPKD',
      w: [
        'Hanya membatasi perlindungan pada bangunan candi batu bersejarah di atas lima ratus tahun tanpa tradisi hidup',
        'Mengkomersialkan hak cipta obat tradisional komunitas adat kepada perusahaan asing tanpa pencatatan PPKD',
        'Menganggap bahasa daerah serta permainan rakyat tidak termasuk objek pemajuan kebudayaan nasional',
        'Menghapus seluruh manuskrip daerah setelah diarsipkan dalam catatan lisan tanpa pelestarian fisik',
      ],
      cara: 'UU 5/2017 mengatur 4 langkah pemajuan (Perlindungan, Pengembangan, Pemanfaatan, Pembinaan) terhadap 10 OPK lewat dokumen Pokok Pikiran Kebudayaan Daerah (PPKD).',
    },
    {
      sub: 'Klasifikasi & Siklus Hidup Arsip',
      q: 'perlindungan Arsip Vital organisasi pemerintah yang keberadaannya menjadi prasyarat mutlak kelangsungan operasional pascabencana',
      a: 'Diidentifikasi sejak awal dan dilindungi secara khusus dengan metode duplikasi di lokasi terpisah, pemencaran, maupun penyimpanan dalam lemari/brankas tahan api & banjir',
      w: [
        'Ditumpuk menjadi satu bersama kertas brosur kedaluwarsa di gudang bawah tanah rawan bocor',
        'Dipinjamkan dibawa pulang ke rumah pribadi pegawai untuk memudahkan pembacaan sewaktu-waktu',
        'Dimusnahkan setiap dua tahun sekali tanpa pertimbangan nilai guna berkelanjutan',
        'Disimpan hanya dalam satu perangkat komputer lokal tanpa cadangan terpisah maupun autentikasi akses',
      ],
      cara: 'Contoh arsip vital meliputi sertifikat aset tanah, akta pendirian, surat keputusan induk, dan dokumen kontrak bernilai hukum tinggi yang wajib dilindungi berlapis.',
    },
    {
      sub: 'Modal Sosial & Pembangunan Masyarakat',
      q: 'tangga partisipasi warga menurut Sherry Arnstein untuk membedakan keterlibatan sejati (Citizen Control/Partnership) versus partisipasi semu (Tokenism)',
      a: 'Kemitraan (Partnership) dan pelimpahan kewenangan memberi suara nyata kepada warga dalam perencanaan anggaran hingga evaluasi, sedangkan manipulasi maupun konsultasi satu arah sekadar formalitas adalah Tokenism',
      w: [
        'Mewajibkan warga menandatangani daftar hadir rapat yang seluruh keputusannya sudah dikunci sepihak sebelum forum dimulai',
        'Menganggap penyebaran brosur satu arah tanpa forum umpan balik sudah merupakan puncak kendali penuh warga',
        'Membatasi peserta Musrenbang desa hanya bagi kerabat kepala seksi perencanaan daerah',
        'Menghapus seluruh usulan prioritas kelompok rentan perempuan serta disabilitas dari berita acara musyawarah',
      ],
      cara: 'Partisipasi bermakna menempatkan masyarakat sebagai mitra setara dalam menentukan prioritas pembangunan, bukan sekadar legitimasi formalitas.',
    },
    {
      sub: 'Kearsipan Dinamis & UU 43/2009',
      q: 'persyaratan alih media arsip kertas ke format digital elektronik agar tetap memiliki kekuatan pembuktian hukum yang autentik',
      a: 'Dilaksanakan dengan pedoman alih media, menjaga keutuhan informasi serta metadata konteks, dilengkapi Berita Acara alih media dan legalisasi/autentikasi tanda tangan pejabat pencipta arsip',
      w: [
        'Memotret acak sebagian halaman dokumen memakai kamera ponsel lalu langsung menghancurkan bundel asli tanpa metadata',
        'Menyimpan pindaian berkas dalam folder tidak bernama di drive pribadi pegawai tanpa berita acara penetapan',
        'Memodifikasi tanggal pembuatan dan isi surat pindaian agar sesuai jadwal pelaporan triwulan terbaru',
        'Menghapus arsip statis bernilai guna sejarah segera seusai pemindaian tanpa koordinasi ANRI/LKD',
      ],
      cara: 'Alih media arsip elektronik yang sah wajib menjamin autentisitas, keutuhan (integrity), keandalan, dan aksesibilitas melalui Berita Acara & pengesahan pimpinan.',
    },
  ];
  const sc = pick(rng, sosCases);
  const sosPlace = pick(rng, [
    'Lembaga Kearsipan Daerah (LKD)', 'Arsip Nasional Republik Indonesia (ANRI)', 'Dinas Kebudayaan dan Pariwisata',
    'Badan Kesatuan Bangsa dan Politik (Kesbangpol)', 'Dinas Pemberdayaan Masyarakat Desa', 'Kantor Wilayah Kementerian Agama',
    'Balai Pelestarian Kebudayaan', 'Sekretariat Dewan Kerukunan Daerah', 'Museum & Taman Budaya Provinsi', 'Dinas Sosial Kemasyarakatan',
  ]);
  const sosRole = pick(rng, ['Arsiparis Ahli Pertama', 'Analis Kebijakan Sosial Budaya', 'Penyuluh Agama & Moderasi', 'Pamong Budaya Daerah', 'Fasilitator Pemberdayaan Masyarakat', 'Pranata Hubungan Masyarakat']);
  const sosCtx = pick(rng, ['saat pengawasan tata kelola kearsipan', 'ketika merancang program kohesi sosial', 'dalam forum dialog tokoh lintas komunitas', 'saat menyusun PPKD dan pelestarian aset budaya', 'pada evaluasi instrumen JRA dan modal sosial', 'dalam pembinaan harmonisasi masyarakat majemuk']);
  const sosTarget = pick(rng, ['di lingkungan pemerintah kabupaten', 'pada wilayah kerja lintas kecamatan', 'bersama mitra komunitas warga lokal', 'untuk pelaporan kinerja tahunan instansi']);
  return makeMcq({
    id: collector.nextId('skb-sosbud-gen'),
    kategori: 'TWK',
    moduleSlug: 'skb-sosbud',
    subkategori: sc.sub,
    pertanyaan: `${sosRole} di ${sosPlace} ${sosCtx} (${sosTarget}) menelaah ${sc.q}. Langkah atau konsep paling tepat adalah …`,
    correct: sc.a,
    distractors: sc.w,
    intiSoal: `Penguasaan prinsip kearsipan UU 43/2009, interaksi sosial, moderasi beragama, atau kebudayaan pada ${sc.sub}.`,
    caraPahami: sc.cara,
    tips: 'Catat syarat mutlak JRA (persetujuan ANRI >=10 thn), Bridging vs Bonding, 4 pilar Moderasi, serta 10 OPK UU 5/2017!',
    rng,
  });
}

export function fillStanTbiPack(collector, rng) {
  let g = 0;
  while (collector.needsMore() && g < 80000) {
    g += 1;
    const q = genStanTbi(collector, rng);
    if (q) collector.tryAdd(q);
  }
}

export function fillSkbKomputerPack(collector, rng) {
  let g = 0;
  while (collector.needsMore() && g < 80000) {
    g += 1;
    const q = genSkbKomputer(collector, rng);
    if (q) collector.tryAdd(q);
  }
}

export function fillSkbHayatPack(collector, rng) {
  let g = 0;
  while (collector.needsMore() && g < 80000) {
    g += 1;
    const q = genSkbHayat(collector, rng);
    if (q) collector.tryAdd(q);
  }
}

export function fillSkbSosbudPack(collector, rng) {
  let g = 0;
  while (collector.needsMore() && g < 80000) {
    g += 1;
    const q = genSkbSosbud(collector, rng);
    if (q) collector.tryAdd(q);
  }
}
