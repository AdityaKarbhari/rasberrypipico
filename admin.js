import { supabase } from "./supabase.js";

const $ = (selector) => document.querySelector(selector);
const loginSection = $("#login");
const workspace = $("#workspace");
const loginStatus = $("#loginStatus");
const statusLine = $("#status");
const source = $("#source");
const preview = $("#preview");
let accessToken = null;

function setStatus(message, isError = false) {
  statusLine.textContent = message;
  statusLine.style.color = isError ? "#ff7a8a" : "#7f94ad";
}
function showWorkspace(show) {
  loginSection.style.display = show ? "none" : "block";
  workspace.style.display = show ? "block" : "none";
}
function updatePreview() {
  preview.srcdoc = source.value;
}
async function apiRequest(method, content) {
  const response = await fetch("/api/admin-save", {
    method,
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      ...(method === "POST" ? {"Content-Type": "application/json"} : {})
    },
    ...(method === "POST" ? {body: JSON.stringify({content})} : {})
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}
async function loadSource() {
  setStatus("Loading the latest index.html from GitHub…");
  try {
    const data = await apiRequest("GET");
    source.value = data.content;
    updatePreview();
    setStatus("Loaded the current GitHub version. Edit the source and preview before publishing.");
  } catch (error) {
    setStatus(error.message, true);
  }
}
async function enterAdmin(session) {
  accessToken = session?.access_token || null;
  if (!accessToken) {
    showWorkspace(false);
    return;
  }
  showWorkspace(true);
  await loadSource(); // The server independently verifies that this user is the configured owner.
}

$("#loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("#loginButton").disabled = true;
  loginStatus.textContent = "Signing in…";
  const {data, error} = await supabase.auth.signInWithPassword({
    email: $("#email").value.trim(),
    password: $("#password").value
  });
  $("#loginButton").disabled = false;
  if (error) {
    loginStatus.textContent = error.message;
    return;
  }
  loginStatus.textContent = "";
  await enterAdmin(data.session);
});

$("#previewButton").addEventListener("click", updatePreview);
$("#reloadButton").addEventListener("click", loadSource);
$("#saveButton").addEventListener("click", async () => {
  if (!confirm("Publish this complete index.html to GitHub and trigger a Vercel deployment?")) return;
  $("#saveButton").disabled = true;
  setStatus("Publishing to GitHub…");
  try {
    const result = await apiRequest("POST", source.value);
    setStatus(`Published commit ${result.commit || ""}. Vercel should now start a deployment.`);
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    $("#saveButton").disabled = false;
  }
});
$("#logoutButton").addEventListener("click", async () => {
  await supabase.auth.signOut();
  accessToken = null;
  showWorkspace(false);
  loginStatus.textContent = "Signed out.";
});

const {data: {session}} = await supabase.auth.getSession();
if (session) await enterAdmin(session);

supabase.auth.onAuthStateChange(async (_event, sessionNow) => {
  if (!sessionNow) {
    accessToken = null;
    showWorkspace(false);
  }
});
