# Setup Guide - Duel Pejuang NIP

## ✅ Yang Sudah Dikonfigurasi

1. ✅ `.gitignore` - Sudah protect `.env.local` dan `.vercel`
2. ✅ `.env.local` - Template sudah dibuat (perlu isi credentials)
3. ✅ `.env.example` - Example untuk team members
4. ✅ `vercel.json` - Vercel deployment config

---

## 🔐 Step 1: Setup Supabase Credentials

### 1.1 Dapatkan Supabase Credentials

1. Login ke **https://supabase.com**
2. Pilih project Anda atau buat baru
3. Klik **Settings** (⚙️ di sidebar kiri bawah)
4. Klik **API**
5. Copy dua nilai ini:
   - **Project URL** (contoh: `https://abcdefgh.supabase.co`)
   - **publishable** key (atau legacy **anon public** key)

### 1.2 Update `.env.local`

Buka file `d:\gamecpns\duel-pejuang-nip\.env.local` dan ganti:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-actual-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

`NEXT_PUBLIC_SUPABASE_ANON_KEY` lama tetap didukung sebagai fallback.

### 1.3 Test Koneksi

```bash
cd d:\gamecpns\duel-pejuang-nip
npm run dev
```

Buka browser ke `http://localhost:3000` dan cek console - tidak boleh ada error Supabase.

---

## 🚀 Step 2: Deploy ke Vercel

### Option A: Via Vercel CLI (Recommended)

```bash
# Install Vercel CLI (jika belum)
npm install -g vercel

# Login
vercel login

# Link project
cd d:\gamecpns\duel-pejuang-nip
vercel link

# Deploy
vercel --prod
```

### Option B: Via Vercel Dashboard (Easier)

1. **Login** ke https://vercel.com
2. Klik **"Add New..."** → **"Project"**
3. **Import Git Repository**:
   - Pilih `farhanwidopratama1701-tech/duel-pejuang-nip`
   - Jika belum muncul, klik "Adjust GitHub App Permissions"
4. **Configure Project**:
   - Framework Preset: `Next.js` (auto-detected)
   - Root Directory: `./` (default)
   - Build Command: `npm run build` (default)
   - Output Directory: `.next` (default)
5. **Environment Variables** (PENTING!):
   - Klik "Add Environment Variables"
   - Tambahkan:
     ```
     Key: NEXT_PUBLIC_SUPABASE_URL
     Value: https://your-project-id.supabase.co
     
     Key: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
     Value: your-publishable-key
     ```
   - Environment: **Production, Preview, Development** (all three)
6. Klik **"Deploy"**

### 2.1 Vercel Environment Variables via CLI

Jika pakai CLI, set env vars:

```bash
vercel env add NEXT_PUBLIC_SUPABASE_URL production
# Paste: https://your-project-id.supabase.co

vercel env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY production
# Paste: your-publishable-key

# Repeat untuk preview dan development
vercel env add NEXT_PUBLIC_SUPABASE_URL preview
vercel env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY preview

vercel env add NEXT_PUBLIC_SUPABASE_URL development
vercel env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY development
```

---

## 🔄 Step 3: Setup Supabase di Vercel (Auto-sync)

Untuk setup otomatis (optional tapi recommended):

1. Di Vercel Dashboard → Project Settings
2. Klik **Integrations**
3. Search **"Supabase"**
4. Klik **"Add Integration"**
5. Connect Supabase project → environment variables akan auto-sync!

---

## 📱 Step 4: Configure Supabase Auth (Jika pakai auth)

### 4.1 Add Vercel Domain ke Supabase

1. Di Supabase Dashboard → **Authentication** → **URL Configuration**
2. Add **Site URL**: `https://your-app.vercel.app`
3. Add **Redirect URLs**:
   ```
   https://your-app.vercel.app/**
   https://your-app.vercel.app/auth/callback
   http://localhost:3000/**
   http://localhost:3000/auth/callback
   ```

### 4.2 Enable Auth Providers (Optional)

Di Supabase → Authentication → Providers:
- Email (default enabled)
- Google (jika mau social login)
- GitHub (jika mau social login)

---

## ✅ Verification Checklist

### Local Development
- [ ] `.env.local` sudah diisi dengan credentials Supabase yang benar
- [ ] `npm run dev` berjalan tanpa error
- [ ] Supabase connection works (cek di browser console)
- [ ] Game bisa load questions dari Supabase (jika sudah setup database)

### Production Deployment
- [ ] Vercel project sudah linked/deployed
- [ ] Environment variables di Vercel sudah diset
- [ ] Production URL accessible (https://duel-pejuang-nip.vercel.app atau custom domain)
- [ ] Supabase Redirect URLs sudah include Vercel domain
- [ ] Game works di production (test actual gameplay)

---

## 🐛 Troubleshooting

### "Supabase client not configured"
**Problem:** `.env.local` belum dibuat atau salah format  
**Fix:** Pastikan file ada dan format benar (lihat `.env.example`)

### "Invalid API key"
**Problem:** Supabase key salah atau expired  
**Fix:** Copy ulang dari Supabase Dashboard → Settings → API

### Vercel build failed
**Problem:** Environment variables belum diset di Vercel  
**Fix:** Vercel Dashboard → Project → Settings → Environment Variables

### Auth redirect error
**Problem:** Vercel domain belum di-whitelist di Supabase  
**Fix:** Tambahkan domain ke Supabase → Authentication → URL Configuration

### Build works locally but not on Vercel
**Problem:** Dependency atau Node version mismatch  
**Fix:** Cek `package.json` engines field, atau set Node version di Vercel

---

## 📚 Resources

- **Supabase Docs:** https://supabase.com/docs
- **Vercel Docs:** https://vercel.com/docs
- **Next.js Docs:** https://nextjs.org/docs
- **GitHub Repo:** https://github.com/farhanwidopratama1701-tech/duel-pejuang-nip

---

## 🆘 Need Help?

Jika ada masalah, cek:
1. Browser console untuk error messages
2. Vercel deployment logs
3. Supabase logs (Supabase Dashboard → Logs)

**Last Updated:** 2026-02-27
