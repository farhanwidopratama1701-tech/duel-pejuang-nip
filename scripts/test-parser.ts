/**
 * Test Pembahasan Parser
 *
 * Validates regex parser accuracy on real question data
 * Run: npx tsx scripts/test-parser.ts
 */

import { parsePembahasan } from '../lib/parsePembahasan';

// Sample questions from soal-perlu-review.json
const TEST_CASES = [
  {
    id: 'TRY-00066',
    kategori: 'TKP' as const,
    jawaban: 'A',
    pilihan: {
      A: 'Verifikasi hambatan, buka kanal koreksi yang terjangkau, dan pertahankan kriteria bantuan.',
      B: 'Masukkan semua nama yang terlewat tanpa memverifikasi kelayakan.',
      C: 'Catat nama warga dan minta bantuan petugas penyuluhan untuk kegiatan mendatang.',
      D: 'Umumkan ulang jadwal awal pada kanal yang sama.',
      E: 'Bantu warga yang sudah datang mengajukan pemeriksaan melalui jalur koreksi.',
    },
    pembahasan: `A (5 poin). Calon yang terlewat memiliki akses setara tanpa mengubah dasar penerima. Fokus kasus ini adalah verifikasi yang dapat dijangkau warga dengan mobilitas terbatas.
E (4 poin). Peluang sah dibuka bagi warga ini, tetapi kelompok lain yang menghadapi hambatan serupa belum dijangkau.
C (3 poin). Ada perbaikan jangka berikut, tetapi kesempatan sekarang belum diperiksa.
D (2 poin). Informasi bertambah, tetapi hambatan akses yang diketahui tetap ada.
B (1 poin). Memperluas daftar tanpa dasar penilaian yang konsisten.`,
  },
  {
    id: 'TRY-00067',
    kategori: 'TKP' as const,
    jawaban: 'A',
    pilihan: {
      A: 'Laporkan hubungan dan minta pengalihan penilaian melalui prosedur yang ada.',
      B: 'Lanjutkan penilaian dengan mencatat hubungan pada berkas.',
      C: 'Tolak menilai tanpa mengungkapkan alasan.',
      D: 'Minta rekan lain menilai tanpa prosedur tertulis.',
      E: 'Tunda penilaian hingga hubungan tidak lagi relevan.',
    },
    pembahasan: `A (5 poin). Independensi dan persepsi kewajaran dilindungi melalui proses resmi. Fokus kasus ini adalah hubungan atasan dan mantan bawahan.
B (4 poin). Ada pengawasan, tetapi peran Anda masih perlu dipindahkan untuk menjaga kepercayaan publik.
E (3 poin). Hubungan masa lalu tetap dapat mempengaruhi persepsi, menunda tidak menghilangkan risiko.
D (2 poin). Pengalihan tepat, tetapi tidak terstruktur sehingga sulit diaudit.
C (1 poin). Menghindari tanpa transparansi menciptakan kesan sembunyikan masalah.`,
  },
  {
    id: 'TWK-SAMPLE',
    kategori: 'TWK' as const,
    jawaban: 'B',
    pilihan: {
      A: 'Mengembangkan komunitas kreatif yang mengenalkan budaya lokal ke panggung internasional.',
      B: 'Menolak mentah-mentah semua produk dan budaya asing karena dianggap merusak jati diri bangsa.',
      C: 'Aktif berkolaborasi dalam gerakan sosial lintas negara untuk isu kemanusiaan.',
      D: 'Menghargai perbedaan pendapat dan latar belakang dalam forum internasional.',
      E: 'Memilih menggunakan bahasa Indonesia yang baik di kancah internasional.',
    },
    pembahasan: `Jawaban: B. Menolak mentah-mentah semua produk dan budaya asing karena dianggap merusak jati diri bangsa.

Penjelasan:
A. Sikap positif. Mengangkat harkat budaya bangsa di kancah global dan menghargai keberagaman.
B. Sikap negatif (chauvinisme/xenofobia/nasionalisme sempit). Di era globalisasi, kita harus bersikap selektif (filter), bukan isolasionis. Tolak mentah-mentah adalah sikap ekstrem yang kontraproduktif.
C. Sikap positif. Wujud solidaritas dan persatuan nasional dalam konteks global.
D. Sikap positif. Pengamalan Pancasila dalam keberagaman dan toleransi.
E. Sikap positif. Bangga terhadap bahasa nasional di kancah internasional.`,
  },
];

