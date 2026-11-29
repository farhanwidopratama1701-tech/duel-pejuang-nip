# Hero GLB

Taruh satu file model ber-rig per karakter di folder role masing-masing. Model humanoid disiapkan dalam T-pose netral, tangan kosong, root di lantai, senjata/tameng terpisah, dan clip bernama `Idle`, `Attack`, `Crit`, `Hit`, `Stun`, `Heal`, `Ultimate`.

```text
heroes/
  cumlaude/cumlaude.glb
  umum/umum.glb
  daerah/daerah.glb
  bot-magang/bot-magang.glb
  bot-pns/bot-pns.glb
  bot-eselon/bot-eselon.glb
```

Hero Umum tersedia sebagai `umum/umum.glb` (model sumber) dan `umum/umum-rigged.glb` (hasil rig biped dengan 41 joint). Belum ada clip animasi. URL model target dan nama clip yang diharapkan untuk tiga role pemain tercatat di `lib/combat/heroAssets.ts`.
