// Vercel serverless function. Secrets belong in Vercel Environment Variables,
// never in browser JavaScript or in the GitHub repository.
const API_VERSION = "2022-11-28";

function reply(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(body);
}

async function verifyOwner(req) {
  const {
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    ADMIN_USER_ID
  } = process.env;

  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !ADMIN_USER_ID) {
    throw new Error("Server configuration is incomplete. Check Vercel environment variables.");
  }

  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) {
    const error = new Error("Please sign in.");
    error.status = 401;
    throw error;
  }

  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      "apikey": SUPABASE_PUBLISHABLE_KEY,
      "Authorization": `Bearer ${token}`
    }
  });

  if (!response.ok) {
    const error = new Error("Your session is invalid or expired. Sign in again.");
    error.status = 401;
    throw error;
  }

  const user = await response.json();
  if (user.id !== ADMIN_USER_ID) {
    const error = new Error("This account is not authorized as the website owner.");
    error.status = 403;
    throw error;
  }
  return user;
}

function githubHeaders(token) {
  return {
    "Accept": "application/vnd.github+json",
    "Authorization": `Bearer ${token}`,
    "X-GitHub-Api-Version": API_VERSION,
    "User-Agent": "Edge-AI-Pi-Owner-Admin"
  };
}

async function getGithubFile(token, owner, repo, branch) {
  const url = `https://api.github.com/repos/${owner}/${repo}/contents/index.html?ref=${encodeURIComponent(branch)}`;
  const response = await fetch(url, {headers: githubHeaders(token)});
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Could not read index.html from GitHub.");
  }
  return {
    sha: data.sha,
    content: Buffer.from(data.content.replace(/\n/g, ""), "base64").toString("utf8")
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return reply(res, 405, {error: "Method not allowed."});
  }

  try {
    await verifyOwner(req);

    const token = process.env.GITHUB_TOKEN;
    const owner = process.env.GITHUB_OWNER || "AdityaKarbhari";
    const repo = process.env.GITHUB_REPO || "rasberrypipico";
    const branch = process.env.GITHUB_BRANCH || "main";

    if (!token) {
      return reply(res, 500, {error: "GITHUB_TOKEN is missing from Vercel Environment Variables."});
    }

    if (req.method === "GET") {
      const file = await getGithubFile(token, owner, repo, branch);
      return reply(res, 200, {content: file.content});
    }

    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    if (typeof body.content !== "string") {
      return reply(res, 400, {error: "The request must include website source content."});
    }
    if (Buffer.byteLength(body.content, "utf8") > 900_000) {
      return reply(res, 413, {error: "The edited file is too large to publish through this editor."});
    }

    const current = await getGithubFile(token, owner, repo, branch);
    const url = `https://api.github.com/repos/${owner}/${repo}/contents/index.html`;
    const response = await fetch(url, {
      method: "PUT",
      headers: {...githubHeaders(token), "Content-Type": "application/json"},
      body: JSON.stringify({
        message: "Update website from owner admin",
        content: Buffer.from(body.content, "utf8").toString("base64"),
        sha: current.sha,
        branch
      })
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message || "GitHub rejected the update.");
    }
    return reply(res, 200, {
      ok: true,
      commit: result.commit?.sha?.slice(0, 7) || "",
      url: result.commit?.html_url || ""
    });
  } catch (error) {
    const status = error.status || 500;
    return reply(res, status, {error: error.message || "Unexpected server error."});
  }
};