console.log('🧪 Testing Pembahasan Parser\n');
console.log('='.repeat(60));

let totalTests = 0;
let passedTests = 0;

for (const testCase of TEST_CASES) {
  totalTests++;
  console.log(`\n📝 Test Case ${totalTests}: ${testCase.id} (${testCase.kategori})`);
  console.log('-'.repeat(60));

  try {
    const result = parsePembahasan(
      testCase.pembahasan,
      testCase.kategori,
      testCase.pilihan,
      testCase.jawaban
    );

    // Validation checks
    const checks = {
      correctAnswer: result.correctAnswer === testCase.jawaban,
      hasOptions: result.optionAnalyses.length >= 3,
      correctScore: testCase.kategori === 'TKP' ? result.correctScore === 5 : true,
      hasReasoning: result.correctReasoning.length > 10,
      confidence: (result._meta?.confidence || 0) >= 50,
    };

    const allPassed = Object.values(checks).every((v) => v);
    if (allPassed) passedTests++;

    console.log('✅ Parse Status:', allPassed ? 'PASS' : 'FAIL');
    console.log('📊 Results:');
    console.log(`   - Correct Answer: ${result.correctAnswer} ${checks.correctAnswer ? '✅' : '❌'}`);
    console.log(`   - Score: ${result.correctScore || 'N/A'} ${checks.correctScore ? '✅' : '❌'}`);
    console.log(`   - Options Parsed: ${result.optionAnalyses.length} ${checks.hasOptions ? '✅' : '❌'}`);
    console.log(`   - Reasoning Length: ${result.correctReasoning.length} chars ${checks.hasReasoning ? '✅' : '❌'}`);
    console.log(`   - Confidence: ${result._meta?.confidence}% ${checks.confidence ? '✅' : '❌'}`);

    // Show parsed options summary
    console.log('\n📋 Parsed Options:');
    for (const opt of result.optionAnalyses) {
      const scoreStr = opt.score ? `${opt.score}pt` : 'N/A';
      const verdictEmoji = opt.verdict === 'best' ? '⭐' : opt.verdict === 'worst' ? '❌' : '○';
      console.log(`   ${verdictEmoji} ${opt.option} (${scoreStr}, ${opt.verdict}): ${opt.analysis.slice(0, 60)}...`);
    }

    if (result.keyLesson) {
      console.log(`\n🎓 Key Lesson: ${result.keyLesson.slice(0, 80)}...`);
    }

    // Show first weakness/strength if available
    const correctOpt = result.optionAnalyses.find((o) => o.option === result.correctAnswer);
    if (correctOpt?.strengths && correctOpt.strengths.length > 0) {
      console.log(`\n✅ Strength: ${correctOpt.strengths[0]}`);
    }
    if (correctOpt?.focus) {
      console.log(`🎯 Focus: ${correctOpt.focus}`);
    }

  } catch (error) {
    console.log('❌ Parse Error:', error instanceof Error ? error.message : error);
  }
}

console.log('\n' + '='.repeat(60));
console.log(`\n📊 Final Results: ${passedTests}/${totalTests} tests passed (${Math.round((passedTests / totalTests) * 100)}%)`);

if (passedTests === totalTests) {
  console.log('✅ All tests passed! Parser is ready for production.');
} else if (passedTests >= totalTests * 0.75) {
  console.log('⚠️  Most tests passed. Review failed cases and adjust regex patterns.');
} else {
  console.log('❌ Many tests failed. Parser needs significant improvements.');
}

console.log('\n💡 Next Steps:');
if (passedTests === totalTests) {
  console.log('   1. Run migration script to process all questions');
  console.log('   2. Build PembahasanCardV2 component');
  console.log('   3. Integrate into 3 modes (Battle/Tryout/Study)');
} else {
  console.log('   1. Review failed test cases above');
  console.log('   2. Adjust regex patterns in lib/parsePembahasan.ts');
  console.log('   3. Re-run this test script');
}
