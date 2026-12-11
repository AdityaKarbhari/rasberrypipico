EDGE-AI-PI OWNER ADMIN — SETUP
================================

This bundle adds:
- admin.html: private login and full-source editor UI
- admin.js: Supabase login, preview, load and publish actions
- supabase.js: browser Supabase client configuration
- api/admin-save.js: server-side owner verification and GitHub publishing

The current repository has one root file, index.html, so the editor edits that
complete file (its HTML, inline CSS and inline JavaScript). It does not change
the simulator's logic unless you edit that code yourself.

A. Add files to GitHub
----------------------
1. Upload admin.html, admin.js and supabase.js to the repository root, beside index.html.
2. Create a folder named api and put admin-save.js inside it.
3. Commit the changes to the main branch.

B. Configure Supabase Authentication
-------------------------------------
1. Create/open a Supabase project.
2. In Authentication > Users, create your owner user with your email and password.
   Do NOT add public sign-up to the admin page.
3. Copy that user's UUID (User ID).
4. Find your Project URL and Publishable key in the Supabase project API settings.
5. Edit supabase.js and replace:
   PASTE_YOUR_SUPABASE_PROJECT_URL
   PASTE_YOUR_SUPABASE_PUBLISHABLE_KEY

C. Create a GitHub token
------------------------
Create a fine-grained personal access token restricted to this repository.
Grant repository permissions:
- Contents: Read and write
- Metadata: Read (normally enabled automatically)

Keep the token private. Do not paste it into supabase.js, admin.js, admin.html,
or any other browser file.

D. Add Vercel Environment Variables
-----------------------------------
In Vercel > Project > Settings > Environment Variables, add:

SUPABASE_URL              = your Supabase Project URL
SUPABASE_PUBLISHABLE_KEY  = your Supabase Publishable key
ADMIN_USER_ID             = the owner user's Supabase UUID
GITHUB_TOKEN              = the fine-grained GitHub token
GITHUB_OWNER              = AdityaKarbhari
GITHUB_REPO               = rasberrypipico
GITHUB_BRANCH             = main

Apply these variables to Production (and Preview if you need admin on previews).
Then redeploy the project.

E. Use it
---------
Open https://skilllab-zeta.vercel.app/admin.html
Sign in using the owner email and password.
Edit the full index.html source, click Update preview, then Publish to website.
Publishing creates a commit in GitHub; Vercel should automatically deploy it.

IMPORTANT SECURITY NOTES
------------------------
- Never expose GITHUB_TOKEN or a Supabase secret/service-role key in frontend files.
- The API checks the Supabase-authenticated user ID against ADMIN_USER_ID on every
  read and write. Merely knowing the admin URL does not grant access.
- Do not create a public registration form for the owner account.
- The editor publishes directly to main. Keep backups or use GitHub history to
  restore a previous version if needed.
- The preview iframe is sandboxed, but preview code is still code you supplied.
- This first version edits the single index.html file only. If you later split
  the site into separate CSS/JS files, extend the API allowlist deliberately.
