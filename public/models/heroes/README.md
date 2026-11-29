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

Model dasar pertama sudah tersedia di `umum/umum.glb`. Hasil assessment: `riggable=true`, rekomendasi `biped`; belum di-rig atau dianimasikan. Path model target dan nama clip untuk tiga role pemain tercatat di `lib/combat/heroAssets.ts`.
