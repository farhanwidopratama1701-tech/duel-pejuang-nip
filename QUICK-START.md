# ⚡ Quick Start - Duel Pejuang NIP

**All connections are READY!** GitHub ✅ Supabase ✅ Vercel ✅

---

## 🚀 Daily Development Commands

```bash
# Start development server
npm run dev
# → Open http://localhost:3000

# Test Supabase connection
npm run test:supabase

# Build for production (test locally)
npm run build
npm run start

# Lint code
npm run lint

# Run tests
npm run test
```

---

## 📦 Deploy to Production

**Auto-deploy is enabled!** Just push to GitHub:

```bash
git add .
git commit -m "your changes"
git push origin main
```

**That's it!** Supabase triggers Vercel, and your changes go live at:  
👉 https://duel-pejuang-nip.vercel.app/

---

## 🔗 Important Links

| Service | Link |
|---------|------|
| **Production Site** | https://duel-pejuang-nip.vercel.app/ |
| **GitHub Repo** | https://github.com/farhanwidopratama1701-tech/duel-pejuang-nip |
| **Supabase Dashboard** | https://supabase.com/dashboard/project/lmfemrgroxkrxpuzxxob |
| **Vercel Dashboard** | https://vercel.com/cpns/duel-pejuang-nip |

---

## 📁 Project Structure

```
duel-pejuang-nip/
├── app/                    # Next.js App Router pages
├── components/             # React components
├── lib/                    # Utilities & Supabase client
├── data/                   # Questions & static data
├── public/                 # Static assets
├── scripts/                # Build & test scripts
├── .env.local             # Supabase credentials (local only)
├── vercel.json            # Vercel config
└── package.json           # Dependencies & scripts
```

---

## 🔐 Environment Variables

Already configured in `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=https://lmfemrgroxkrxpuzxxob.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

**Auto-synced to Vercel via Supabase Integration** ✅

---

## 🧪 Testing Checklist

Before pushing to production:

- [ ] `npm run dev` - Works locally?
- [ ] `npm run test:supabase` - Connection OK?
- [ ] `npm run build` - Build succeeds?
- [ ] Browser console - No errors?
- [ ] Game functionality - All features work?

---

## 🆘 Quick Troubleshooting

| Problem | Solution |
|---------|----------|
| "Supabase not configured" | Check `.env.local` exists |
| Vercel build fails | Check Vercel logs & env vars |
| Local works, prod fails | Check Vercel env vars match `.env.local` |
| Auth redirect error | Check Supabase → Auth → URL Configuration |

**Full guides:**
- `SETUP-GUIDE.md` - Complete setup instructions
- `CONNECTION-STATUS.md` - Current connection status
- `SKILLS-UNTUK-AI.md` - AI agent skills reference

---

## 💡 Pro Tips

1. **Local changes appear immediately** with hot reload (npm run dev)
2. **Production deploys take ~2 minutes** after push
3. **Check Vercel logs** if deployment fails
4. **Supabase auto-sync** handles env vars for you
5. **Use AI skills** by mentioning @skill-name in prompts

---

**Ready to code? Run `npm run dev` and start building! 🎮**
