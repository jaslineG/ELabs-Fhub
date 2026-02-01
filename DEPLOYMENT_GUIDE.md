# 🚀 Deployment Guide: ELabs Circuit Designer

## Security Improvements Made

### 1. Source Map Protection
- **Production builds** no longer include source maps
- Developers **cannot see your original code** in browser DevTools
- Only minified, obfuscated JavaScript is visible

### 2. Code Obfuscation
- All variable names are mangled
- Console.log statements removed in production
- Comments stripped from production code

### 3. API Key Security
- **GROQ_API_KEY** removed from frontend (should only be in backend)
- Firebase keys are **public by design** - security comes from Firebase Rules
- Supabase anon key is **public** - security comes from Row Level Security

### 4. Security Headers (via netlify.toml)
- X-Frame-Options: Prevents clickjacking
- X-Content-Type-Options: Prevents MIME sniffing
- Content-Security-Policy: Controls resource loading
- Referrer-Policy: Limits referrer information

---

## 📦 Deploying to Netlify

### Step 1: Prepare Your Repository

1. **Push your code to GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/YOUR_USERNAME/elabs-circuit-designer.git
   git push -u origin main
   ```

2. **Make sure `.env` is in `.gitignore`** (already configured)

### Step 2: Connect to Netlify

1. Go to [netlify.com](https://netlify.com) and sign up/login
2. Click **"Add new site"** → **"Import an existing project"**
3. Choose **GitHub** and authorize Netlify
4. Select your repository

### Step 3: Configure Build Settings

Netlify will auto-detect settings from `netlify.toml`, but verify:

| Setting | Value |
|---------|-------|
| Base directory | `frontend` |
| Build command | `npm run build` |
| Publish directory | `frontend/dist` |

### Step 4: Set Environment Variables

Go to **Site Settings** → **Environment Variables** and add:

```
VITE_SUPABASE_PROJECT_ID = atnvgoictflxkbeimegn
VITE_SUPABASE_PUBLISHABLE_KEY = eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
VITE_SUPABASE_URL = https://atnvgoictflxkbeimegn.supabase.co
VITE_BACKEND_URL = https://your-backend-url.com
VITE_FIREBASE_API_KEY = AIzaSyDFWKIzpZHbYHuqSXNJEYtPTYSkh7QTnhM
VITE_FIREBASE_PROJECT_ID = elabsbyfhub
VITE_FIREBASE_APP_ID = 1:862053969942:web:711db88c866e3779c54537
VITE_FIREBASE_MEASUREMENT_ID = G-Q516ZQVBPQ
```

### Step 5: Deploy

Click **"Deploy site"** - Netlify will:
1. Clone your repo
2. Run `npm install`
3. Run `npm run build`
4. Deploy to CDN globally

---

## 🔧 Deploying the Backend

Your backend (Python/FastAPI) needs to be deployed separately. Options:

### Option A: Railway (Recommended)
1. Go to [railway.app](https://railway.app)
2. Connect GitHub and select repo
3. Set root directory to `backend`
4. Add environment variables from `backend/.env`
5. Deploy!

### Option B: Render
1. Go to [render.com](https://render.com)
2. Create new **Web Service**
3. Connect your repo, set root to `backend`
4. Build command: `pip install -r requirements.txt`
5. Start command: `uvicorn server:app --host 0.0.0.0 --port $PORT`

### Option C: Fly.io
1. Install flyctl: `curl -L https://fly.io/install.sh | sh`
2. `cd backend && fly launch`
3. `fly secrets set GROQ_API_KEY=your_key`
4. `fly deploy`

After deploying backend, update `VITE_BACKEND_URL` in Netlify!

---

## 🔒 Firebase Security Rules

Make sure your Firebase Firestore rules protect your data:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users can only read/write their own data
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    
    // Projects - owner has full access, collaborators have read
    match /projects/{projectId} {
      allow read: if request.auth != null && (
        resource.data.userId == request.auth.uid ||
        request.auth.uid in resource.data.collaborators ||
        resource.data.isPublic == true
      );
      allow write: if request.auth != null && resource.data.userId == request.auth.uid;
      allow create: if request.auth != null;
    }
    
    // Public circuits (view only)
    match /sharedCircuits/{circuitId} {
      allow read: if true;
      allow write: if request.auth != null;
    }
  }
}
```

---

## 🧪 Test Your Production Build Locally

Before deploying, test the production build:

```bash
cd frontend
npm run build
npm run preview
```

Check browser DevTools → Sources tab - you should see:
- ✅ Minified JavaScript files
- ✅ No source maps
- ✅ Obfuscated variable names
- ❌ No original .tsx files visible

---

## 📋 Deployment Checklist

- [ ] GROQ_API_KEY is ONLY in backend/.env
- [ ] Frontend .env is in .gitignore
- [ ] Firebase Rules are configured
- [ ] Supabase RLS is enabled
- [ ] Backend is deployed and URL updated
- [ ] Environment variables set in Netlify
- [ ] Custom domain configured (optional)
- [ ] SSL certificate active (automatic on Netlify)

---

## 🌐 Custom Domain (Optional)

1. In Netlify: **Domain Settings** → **Add custom domain**
2. Enter your domain (e.g., `elabs.yourdomain.com`)
3. Add DNS records as shown:
   - CNAME: `elabs` → `your-site.netlify.app`
4. Wait for DNS propagation (5-30 minutes)
5. SSL certificate auto-provisions

---

## 🆘 Troubleshooting

### "API calls failing in production"
- Check `VITE_BACKEND_URL` is set correctly in Netlify
- Ensure backend allows CORS from your Netlify domain

### "Firebase errors"
- Verify Firebase project allows your Netlify domain
- Go to Firebase Console → Authentication → Settings → Authorized domains
- Add `your-site.netlify.app`

### "Build failing"
- Check Node version (should be 18+)
- Run `npm run build` locally to see errors
- Check Netlify build logs

---

## 📞 Support

For issues, check:
- [Netlify Docs](https://docs.netlify.com)
- [Vite Deployment Guide](https://vitejs.dev/guide/static-deploy.html#netlify)
- [Firebase Security Rules](https://firebase.google.com/docs/firestore/security/get-started)
